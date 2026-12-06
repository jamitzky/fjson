// SPDX-License-Identifier: GPL-3.0-only
// Adapted from the user-provided fjnice Studio parser. No interpreter fork.
import { parseJson } from '../js/fjson.mjs';

const FN_TOKENS = [
  ["WS", /\s+/y],
  ["ALIAS", /\.[+\-*/]\./y],
  ["NAMED", /\.[A-Za-z_][A-Za-z0-9_]*(?:@[A-Za-z_][A-Za-z0-9_]*)*\./y],
  ["NUMBER", /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y],
  ["STRING", /"(?:[^"\\]|\\.)*"/y],
  ["LOGIC", /![A-Z][A-Za-z0-9_]*/y],
  ["IDENT", /[A-Za-z_][A-Za-z0-9_]*(?:@[A-Za-z_][A-Za-z0-9_]*)*/y],
  ["ASSIGN", /:=/y],
  ["ARROW", /->/y],
  ["PUNCT", /[\[\](),|]/y],
];
const FN_ALIASES = { "+": "plus", "-": "minus", "*": "times", "/": "div" };
const NAMED_BP = 6, ADD_BP = 10, MUL_BP = 20;
const nicePrecedence = name => ({or: 1, and: 2, eq: 4, ne: 4, lt: 4, le: 4, gt: 4, ge: 4, plus: 10, minus: 10, times: 20, div: 20})[name] ?? NAMED_BP;

class NiceParseError extends Error { constructor(message) { super(message); this.name = "NiceParseError"; } }

// Liste: beginnt das erste Element mit "@", wird daraus Daten (@list).
function wrapList(items) {
  return items.length && typeof items[0] === "string" && items[0].startsWith("@") ? ["@list", ...items] : items;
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
  constructor(src) { this.toks = fnTokenize(src); this.i = 0; }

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
      return { ["@" + name]: this.expr(0) };
    }
    return this.expr(0);
  }

  expr(minBp) {
    let left = this.postfix(this.primary());
    for (;;) {
      const t = this.peek();
      let name, bp;
      if (t[0] === "ALIAS") {
        const op = t[1][1];
        name = FN_ALIASES[op];
        bp = "+-".includes(op) ? ADD_BP : MUL_BP;
      } else if (t[0] === "NAMED") {
        name = t[1].slice(1, -1);
        bp = nicePrecedence(name);
      } else {
        break;
      }
      if (bp <= minBp) break;
      this.i++;
      const right = this.expr(bp);
      left = ["@" + name, left, right];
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
    if (args.includes("@_")) return ["@" + name, ...args.map(a => a === "@_" ? value : a)];
    return ["@" + name, value, ...args];
  }

  postfix(left) {
    for (;;) {
      if (this.at("PUNCT", "|")) {
        this.i++;
        const name = this.take("IDENT")[1];
        left = this.pipeCall(name, left);
      } else if (this.at("PUNCT", "[")) {
        this.i++;
        const index = this.expr(0);
        this.take("PUNCT", "]");
        left = ["@get", left, index];
      } else {
        return left;
      }
    }
  }

  primary() {
    const [kind, val, pos] = this.peek();
    if (kind === "NUMBER") { this.i++; const n = Number(val); if (!Number.isFinite(n)) throw new NiceParseError("Zahl außerhalb des Bereichs"); return n; }
    if (kind === "STRING") { this.i++; const s = JSON.parse(val); return s.startsWith("@") || /^![A-Z][A-Za-z0-9_]*$/.test(s) ? ["@quote", s] : s; }
    if (kind === "LOGIC") { this.i++; return val; }
    if (kind === "IDENT") {
      if (val === "do") {
        // Lokaler Block in einer parameterlosen Closure; Deklarationen bleiben lokal.
        this.i++;
        const items = [];
        if (!this.at("IDENT", "end")) {
          items.push(this.item());
          while (this.at("PUNCT", ",")) { this.i++; items.push(this.item()); }
        }
        this.take("IDENT", "end");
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
        return ["@function", ["@" + val], this.expr(0)];
      }
      if (this.at("PUNCT", "(")) {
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
        return ["@" + val, ...args];
      }
      return "@" + val;
    }
    if (kind === "PUNCT" && val === "(") {
      if (this.isLambdaParams()) {
        const params = this.params();
        this.take("ARROW");
        return ["@function", params, this.expr(0)];
      }
      this.i++;
      const value = this.expr(0);
      this.take("PUNCT", ")");
      return value;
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
    if (this.toks[j][0] !== "IDENT") return false;
    for (;;) {
      if (this.toks[j][0] !== "IDENT") return false;
      j++;
      if (this.toks[j][0] === "PUNCT" && this.toks[j][1] === ",") { j++; continue; }
      break;
    }
    return this.toks[j][0] === "PUNCT" && this.toks[j][1] === ")" && this.toks[j + 1][0] === "ARROW";
  }

  params() {
    this.take("PUNCT", "(");
    const names = ["@" + this.take("IDENT")[1]];
    while (this.at("PUNCT", ",")) {
      this.i++;
      names.push("@" + this.take("IDENT")[1]);
    }
    this.take("PUNCT", ")");
    return names;
  }
}

export function translateNice(src) {
  if (typeof src !== "string" || src.length > 200000) throw new NiceParseError("Ungültiger oder zu großer Quelltext");
  return new FnParser(src).program();
}

// Lossless fallback for arbitrary core JSON (including special forms and records).
export function coreToNice(value) {
  const name = x => typeof x === "string" && /^@[A-Za-z_][A-Za-z0-9_]*(?:@[A-Za-z_][A-Za-z0-9_]*)*$/.test(x);
  const reserved = x => ["@do","@end","@core","@true","@false","@null"].includes(x);
  const fallback = v => "core(" + JSON.stringify(JSON.stringify(v)) + ")";
  const render = v => {
    if (typeof v === "string" && name(v) && !reserved(v)) return v.slice(1);
    if (typeof v === "string" && /^![A-Z][A-Za-z0-9_]*$/.test(v)) return v;
    if (typeof v === "string" && v.startsWith("@")) return fallback(v);
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) {
      if (v[0] === "@function" && v.length === 3 && Array.isArray(v[1]) &&
          v[1].length && v[1].every(x => name(x) && !reserved(x))) {
        const params = v[1].map(x => x.slice(1));
        return "(" + (params.length === 1 ? params[0] : "(" + params.join(", ") + ")") + " -> " + render(v[2]) + ")";
      }
      if (name(v[0]) && !reserved(v[0])) return v[0].slice(1) + "(" + v.slice(1).map(render).join(", ") + ")";
      return "[" + v.map(render).join(", ") + "]";
    }
    const entries = Object.entries(v);
    if (entries.length === 1 && name(entries[0][0]) && !reserved(entries[0][0]))
      return entries[0][0].slice(1) + " := " + render(entries[0][1]);
    return fallback(v);
  };
  const candidate = render(value);
  try {
    if (JSON.stringify(translateNice(candidate)) === JSON.stringify(value)) return candidate;
  } catch { /* use exact JSON fallback */ }
  return fallback(value);
}
