// SPDX-License-Identifier: GPL-3.0-only
// Adapted from the user-provided fjnice Studio parser. No interpreter fork.
import { parseJson } from '../js/fjson.mjs';

const FN_TOKENS = [
  ["AT", /@/y],
  ["WS", /\s+/y],
  ["ALIAS", /\.[+\-*/]\./y],
  ["NAMED", /\.[\p{L}_][\p{L}\p{M}\p{Nd}_]*(?:@[\p{L}_][\p{L}\p{M}\p{Nd}_]*)*\./uy],
  ["NUMBER", /(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y],
  ["STRING", /"(?:[^"\\]|\\.)*"/y],
  ["LOGIC", /![A-Z][A-Za-z0-9_]*/y],
  ["IDENT", /[\p{L}_][\p{L}\p{M}\p{Nd}_]*(?:@[\p{L}_][\p{L}\p{M}\p{Nd}_]*)*|(?=[^\x00-\x7f])[\p{Sm}\p{So}]/uy],
  ["ASSIGN", /:=/y],
  ["ARROW", /->/y],
  ["CLASSARROW", /=>/y],
  ["WITH", /~/y],
  ["OP", /===|!==|==|!=|<=|>=|[+*/^<>-]/y],
  ["PUNCT", /[{}:\[\](),|]/y],
];
const FN_ALIASES = {"+":"plus","-":"minus","*":"times","/":"divide","^":"pow","==":"eq","!=":"ne","<":"lt","<=":"le",">":"gt",">=":"gte"};
const NAMED_BP = 6, ADD_BP = 10, MUL_BP = 20;
const nicePrecedence = name => ({or: 1, and: 2, eq: 4, ne: 4, lt: 4, le: 4, gt: 4, gte: 4, plus: 10, minus: 10, times: 20, div: 20, divide: 20, pow: 30})[name] ?? NAMED_BP;

class NiceParseError extends Error { constructor(message) { super(message); this.name = "NiceParseError"; } }

// Liste: beginnt das erste Element mit "@", wird daraus Daten (@list).
function wrapList(items) {
  return items.length && typeof items[0] === "string" && items[0].startsWith("@") ? ["@list", ...items] : items;
}

const niceSymbol = s => /^(?=[^\x00-\x7f])[\p{Sm}\p{So}]$/u.test(s);
const niceWord = s => /^[\p{L}_][\p{L}\p{M}\p{Nd}_]*(?:@[\p{L}_][\p{L}\p{M}\p{Nd}_]*)*$/u.test(s);

function niceOperators(extra) {
  const table = new Map(Object.entries({
    "===":["unify",4], "≡":["unify",4], "!==":["neqo",4], "≠":["neqo",4],
    ".And.":["conj",2], "∧":["conj",2], ".Or.":["choice",1], "∨":["choice",1],
    ".In.":["membero",6], "∈":["membero",6], ".Match.":["matcho",6],
    ".Ge.":["ge",6], "×":["times",20], "÷":["divide",20]
  }));
  if (extra == null) return table;
  if (typeof extra !== "object" || Array.isArray(extra))
    throw new NiceParseError("Operatortabelle muss ein Objekt sein");
  for (const [key, entry] of Object.entries(extra)) {
    if (!niceSymbol(key) || !Array.isArray(entry) || entry.length !== 2 ||
        typeof entry[0] !== "string" || !(niceWord(entry[0]) || niceSymbol(entry[0])) ||
        !Number.isInteger(entry[1]) || entry[1]<1 || entry[1]>100)
      throw new NiceParseError("Ungültiger Operator: "+key);
    table.set(key, entry);
  }
  return table;
}

function fnTokenize(src) {
  const toks = [];
  let pos = 0;
  while (pos < src.length) {
    let found = false;
    for (const [kind, re] of FN_TOKENS) {
      re.lastIndex = pos;
      const m = re.exec(src);
      if (m) {
        if (kind !== "WS") toks.push([kind, m[0], pos]);
        pos = re.lastIndex;
        found = true;
        break;
      }
    }
    if (!found) throw new NiceParseError(`unerwartetes Zeichen '${src[pos]}' bei Position ${pos}`);
  }
  toks.push(["EOF", "", src.length]);
  return toks;
}

class FnParser {
  constructor(src, operators) { this.bound = new Set(); this.operators = niceOperators(operators); this.src = src; this.toks = fnTokenize(src); this.i = 0; }

  peek(k = 0) { return this.toks[Math.min(this.i + k, this.toks.length - 1)]; }
  at(kind, value) {
    const t = this.peek();
    return t[0] === kind && (value === undefined || t[1] === value);
  }
  take(kind, value) {
    if (!this.at(kind, value)) {
      const t = this.peek();
      throw new NiceParseError(`erwartet '${value || kind}', gefunden '${t[1] || t[0]}' bei Position ${t[2]}`);
    }
    const t = this.peek();
    this.i++;
    return t;
  }

  program() {
    const v = this.item();
    this.take("EOF");
    return v;
  }

  item() {
    if (this.at("IDENT") && this.peek(1)[0] === "ASSIGN") {
      const name = this.take("IDENT")[1];
      this.take("ASSIGN");
      const value = this.expr(0);
      this.bound.add(name);
      return { ["@" + name]: value };
    }
    return this.expr(0);
  }

  expr(minBp) {
    const start=this.i;
    let left;
    if (this.at("OP","-")) {
      const minus=this.take("OP","-"), next=this.peek();
      const value=this.expr(25);
      left=next[0]==="NUMBER" && next[2]===minus[2]+1 && typeof value==="number" ? -value : ["@negate",value];
    } else left = this.postfix(this.primary());
    for (;;) {
      const t = this.peek();
      // Low-precedence local bindings: body .with. {x := value}
      if((t[0]==='NAMED' && t[1]==='.with.') || t[0]==='WITH'){
        if(1<=minBp)break;
        const operatorIndex=this.i;
        this.i++;
        this.take('PUNCT','{');
        const outer=this.bound;
        this.bound=new Set(outer);
        const bindings=this.bindings();
        this.bound=outer;
        // A binding can shadow a named operator or Query in the body.
        // Reparse in the same scope as let when that affects syntax.
        const names=new Set(Object.keys(bindings).map(k=>k.slice(1)));
        const bodyTokens=this.toks.slice(start,operatorIndex);
        if(bodyTokens.some(([kind,v])=>v==='Query' && names.has(v) ||
          this.operators.has(v) && names.has(kind==='NAMED'?v.slice(1,-1):v))){
          const tokens=this.toks, end=this.i;
          try{
            this.toks=[...bodyTokens,['EOF','',t[2]]];
            this.i=0;this.bound=new Set([...outer,...names]);
            left=this.expr(0);this.take('EOF');
          }finally{this.toks=tokens;this.i=end;this.bound=outer;}
        }
        left=['@let',bindings,left];
        continue;
      }
      let name, bp, reverse = false;
      if (this.operators.has(t[1])) {
        [name, bp] = this.operators.get(t[1]);
        const local = t[0] === "NAMED" ? t[1].slice(1,-1) : t[1];
        if (this.bound.has(local)) name = local;
        else if ((local === "In" || local === "∈") && name === "membero") reverse = true;
      } else if (t[0] === "IDENT" && niceSymbol(t[1])) {
        name = t[1];
        bp = NAMED_BP;
      } else if (t[0] === "ALIAS") {
        const op = t[1][1];
        name = FN_ALIASES[op];
        bp = nicePrecedence(name);
      } else if (t[0] === "OP") {
        name = FN_ALIASES[t[1]];
        bp = nicePrecedence(name);
      } else if (t[0] === "NAMED") {
        name = t[1].slice(1, -1);
        bp = nicePrecedence(name);
      } else {
        break;
      }
      if (bp <= minBp) break;
      this.i++;
      const right = this.expr(name === 'pow' ? bp-1 : bp);
      left = reverse
        ? ["@membero", right, left] : ["@" + name, left, right];
    }
    return left;
  }

  // x|f ist f(x); x|f(a, _, b) setzt x an die Stelle von _; ohne _ wird x vorn eingesetzt.
  pipeCall(name, value) {
    if (!this.at("PUNCT", "(")) return ["@" + name, value];
    this.i++;
    const args = [];
    if (!this.at("PUNCT", ")")) {
      args.push(this.expr(0));
      while (this.at("PUNCT", ",")) { this.i++; args.push(this.expr(0)); }
    }
    this.take("PUNCT", ")");
    return this.insert(name,value,args);
  }
  insert(name,value,args){
    const holes = args.filter(a => a === "@_").length;
    if (holes > 1) {
      // Only bind repeated holes. Fresh relative to every name in the subtree,
      // including embedded core expressions and quoted names.
      const used = new Set();
      const visit = x => {
        if (typeof x === "string") used.add(x);
        else if (Array.isArray(x)) x.forEach(visit);
        else if (x && typeof x === "object") for (const [k,v] of Object.entries(x)) {used.add(k);visit(v);}
      };
      visit(["@" + name, value, ...args]);
      let i=0, temp;
      do { temp="@__pipe_"+i++; } while(used.has(temp));
      return ["@let", {[temp]:value}, ["@"+name,...args.map(a=>a==="@_"?temp:a)]];
    }
    if (holes === 1) return ["@" + name, ...args.map(a => a === "@_" ? value : a)];
    return ["@" + name, value, ...args];
  }

  postfix(left) {
    for (;;) {
      if (this.at("PUNCT", "|")) {
        this.i++;
        if(this.at("PUNCT","(")){
          this.i++;
          const target=this.expr(0);
          this.take("PUNCT",")");
          left=["@apply",target,["@list",left]];
          continue;
        }
        if(this.at("AT")){const [f,...args]=this.command();left=this.insert(f.slice(1),left,args);continue;}
        const name = this.take("IDENT")[1];
        if(this.at("PUNCT","[")){
          let target="@"+name;
          while(this.at("PUNCT","[")){
            this.i++;
            target=["@get",target,this.expr(0)];
            this.take("PUNCT","]");
          }
          left=["@apply",target,["@list",left]];
        } else left = this.pipeCall(name, left);
      } else if (this.at("PUNCT", "[")) {
        this.i++;
        const index = this.expr(0);
        this.take("PUNCT", "]");
        left = ["@get", left, index];
        // An immediately following argument list calls the indexed value.
        while(this.at("PUNCT","(") &&
          this.peek()[2]===this.toks[this.i-1][2]+this.toks[this.i-1][1].length){
          this.i++;
          const args=[];
          if(!this.at("PUNCT",")")){
            args.push(this.expr(0));
            while(this.at("PUNCT",",")){this.i++;args.push(this.expr(0));}
          }
          this.take("PUNCT",")");
          left=["@apply",left,args.length?["@list",...args]:[]];
        }
      } else {
        return left;
      }
    }
  }

  lambdaBody(params) {
    const outer = this.bound;
    this.bound = new Set(outer);
    for (const p of params) this.bound.add(p.slice(1));
    const body = this.expr(0);
    this.bound = outer;
    return ["@function", params, body];
  }

  classBody(params){
    if(new Set(params).size!==params.length)throw new NiceParseError("Doppelter Klassenparameter");
    const outer=this.bound;
    this.bound=new Set([...outer,...params.map(p=>p.slice(1))]);
    this.take("CLASSARROW");this.take("PUNCT","{");
    this.reserveRecursiveNames();
    const fields=this.bindings();
    this.bound=outer;
    const record=Object.fromEntries(Object.keys(fields).map(k=>[k.slice(1),k]));
    // An identity field exports its constructor parameter directly.
    // Avoid shadowing that parameter with an uninitialized recursive binding.
    const recursive=Object.fromEntries(Object.entries(fields)
      .filter(([k,v])=>!(params.includes(k) && v===k)));
    return ["@function",params,["@letrec",recursive,record]];
  }

  reserveRecursiveNames() {
    // letrec makes every binding visible in every initializer.
    let depth = 0;
    for (let j = this.i; j < this.toks.length; j++) {
      const [kind, val] = this.toks[j];
      if (kind === "PUNCT" && "([{".includes(val)) depth++;
      else if (kind === "PUNCT" && ")]}".includes(val)) {
        if (depth === 0) break;
        depth--;
      } else if (kind === "IDENT" && val === "do") depth++;
      else if (kind === "IDENT" && val === "end") depth--;
      else if (depth === 0 && kind === "IDENT" && this.toks[j+1][0] === "ASSIGN")
        this.bound.add(val);
    }
  }

  // A declaration object is syntax, not an evaluated dictionary.
  bindings() {
    const bindings=Object.create(null);
    if (!this.at("PUNCT","}")) {
      for (;;) {
        const name="@"+this.take("IDENT")[1];
        if (Object.hasOwn(bindings,name)) throw new NiceParseError("Doppelte Bindung: "+name);
        this.take("ASSIGN");
        bindings[name]=this.expr(0);
        this.bound.add(name.slice(1));
        if (!this.at("PUNCT",",")) break;
        this.i++;
      }
    }
    this.take("PUNCT","}");
    return bindings;
  }

  command(){
    const at=this.take("AT"), name=this.take("IDENT");
    if(name[2]!==at[2]+1)throw new NiceParseError("Name muss direkt nach @ stehen");
    const args=["@"+name[1]];
    let target=null;
    if(this.at("PUNCT","[") && this.peek()[2]===name[2]+name[1].length){
      target="@"+name[1];
      while(this.at("PUNCT","[") && this.peek()[2]===this.toks[this.i-1][2]+this.toks[this.i-1][1].length){
        this.i++;target=["@get",target,this.expr(0)];this.take("PUNCT","]");
      }
    }
    while(true){
      const [k,v,p]=this.peek(), prev=this.toks[this.i-1];
      if(p<=prev[2]+prev[1].length || v==="end" || this.operators.has(v))break;
      if(!["IDENT","NUMBER","STRING","LOGIC","AT"].includes(k)&& !["(","[","{"].includes(v))break;
      let x;
      if(args.length===1 && ["let","letrec"].includes(name[1]) && v==="{"){
        this.i++;x={};
        if(!this.at("PUNCT","}"))for(;;){
          const key=this.at("STRING")?JSON.parse(this.take("STRING")[1]):this.take("IDENT")[1];
          if(this.at("ASSIGN"))this.take("ASSIGN");
          else this.take("PUNCT",":");
          if(Object.hasOwn(x,"@"+key))throw new NiceParseError("Doppelte Bindung");
          x["@"+key]=this.expr(0);
          if(!this.at("PUNCT",","))break;
          this.i++;
        }
        this.take("PUNCT","}");
      }else x=this.primary(true);
      while(this.at("PUNCT","[") && this.peek()[2]===this.toks[this.i-1][2]+this.toks[this.i-1][1].length){
        this.i++;x=["@get",x,this.expr(0)];this.take("PUNCT","]");
      }
      args.push(x);
    }
    if(name[1]==="function" && Array.isArray(args[1]) && args[1][0]==="@list")args[1]=args[1].slice(1);
    if((name[1]==="let"||name[1]==="letrec") && args[1] && !Array.isArray(args[1]) && typeof args[1]==="object"){
      args[1]=Object.fromEntries(Object.entries(args[1]).map(([k,v])=>[k.startsWith("@")?k:"@"+k,v]));
    }
    return target ? ["@apply",target,args.length===1?[]:["@list",...args.slice(1)]] : args;
  }
  primary(arg=false) {
    if(this.at("AT"))return this.command();
    const [kind, val, pos] = this.peek();
    if (kind === "NUMBER") { this.i++; const n = Number(val); if (!Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n))) throw new NiceParseError("Zahl außerhalb des Bereichs"); return n; }
    if (kind === "STRING") { this.i++; const s = JSON.parse(val); return s.startsWith("@") || /^![A-Z][A-Za-z0-9_]*$/.test(s) ? ["@quote", s] : s; }
    if (kind === "LOGIC") { this.i++; return val; }
    if (kind === "IDENT") {
      if (val === "let" || val === "letrec") {
        this.i++;
        this.take("PUNCT","(");
        this.take("PUNCT","{");
        const outer = this.bound;
        this.bound = new Set(outer);
        if (val === "letrec") this.reserveRecursiveNames();
        const bindings=this.bindings();
        this.take("PUNCT",",");
        const body=this.expr(0);
        this.take("PUNCT",")");
        this.bound = outer;
        return ["@"+val,bindings,body];
      }
      if (val === "do") {
        const outer = this.bound;
        this.bound = new Set(outer);
        // Lokaler Block in einer parameterlosen Closure; Deklarationen bleiben lokal.
        this.i++;
        const items = [];
        if (!this.at("IDENT", "end")) {
          items.push(this.item());
          while (this.at("PUNCT", ",")) { this.i++; items.push(this.item()); }
        }
        this.take("IDENT", "end");
        this.bound = outer;
        if (!items.length) return null;
        return ["@apply", ["@function", [], ["@get", wrapList(items), items.length - 1]], []];
      }
      if (val === "core" && this.peek(1)[1] === "(") {
        this.i++; this.take("PUNCT", "(");
        const source = JSON.parse(this.take("STRING")[1]);
        this.take("PUNCT", ")");
        return parseJson(source);
      }
      if (val === "true" || val === "false" || val === "null") {
        this.i++;
        return { true: true, false: false, null: null }[val];
      }
      this.i++;
      if (this.at("ARROW")) {
        this.take("ARROW");
        return this.lambdaBody(["@" + val]);
      }
      if (this.at("PUNCT", "(") && (!arg || this.peek()[2]===pos+val.length)) {
        this.i++;
        const args = [];
        if (!this.at("PUNCT", ")")) {
          args.push(this.expr(0));
          while (this.at("PUNCT", ",")) {
            this.i++;
            args.push(this.expr(0));
          }
        }
        this.take("PUNCT", ")");
        if (val === "if" && args.length === 2) args.push(null);
        return [val === "Query" && !this.bound.has(val) ? "@run" : "@" + val, ...args];
      }
      return "@" + val;
    }
    if (kind === "PUNCT" && val === "(") {
      if (this.isLambdaParams()) {
        const params = this.params();
        if(this.at("CLASSARROW"))return this.classBody(params);
        this.take("ARROW");
        return this.lambdaBody(params);
      }
      this.i++;
      const value = this.expr(0);
      this.take("PUNCT", ")");
      return value;
    }
    if (kind === "PUNCT" && val === "{") {
      this.i++;
      if (this.at("IDENT") && this.peek(1)[0]==="ASSIGN")
        return this.bindings();
      const entries = [], seen = new Set();
      if (!this.at("PUNCT", "}")) {
        for (;;) {
          const key = JSON.parse(this.take("STRING")[1]);
          if (seen.has(key)) throw new NiceParseError("Doppelter Objektschlüssel: " + JSON.stringify(key));
          seen.add(key);
          this.take("PUNCT", ":");
          entries.push([key, this.expr(0)]);
          if (!this.at("PUNCT", ",")) break;
          this.i++;
        }
      }
      const close = this.take("PUNCT", "}");
      if (entries.some(([key]) => key.startsWith("@"))) {
        // The frozen core interprets @-key objects as declarations, not records.
        // Quote plain JSON so every accepted JSON data object remains data.
        try { return ["@quote", parseJson(this.src.slice(pos, close[2] + 1))]; }
        catch { throw new NiceParseError("Objekte mit @-Schlüsseln müssen reine JSON-Daten sein; berechnete @-Felder sind im Kern nicht darstellbar"); }
      }
      return Object.fromEntries(entries);
    }
    if (kind === "PUNCT" && val === "[") {
      this.i++;
      const items = [];
      if (!this.at("PUNCT", "]")) {
        items.push(this.item());
        while (this.at("PUNCT", ",")) {
          this.i++;
          items.push(this.item());
        }
      }
      this.take("PUNCT", "]");
      return wrapList(items);
    }
    throw new NiceParseError(`unerwartet '${val || kind}' bei Position ${pos}`);
  }

  isLambdaParams() {
    let j = this.i + 1;
    if(this.toks[j][0]==="PUNCT" && this.toks[j][1]===")")
      return ["ARROW","CLASSARROW"].includes(this.toks[j+1][0]);
    if (this.toks[j][0] !== "IDENT") return false;
    for (;;) {
      if (this.toks[j][0] !== "IDENT") return false;
      j++;
      if (this.toks[j][0] === "PUNCT" && this.toks[j][1] === ",") { j++; continue; }
      break;
    }
    return this.toks[j][0] === "PUNCT" && this.toks[j][1] === ")" && ["ARROW","CLASSARROW"].includes(this.toks[j+1][0]);
  }

  params() {
    this.take("PUNCT", "(");
    if(this.at("PUNCT",")")){this.i++;return [];}
    const names = ["@" + this.take("IDENT")[1]];
    while (this.at("PUNCT", ",")) {
      this.i++;
      names.push("@" + this.take("IDENT")[1]);
    }
    this.take("PUNCT", ")");
    return names;
  }
}

export function translateNice(src, operators) {
  if (typeof src !== "string" || src.length > 200000) throw new NiceParseError("Ungültiger oder zu großer Quelltext");
  return new FnParser(src, operators).program();
}

// Lossless fallback for arbitrary core JSON (including special forms and records).
export function coreToNice(value) {
  const name = x => typeof x === "string" && x.startsWith("@") && (niceWord(x.slice(1)) || niceSymbol(x.slice(1)));
  const reserved = x => ["@do","@end","@let","@letrec","@core","@true","@false","@null"].includes(x);
  const fallback = v => "core(" + JSON.stringify(JSON.stringify(v)) + ")";
  const render = v => {
    if (typeof v === "string" && name(v) && !reserved(v)) return v.slice(1);
    if (typeof v === "string" && /^![A-Z][A-Za-z0-9_]*$/.test(v)) return v;
    if (typeof v === "string" && v.startsWith("@")) return fallback(v);
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) {
      if (v[0] === "@quote" && v.length === 2) {
        const literal = JSON.stringify(v[1]);
        try { if (JSON.stringify(translateNice(literal)) === JSON.stringify(v)) return literal; }
        catch { /* explicit quote remains available */ }
      }
      if (v[0] === "@function" && v.length === 3 && Array.isArray(v[1]) &&
          v[1].length && v[1].every(x => name(x) && !reserved(x))) {
        const params = v[1].map(x => x.slice(1));
        return "(" + (params.length === 1 ? params[0] : "(" + params.join(", ") + ")") + " -> " + render(v[2]) + ")";
      }
      if (v.length===3 && ["@let","@letrec"].includes(v[0]) && v[1] && typeof v[1]==="object" && !Array.isArray(v[1]) && Object.keys(v[1]).every(k=>name(k)&&!reserved(k))) {
        return v[0].slice(1)+"({"+Object.entries(v[1]).map(([k,x])=>k.slice(1)+" := "+render(x)).join(", ")+"}, "+render(v[2])+")";
      }
      if (v.length === 3 && ["@plus","@minus","@times","@divide","@pow","@eq","@ne","@lt","@le","@gt","@gte","@and","@or"].includes(v[0])) {
        const op = ({"@plus":"+","@minus":"-","@times":"*","@divide":"/","@pow":"^","@eq":"==","@ne":"!=","@lt":"<","@le":"<=","@gt":">","@gte":">="})[v[0]] ?? "." + v[0].slice(1) + ".";
        return "(" + render(v[1]) + " " + op + " " + render(v[2]) + ")";
      }
      if (name(v[0]) && !reserved(v[0])) return v[0].slice(1) + "(" + v.slice(1).map(render).join(", ") + ")";
      return "[" + v.map(render).join(", ") + "]";
    }
    const entries = Object.entries(v);
    if (entries.length === 1 && name(entries[0][0]) && !reserved(entries[0][0]))
      return entries[0][0].slice(1) + " := " + render(entries[0][1]);
    if (entries.length && entries.every(([key])=>name(key)&&!reserved(key)))
      return "{"+entries.map(([key,item])=>key.slice(1)+" := "+render(item)).join(", ")+"}";
    if (entries.every(([key]) => !key.startsWith("@")))
      return "{" + entries.map(([key,item]) => JSON.stringify(key) + ": " + render(item)).join(", ") + "}";
    return fallback(v);
  };
  const candidate = render(value);
  try {
    if (JSON.stringify(translateNice(candidate)) === JSON.stringify(value)) return formatNice(candidate);
  } catch { /* use exact JSON fallback */ }
  return fallback(value);
}

/** Pretty-print JSON from tokens, preserving member order and literal spelling. */
export function formatFjson(source, width = 88) {
  parseJson(source);
  const tokens = source.match(/"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\],:]/g) ?? [];
  let i = 0;
  const parse = () => {
    const t = tokens[i++];
    if (t !== "[" && t !== "{") return {atom:t};
    const end = t === "[" ? "]" : "}";
    const parts = [];
    while (tokens[i] !== end) {
      let key = null;
      if (t === "{") { key = tokens[i++]; i++; }
      parts.push({key, value:parse()});
      if (tokens[i] === ",") i++;
    }
    i++;
    return {open:t,end,parts};
  };
  const compact = node => 'atom' in node ? node.atom : node.open + node.parts.map(x=>(x.key===null?'':x.key+': ')+compact(x.value)).join(', ')+node.end;
  const emit = (node,d) => {
    if ("atom" in node) return node.atom;
    if (!node.parts.length) return node.open+node.end;
    const inline=compact(node);
    if(inline.length+2*d<=width)return inline;
    const pad = "  ".repeat(d), child = pad+"  ";
    const leaf = x => "atom" in x.value;
    const renderPart = x => (x.key === null ? "" : x.key+": ")+emit(x.value,d+1);
    if (node.open==="[" && node.parts.every(leaf)) {
      const lines=[];let current=child;
      for(const part of node.parts){const token=renderPart(part);if(current!==child&&current.length+token.length+2>width){lines.push(current.trimEnd());current=child;}current+=token+", ";}
      if(current!==child)lines.push(current.trimEnd());
      lines[lines.length-1]=lines.at(-1).slice(0,-1);
      return "[\n"+lines.join("\n")+"\n"+pad+"]";
    }
    // Keep an array's initial scalar arguments on its opening line, and put
    // each nested array/record on its own indented line.
    let first=0;
    if(node.open==="[") while(first<node.parts.length && leaf(node.parts[first])) first++;
    const head=node.open+node.parts.slice(0,first).map(renderPart).join(", ")+(first?",":"");
    return head+"\n"+node.parts.slice(first).map(x=>child+renderPart(x)).join(",\n")+"\n"+pad+node.end;
  };
  return emit(parse(),0);
}

/** Token-based formatting preserves the source language, including pipe sugar. */
export function formatNice(source, width = 88, operators) {
  const before=JSON.stringify(translateNice(source, operators));
  const ts=fnTokenize(source).slice(0,-1), stack=[];
  let out="", depth=0, line=true, prev=null, prefixMinus=false;
  const newline=()=>{if(!line){out+="\n";line=true;}};
  const put=t=>{
    const v=t[1], p=prev?.[1];
    const joinNegative=prefixMinus && (t[0]!=="NUMBER" || t[2]===prev[2]+1);
    const isPrefix=t[0]==="OP"&&v==="-"&&(!prev||niceSymbol(p)||["OP","ALIAS","NAMED","ASSIGN","ARROW"].includes(prev[0])||["(",",","[","{",":","do"].includes(p));
    // Prefix calls use whitespace to separate arguments from indexing/calls.
    const prefixName=prev?.[0]==="AT" && t[0]==="IDENT";
    const separatedPostfix=prev && ["(","["].includes(v) &&
      t[2]>prev[2]+prev[1].length;
    if(line){out+="  ".repeat(depth);line=false;}
    else if(separatedPostfix){out+=" ";}
    else if(prev && !prefixName && !joinNegative && !["(","[","{","|"].includes(p) && ![")","]","}",":",",","|"].includes(v)
      && !(["(","["].includes(v) && (["IDENT","NUMBER","STRING","LOGIC"].includes(prev[0]) || [")","]"].includes(p)))) out+=" ";
    out+=v;prev=t;prefixMinus=isPrefix;
  };
  for(let i=0;i<ts.length;i++){
    const t=ts[i],v=t[1], p=prev?.[1];
    if((t[0]==="PUNCT"&&["[","{"].includes(v)) || (t[0]==="IDENT"&&v==="do")){
      const index=v==="[" && prev && ((["IDENT","NUMBER","STRING","LOGIC"].includes(prev[0]) && p!=="do") || ["]",")","}"].includes(p));
      const empty=ts[i+1]?.[1]===(v==="["?"]":v==="{"?"}":"end");
      // Short arrays/records stay inline; do/end always remain structured.
      let compact=false;
      if(v!=="do"&&!index&&!empty){
        let nesting=0, size=0;
        for(let j=i;j<ts.length;j++){
          const [k,x]=ts[j];size+=x.length+1;
          if(k==="IDENT"&&x==="do")break;
          if(k==="PUNCT"&&["[","{"].includes(x))nesting++;
          if(k==="PUNCT"&&["]","}"].includes(x))nesting--;
          if(!nesting){compact=size+depth*2<=width;break;}
          if(size>width)break;
        }
      }
      put(t);stack.push({block:!index&&!empty&&!compact});
      if(!index&&!empty&&!compact){depth++;newline();}
    }else if((t[0]==="PUNCT"&&["]","}"].includes(v)) || (t[0]==="IDENT"&&v==="end")){
      if(stack.pop()?.block){depth--;newline();}
      put(t);
    }else if(t[0]==="PUNCT"&&v==="("){put(t);stack.push({block:false});}
    else if(t[0]==="PUNCT"&&v===")"){stack.pop();put(t);}
    else if(t[0]==="PUNCT"&&v===","){put(t);if(stack.at(-1)?.block)newline();}
    else put(t);
  }
  if(JSON.stringify(translateNice(out, operators))!==before) throw new NiceParseError("Formatierung würde den Ausdruck ändern");
  return out;
}

// Canonical prefix rendering. Fall back to the existing lossless core escape
// for values whose representation cannot be expressed safely in prefix form.
export function coreToExtend(value) {
  const fallback=v=>'core('+JSON.stringify(JSON.stringify(v))+')';
  const name=s=>typeof s==='string' && s.startsWith('@') && (niceWord(s.slice(1)) || niceSymbol(s.slice(1)));
  function render(v){
    if(name(v))return v.slice(1);
    if(typeof v==='string' && /^![A-Z][A-Za-z0-9_]*$/.test(v))return v;
    if(typeof v==='string' && v.startsWith('@'))return fallback(v);
    if(v===null||typeof v!=='object')return JSON.stringify(v);
    if(Array.isArray(v)){
      if(v[0]==='@quote' && v.length===2)return '@quote ('+render(v[1])+')';
      if(name(v[0])){
        const head=v[0].slice(1);
        if(head==='function' && Array.isArray(v[1]) && v[1].every(name))
          return '@function ['+v[1].map(x=>x.slice(1)).join(', ')+'] ('+render(v[2])+')';
        if(['let','letrec'].includes(head)&&v[1]&&!Array.isArray(v[1])&&typeof v[1]==='object'){
          const entries=Object.entries(v[1]);
          if(!entries.every(([k])=>name(k)&&!k.slice(1).includes('@')))return fallback(v);
          const bindings='{'+entries.map(([k,x])=>k.slice(1)+' := ('+render(x)+')').join(', ')+'}';
          return '@'+head+' '+bindings+' ('+render(v[2])+')';
        }
        return '@'+head+v.slice(1).map(x=>' ('+render(x)+')').join('');
      }
      return '['+v.map(render).join(', ')+']';
    }
    const entries=Object.entries(v);
    if(entries.length && entries.every(([k])=>name(k) && !k.slice(1).includes('@')))
      return '{'+entries.map(([k,x])=>k.slice(1)+' := ('+render(x)+')').join(', ')+'}';
    if(entries.some(([k])=>k.startsWith('@')))return fallback(v);
    return '{'+Object.entries(v).map(([k,x])=>JSON.stringify(k)+': '+render(x)).join(', ')+'}';
  }
  const source=render(value);
  try{if(JSON.stringify(translateNice(source))===JSON.stringify(value))return source;}catch{}
  return fallback(value);
}
