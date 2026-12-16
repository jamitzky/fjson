// SPDX-License-Identifier: GPL-3.0-only
// fjR R02b2: state-threaded control flow atop lexical bindings and Core 0.3.
// No R runtime, host eval, mutable environments or vector semantics.
const LIMIT = Object.freeze({ source: 32768, tokens: 8192, depth: 128, nodes: 32768 });
const scalarCalls = Object.freeze({
  abs: ['@abs', 'numeric'], sqrt: ['@sqrt', 'number'],
  floor: ['@floor', 'integer'], ceiling: ['@ceil', 'integer'],
  trunc: ['@trunc', 'integer']
});
const infixPower = Object.freeze({
  '^': 100, ':': 80, '|>': 70, '*': 60, '/': 60,
  '+': 50, '-': 50, '<': 40, '<=': 40, '>': 40, '>=': 40,
  '==': 40, '!=': 40, '&': 30, '&&': 30, '|': 20, '||': 20
});
const binaryNames = Object.freeze({
  '+': '@plus', '-': '@minus', '*': '@times', '/': '@divide', '^': '@pow',
  '<': '@lt', '<=': '@le', '>': '@gt', '>=': '@gte',
  '==': '@eq', '!=': '@ne'
});
const numeric = type => type === 'integer' || type === 'number';
const location = token => token ? { line: token.line, column: token.column } : { line: 1, column: 1 };

export class FJRSyntaxError extends SyntaxError {
  constructor(code, message, token) {
    const { line, column } = location(token);
    super(code + ' at ' + line + ':' + column + ': ' + message);
    this.name = 'FJRSyntaxError';
    this.code = code;
    this.line = line;
    this.column = column;
  }
}

function tokenize(source) {
  const tokens = [];
  let i = 0, line = 1, column = 1;
  const position = () => ({ offset: i, line, column });
  const fail = (code, message, at = position()) => { throw new FJRSyntaxError(code, message, at); };
  const emit = (kind, value, at) => {
    if (tokens.length >= LIMIT.tokens) fail('E_LIMIT', 'token limit exceeded', at);
    tokens.push({ kind, value, ...at });
  };
  const advance = () => {
    const char = source[i++];
    if (char === '\r') {
      if (source[i] === '\n') i++;
      line++; column = 1;
      return '\n';
    }
    if (char === '\n') { line++; column = 1; return '\n'; }
    column++;
    return char;
  };
  while (i < source.length) {
    const c = source[i], at = position();
    if (c === ' ' || c === '\t' || c === '\v' || c === '\f') { advance(); continue; }
    if (c === '\r' || c === '\n') { advance(); emit('nl', '\n', at); continue; }
    if (c === '#') {
      while (i < source.length && source[i] !== '\n' && source[i] !== '\r') advance();
      continue;
    }
    if (c === '"' || c === "'") {
      const delim = advance();
      let value = '', closed = false;
      while (i < source.length) {
        const letter = advance();
        if (letter === delim) { closed = true; break; }
        if (letter === '\n') fail('E_SYNTAX', 'newline in string literal', at);
        if (letter !== '\\') { value += letter; continue; }
        if (i >= source.length) fail('E_SYNTAX', 'unterminated escape', at);
        const esc = advance();
        const replacements = { n:'\n', r:'\r', t:'\t', b:'\b', f:'\f', '\\':'\\', '"':'"', "'":"'" };
        if (Object.hasOwn(replacements, esc)) { value += replacements[esc]; continue; }
        if (esc === 'u') {
          const hex = source.slice(i, i + 4);
          if (!/^[\da-fA-F]{4}$/.test(hex)) fail('E_SYNTAX', 'invalid Unicode escape', at);
          for (let j = 0; j < 4; j++) advance();
          value += String.fromCharCode(parseInt(hex, 16));
          continue;
        }
        fail('E_UNSUPPORTED', 'unsupported string escape', at);
      }
      if (!closed) fail('E_SYNTAX', 'unterminated string literal', at);
      emit('string', value, at);
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(source[i+1] || ''))) {
      const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(i));
      if (!match) fail('E_SYNTAX', 'invalid numeric literal', at);
      for (let j = 0; j < match[0].length; j++) advance();
      if (source[i] === 'e' || source[i] === 'E') fail('E_SYNTAX', 'malformed exponent', at);
      if (source[i] === '.' && /[0-9]/.test(source[i+1] || ''))
        fail('E_SYNTAX', 'malformed numeric literal', at);
      const n = Number(match[0]);
      if (!Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n)))
        fail('E_LIMIT', 'number outside portable range', at);
      emit('number', n, at);
      continue;
    }
    if (/[A-Za-z_]/.test(c) || (c === '.' && /[A-Za-z_]/.test(source[i+1] || ''))) {
      const match = /^(?:[A-Za-z_][A-Za-z0-9_.]*|\.[A-Za-z_][A-Za-z0-9_.]*)/.exec(source.slice(i));
      for (let j = 0; j < match[0].length; j++) advance();
      emit('id', match[0], at);
      continue;
    }
    if (c === '`') {
      advance();
      const rest = source.slice(i);
      const match = /^%[A-Za-z][A-Za-z0-9._]*%/.exec(rest);
      if (!match || source[i + match[0].length] !== '`')
        fail('E_UNSUPPORTED', 'R02a backticks require a %name% operator', at);
      for (let j = 0; j < match[0].length; j++) advance();
      advance();
      emit('id', match[0], at);
      continue;
    }
    if (c === '%') {
      const rest = source.slice(i);
      const match = rest.startsWith('%%') ? '%%' : rest.startsWith('%/%') ? '%/%' : /^%[^\s%]+%/.exec(rest)?.[0];
      if (!match) fail('E_SYNTAX', 'unterminated %...% operator', at);
      for (let j = 0; j < match.length; j++) advance();
      emit('op', match, at);
      continue;
    }
    const two = source.slice(i, i+2);
    if (['&&','||','<=','>=','==','!=','|>','<-','->'].includes(two)) {
      advance(); advance(); emit('op', two, at); continue;
    }
    if ('+-*/^:<>!&|=(),;[]{}'.includes(c)) {
      advance(); emit('op', c, at); continue;
    }
    fail('E_SYNTAX', 'unexpected character ' + JSON.stringify(c), at);
  }
  emit('eof', '', position());
  return tokens;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.i = 0;
    this.parenDepth = 0;
    this.nodes = 0;
    this.bindings = new Map();
    this.counter = 0;
    this.functionDepth = 0;
    this.loopDepth = 0;
  }
  at() { return this.tokens[this.i]; }
  peek(n = 1) { return this.tokens[this.i + n]; }
  gensym() { return '@__fjr_b' + this.counter++; }
  isBoundary(kind = 'eof') { return this.at().kind === kind || (kind === '}' && this.at().value === '}'); }
  validateName(token) {
    if (token.kind !== 'id' || ['TRUE','FALSE','NULL','function','if','else','return','for','while','in','break','next'].includes(token.value))
      this.error('E_SYNTAX','invalid binding name',token);
    if (token.value.startsWith('%') && ['%%','%/%','%in%','%*%','%o%','%x%'].includes(token.value))
      this.error('E_UNSUPPORTED','reserved R operator cannot be rebound',token);
  }
  pop() { return this.tokens[this.i++]; }
  skipNewlines() { while (this.at().kind === 'nl') this.pop(); }
  error(code, message, at = this.at()) { throw new FJRSyntaxError(code, message, at); }
  node(ast, type, depth, at) {
    if (depth > LIMIT.depth || ++this.nodes > LIMIT.nodes)
      this.error('E_LIMIT', 'syntax tree complexity limit exceeded', at);
    return { ast, type, depth };
  }
  infix(op) {
    if (op === '%%' || op === '%/%' || op.startsWith('%')) return 70;
    return infixPower[op] ?? -1;
  }

  arguments() {
    this.pop(); // '('
    this.parenDepth++;
    if (this.parenDepth > LIMIT.depth) this.error('E_LIMIT','call nesting limit exceeded');
    const args = [];
    this.skipNewlines();
    while (this.at().value !== ')') {
      if (this.at().kind === 'eof') this.error('E_SYNTAX','unterminated argument list');
      args.push(this.expr());
      this.skipNewlines();
      if (this.at().value === ')') break;
      if (this.at().value !== ',') this.error('E_SYNTAX','expected comma or closing )');
      this.pop();
      this.skipNewlines();
      if (this.at().value === ')') this.error('E_SYNTAX','trailing comma is not supported');
    }
    this.pop();
    this.parenDepth--;
    return args;
  }
  userCall(start, binding) {
    if (binding.type !== 'function') this.error('E_TYPE', 'value is not callable: '+start.value,start);
    const args = this.arguments();
    if (binding.arity !== null && binding.arity !== args.length)
      this.error('E_ARITY',start.value+' requires '+binding.arity+' arguments',start);
    return this.node([binding.id,...args.map(arg=>arg.ast)],'unknown',
      Math.max(1,...args.map(arg=>arg.depth))+1,start);
  }
  functionLiteral(start) {
    if (this.at().value !== '(') this.error('E_SYNTAX','function requires parameter list',start);
    this.pop();
    this.parenDepth++;
    const names = [], parameters = [];
    this.skipNewlines();
    while (this.at().value !== ')') {
      const t = this.pop();
      this.validateName(t);
      if (t.value.startsWith('%') || names.includes(t.value))
        this.error('E_SYNTAX','invalid or duplicate parameter',t);
      names.push(t.value);
      parameters.push(this.gensym());
      if (names.length > 64) this.error('E_LIMIT','too many parameters',t);
      this.skipNewlines();
      if (this.at().value === ')') break;
      if (this.at().value !== ',') this.error('E_UNSUPPORTED','only required positional parameters are supported');
      this.pop(); this.skipNewlines();
      if (this.at().value === ')') this.error('E_SYNTAX','trailing parameter comma');
    }
    this.pop();
    this.parenDepth--;
    const old = this.bindings;
    this.bindings = new Map(old);
    names.forEach((name,i)=>this.bindings.set(name,{id:parameters[i],type:'unknown',arity:null}));
    this.functionDepth++;
    const oldLoopDepth=this.loopDepth; this.loopDepth=0;
    let body;
    try {
      this.skipNewlines();
      if (this.at().value === '{') {
        this.pop();
        body = this.sequence('}');
        this.pop();
      } else {
        body = this.expr();
      }
    } finally {
      this.functionDepth--;
      this.loopDepth=oldLoopDepth;
      this.bindings = old;
    }
    const result = this.node(['@function',parameters,body.ast],'function',body.depth+2,start);
    result.arity = parameters.length;
    return result;
  }
  ifExpression(start) {
    if (this.at().value !== '(') this.error('E_SYNTAX','if requires a condition in parentheses',start);
    this.pop();
    this.parenDepth++;
    const condition = this.expr();
    this.skipNewlines();
    if (this.at().value !== ')') this.error('E_SYNTAX','expected closing ) in if condition');
    this.pop();
    this.parenDepth--;
    if (condition.type !== 'boolean')
      this.error('E_TYPE','if condition must be a provable logical scalar',start);
    this.skipNewlines();
    const consequent = this.expr();
    this.skipNewlines();
    if (this.at().value !== 'else') this.error('E_UNSUPPORTED','R02a if requires else',this.at());
    this.pop();
    const alternate = this.expr();
    const type = consequent.type === alternate.type ? consequent.type : 'unknown';
    return this.node(['@if',condition.ast,consequent.ast,alternate.ast],type,
      Math.max(condition.depth,consequent.depth,alternate.depth)+1,start);
  }

  // Control packets contain a tag, the visible state, and a return value.
  packet(tag, names, value = null) {
    return ['@list',tag,['@list',...names.map(name=>this.bindings.get(name).id)],value];
  }
  loopStatement(guard = null) {
    const start=this.pop(), isFor=start.value==='for';
    const outer=this.bindings;
    if (this.at().value!=='(') this.error('E_SYNTAX','loop requires parentheses',start);
    this.pop(); this.parenDepth++;
    let condition, first, end, iterator;
    const conditionStart=this.i;
    if (isFor) {
      const t=this.pop();
      this.validateName(t);
      if (t.value.startsWith('%')) this.error('E_SYNTAX','invalid iterator',t);
      iterator=t.value;
      if (guard && !guard.has(iterator)) this.error('E_UNSUPPORTED','new nested loop bindings are deferred',t);
      if (this.pop().value!=='in') this.error('E_SYNTAX','for requires in',t);
      first=this.expr(81);
      if (this.at().value!==':') this.error('E_UNSUPPORTED','for currently requires an integer a:b range');
      this.pop();
      end=this.expr(81);
      if (first.type!=='integer' || end.type!=='integer')
        this.error('E_TYPE','for range bounds must be provable integers',start);
    } else {
      condition=this.expr();
      if (condition.type!=='boolean') this.error('E_TYPE','while condition must be logical scalar',start);
    }
    this.skipNewlines();
    if (this.at().value!==')') this.error('E_SYNTAX','expected closing ) for loop');
    this.pop(); this.parenDepth--;
    this.skipNewlines();
    if (this.at().value!=='{') this.error('E_UNSUPPORTED','loop requires a braced body');
    this.pop();
    const names=[...outer.keys()];
    if (isFor && !names.includes(iterator)) names.push(iterator);
    if (names.length>64) this.error('E_LIMIT','too many captured loop bindings',start);
    const parameters=names.map(()=>this.gensym()), loopId=this.gensym();
    const index=this.gensym(), limit=this.gensym(), ascending=this.gensym(), packetId=this.gensym();
    this.bindings=new Map(names.map((name,i)=>[name,{...(outer.get(name) || {type:'integer',arity:null}),
      ...(isFor && name===iterator ? {type:'integer',arity:null} : {}),id:parameters[i]}]));
    this.loopDepth++;
    let body;
    try {
      if (!isFor) {
        const bodyStart=this.i; this.i=conditionStart; this.parenDepth++;
        try { condition=this.expr(); } finally { this.parenDepth--; this.i=bodyStart; }
      }
      body=this.sequence('}',null,new Set(names),names);
      if (this.at().value!=='}') this.error('E_SYNTAX','unterminated loop');
      this.pop();
    } finally { this.bindings=outer; this.loopDepth--; }
    const tag=['@get',packetId,0], state=['@get',packetId,1], value=['@get',packetId,2];
    const stateArgs=names.map((_,i)=>['@get',state,i]);
    const normal=['@list',0,state,null];
    const returned=['@list',3,state,value];

    const advanceFor=(counter,direction)=>['@if',direction,['@plus',counter,1],['@minus',counter,1]];
    let fn, ast;
    if (isFor) {
      const firstId=this.gensym();
      const iteratorIndex=names.indexOf(iterator);
      const initial=names.map(name=>outer.has(name)?outer.get(name).id:null);
      initial[iteratorIndex]=firstId;
      const nextIndex=advanceFor(index,ascending);
      const nextArgs=stateArgs.slice(); nextArgs[iteratorIndex]=nextIndex;
      const next=['@if',['@eq',index,limit],normal,[loopId,nextIndex,...nextArgs]];
      const dispatchFor=['@if',['@eq',tag,3],returned,['@if',['@eq',tag,1],normal,next]];
      fn=['@function',[index,...parameters],['@let',{[packetId]:body.ast},dispatchFor]];
      ast=['@let',{[firstId]:first.ast},['@let',{[limit]:end.ast},
        ['@let',{[ascending]:['@le',firstId,limit]},
          ['@letrec',{[loopId]:fn},[loopId,firstId,...initial]]]]];
    } else {
      const recur=[loopId,...stateArgs];
      const dispatch=['@if',['@eq',tag,3],returned,['@if',['@eq',tag,1],normal,recur]];
      const execute=['@let',{[packetId]:body.ast},dispatch];
      fn=['@function',parameters,['@if',condition.ast,execute,['@list',0,['@list',...parameters],null]]];
      ast=['@letrec',{[loopId]:fn},[loopId,...names.map(name=>outer.get(name).id)]];
    }
    this.node(ast,'unknown',4,start);
    const resultId=this.gensym();
    const outputs=names.map((name,i)=>{
      const binding={...(outer.get(name) || {type:'integer',arity:null}),
        ...(isFor && name===iterator ? {type:'integer',arity:null} : {}),id:this.gensym()};
      outer.set(name,binding);
      return {id:binding.id,index:i};
    });
    return {kind:'flow',ast,resultId,outputs,loop:true};
  }
  isBracedIf() {
    if (this.at().value!=='if' || this.peek()?.value!=='(') return false;
    let depth=0;
    for (let j=this.i+1;j<this.tokens.length;j++) {
      const t=this.tokens[j];
      if (t.value==='(') depth++;
      if (t.value===')' && --depth===0) {
        j++;
        while (this.tokens[j]?.kind==='nl') j++;
        return this.tokens[j]?.value==='{';
      }
      if (t.value!==')' && t.value!=='(') continue;
    }
    return false;
  }
  conditionStatement(names) {
    const start=this.pop();
    if (this.pop().value!=='(') this.error('E_SYNTAX','if requires (condition)',start);
    this.parenDepth++;
    const condition=this.expr();
    this.skipNewlines();
    if (this.pop().value!==')') this.error('E_SYNTAX','expected closing )');
    this.parenDepth--;
    if (condition.type!=='boolean') this.error('E_TYPE','if condition must be logical scalar',start);
    const outer=this.bindings;
    const branch=()=>{
      this.skipNewlines();
      if (this.pop().value!=='{') this.error('E_UNSUPPORTED','control if requires braced branches');
      this.bindings=new Map(outer);
      let result;
      try { result=this.sequence('}',null,new Set(names),names); }
      finally { this.bindings=outer; }
      if (this.pop().value!=='}') this.error('E_SYNTAX','unterminated if');
      return result.ast;
    };
    const yes=branch();
    const saved=this.i;
    this.skipNewlines();
    let no;
    if (this.at().value==='else') { this.pop(); no=branch(); }
    else { this.i=saved; no=this.packet(0,names); }
    const resultId=this.gensym();
    const outputs=names.map((name,i)=>{
      const binding={...outer.get(name),id:this.gensym()};
      outer.set(name,binding);
      return {id:binding.id,index:i};
    });
    return {kind:'flow',ast:['@if',condition.ast,yes,no],resultId,outputs,loop:false};
  }

  sequence(terminator = 'eof', tailFactory = null, assignmentGuard = null, flowNames = null) {
    const statements = [];
    let last = this.node(null,'null',1,this.at());
    this.skipNewlines();
    while (!this.isBoundary(terminator)) {
      if (this.at().kind === 'eof') this.error('E_SYNTAX','unterminated block');
      if (this.at().value==='while' || this.at().value==='for') {
        statements.push(this.loopStatement(assignmentGuard));
        last=this.node(null,'null',1,this.at());
      } else if (this.isBracedIf()) {
        const names=flowNames || [...this.bindings.keys()];
        const step=this.conditionStatement(names);
        statements.push(step);
        last=this.node(['@get',step.resultId,2],'unknown',2,this.at());
      } else if (flowNames && ['break','next'].includes(this.at().value)) {
        if (!this.loopDepth) this.error('E_UNSUPPORTED','loop control outside loop');
        const tag=this.pop().value==='break'?1:2;
        statements.push({kind:'control',ast:this.packet(tag,flowNames)});
        last=this.node(null,'null',1,this.at());
      } else if (this.at().kind === 'id' && this.peek()?.value === '<-') {
        const name = this.pop();
        this.validateName(name);
        if (assignmentGuard && !assignmentGuard.has(name.value))
          this.error('E_UNSUPPORTED','new loop-body bindings are deferred to R03',name);
        this.pop();
        this.skipNewlines();
        const recursive = this.at().value === 'function';
        const id = this.gensym();
        if (recursive) this.bindings.set(name.value,{id,type:'function',arity:null});
        const value = this.expr();
        const previous=this.bindings.get(name.value);
        if (assignmentGuard && value.type==='function')
          this.error('E_UNSUPPORTED','function rebinding in control blocks is deferred',name);
        if (assignmentGuard && previous && previous.type!=='unknown' && value.type!=='unknown' &&
            previous.type!==value.type && !(previous.type==='number' && value.type==='integer'))
          this.error('E_TYPE','control-flow assignment must preserve the binding type',name);
        this.bindings.set(name.value,{id,type:value.type,arity:value.arity ?? null});
        statements.push({kind:'binding',id,recursive,ast:value.ast});
        last = this.node(id,value.type,1,name);
      } else {
        const isReturn = this.at().value === 'return';
        const savedNames=flowNames && flowNames.map(name=>this.bindings.get(name).id);
        last = this.expr();
        if (isReturn && flowNames) {
          statements.push({kind:'control',ast:['@list',3,['@list',...savedNames],last.ast]});
        } else statements.push({kind:'expression',ast:last.ast,isReturn});
      }
      const delim = this.at();
      if (this.isBoundary(terminator)) break;
      if (delim.value === ';' || delim.kind === 'nl') {
        this.pop(); this.skipNewlines(); continue;
      }
      this.error('E_SYNTAX','expected newline, semicolon or end of block',delim);
    }
    let output = flowNames ? this.packet(0,flowNames,last.ast) : tailFactory ? tailFactory() : last.ast;
    for (let i=statements.length-1;i>=0;i--) {
      const step=statements[i];
      if (step.kind==='binding')
        output=[step.recursive?'@letrec':'@let',{[step.id]:step.ast},output];
      else if (step.kind==='control' || step.isReturn) output=step.ast;
      else if (step.kind==='flow') {
        let resume=output;
        for (let j=step.outputs.length-1;j>=0;j--)
          resume=['@let',{[step.outputs[j].id]:['@get',['@get',step.resultId,1],step.outputs[j].index]},resume];
        const tag=['@get',step.resultId,0];
        const escape=flowNames ? step.resultId : ['@get',step.resultId,2];
        // At program level a return cannot occur; inside a function it exits the body.
        const continuation=flowNames && !step.loop
          ? ['@if',['@eq',tag,0],resume,escape]
          : flowNames || this.functionDepth
            ? ['@if',['@eq',tag,3],escape,resume] : resume;
        output=['@let',{[step.resultId]:step.ast},continuation];
      } else if (tailFactory || i !== statements.length-1)
        output=['@let',{[this.gensym()]:step.ast},output];
    }
    return this.node(output,last.type,Math.min(LIMIT.depth,statements.length+last.depth+1),this.at());
  }

  expr(minPower = 0) {
    this.skipNewlines();
    const start = this.pop();
    let left;
    if (start.kind === 'number') {
      left = this.node(start.value, Number.isInteger(start.value) ? 'integer' : 'number', 1, start);
    } else if (start.kind === 'string') {
      left = this.node(['@quote',start.value], 'string', 2, start);
    } else if (start.kind === 'id') {
      if (start.value === 'TRUE' || start.value === 'FALSE' || start.value === 'NULL') {
        const value = start.value === 'NULL' ? null : start.value === 'TRUE';
        left = this.node(value, value === null ? 'null' : 'boolean', 1, start);
      } else if (start.value === 'function') {
        left = this.functionLiteral(start);
      } else if (start.value === 'if') {
        left = this.ifExpression(start);
      } else if (['break','next','for','while'].includes(start.value)) {
        this.error('E_UNSUPPORTED','control statement outside supported block',start);
      } else if (start.value === 'return') {
        if (!this.functionDepth) this.error('E_UNSUPPORTED','return outside function',start);
        if (this.at().value !== '(') this.error('E_UNSUPPORTED','R02a requires return(expression)',start);
        const args=this.arguments();
        if (args.length !== 1) this.error('E_ARITY','return needs one argument',start);
        left=args[0];
      } else if (this.bindings.has(start.value)) {
        const binding=this.bindings.get(start.value);
        left = this.at().value === '(' ? this.userCall(start,binding) :
          this.node(binding.id,binding.type,1,start);
      } else if (Object.hasOwn(scalarCalls,start.value) && this.at().value === '(') {
        this.pop();
        this.parenDepth++;
        if (this.parenDepth > LIMIT.depth) this.error('E_LIMIT','parenthesis depth exceeded',start);
        this.skipNewlines();
        if (this.at().value === ')') this.error('E_ARITY','expected one scalar argument',start);
        const argument = this.expr(0);
        this.skipNewlines();
        if (this.at().value === ',') this.error('E_ARITY','expected exactly one scalar argument',this.at());
        if (this.at().value !== ')') this.error('E_SYNTAX','expected closing )',this.at());
        this.pop();
        this.parenDepth--;
        if (!numeric(argument.type) && argument.type !== 'unknown')
          this.error('E_TYPE', start.value + ' expects a numeric scalar', start);
        const [name, result] = scalarCalls[start.value];
        left = this.node([name, argument.ast], result === 'numeric' ? argument.type : result, argument.depth+1,start);
      } else {
        this.error('E_UNSUPPORTED','identifier or call is not available in R01: '+start.value,start);
      }
    } else if (start.value === '(') {
      this.parenDepth++;
      if (this.parenDepth > LIMIT.depth) this.error('E_LIMIT','parenthesis depth exceeded',start);
      left = this.expr(0);
      this.skipNewlines();
      if (this.at().value !== ')') this.error('E_SYNTAX','expected closing )');
      this.pop();
      this.parenDepth--;
    } else if (start.value === '+' || start.value === '-') {
      const operand = this.expr(90); // In R, ^ binds more tightly than unary +/-.
      if (!numeric(operand.type) && operand.type !== 'unknown') this.error('E_TYPE','unary sign expects numeric scalar',start);
      left = start.value === '+' ? operand :
        this.node(['@negate',operand.ast], operand.type, operand.depth+1,start);
    } else if (start.value === '!') {
      const operand = this.expr(35); // R: comparison binds more tightly than !.
      if (operand.type !== 'boolean') this.error('E_TYPE','! expects a logical scalar',start);
      left = this.node(['@not',operand.ast],'boolean',operand.depth+1,start);
    } else if (start.kind === 'eof') {
      this.error('E_SYNTAX','unexpected end of expression',start);
    } else {
      this.error('E_SYNTAX','expected expression',start);
    }

    while (true) {
      if (this.parenDepth) this.skipNewlines();
      const op = this.at();
      const power = op.kind === 'op' ? this.infix(op.value) : -1;
      if (power < minPower || power < 0) break;
      this.pop();
      // Right associative power; all other supported infixes associate left.
      const right = this.expr(power + (op.value === '^' ? 0 : 1));
      const deepest = Math.max(left.depth, right.depth) + 1;
      if (op.value.startsWith('%') && op.value !== '%%' &&
          !['%/%','%in%','%*%','%o%','%x%'].includes(op.value)) {
        const binding=this.bindings.get(op.value);
        if (!binding || binding.type !== 'function')
          this.error('E_UNSUPPORTED','unknown fjR infix: '+op.value,op);
        if (binding.arity !== null && binding.arity !== 2)
          this.error('E_ARITY','infix requires a binary function',op);
        left=this.node([binding.id,left.ast,right.ast],'unknown',deepest,op);
        continue;
      }
      if (op.value === ':' || op.value === '|>' || op.value === '%/%' ||
          (op.value.startsWith('%') && op.value !== '%%') ||
          op.value === '&' || op.value === '|')
        this.error('E_UNSUPPORTED', 'operator '+op.value+' is reserved for a later fjR card',op);
      if (op.value === '%%') {
        if (!['integer','unknown'].includes(left.type) || !['integer','unknown'].includes(right.type))
          this.error('E_TYPE','R01 %% requires portable integer operands',op);
        left = this.node(['@mod',left.ast,right.ast],'integer',deepest,op);
        continue;
      }
      if (['&&','||'].includes(op.value)) {
        if (left.type !== 'boolean' || right.type !== 'boolean')
          this.error('E_TYPE',op.value+' expects logical scalar operands',op);
        left = this.node([op.value === '&&' ? '@and' : '@or',left.ast,right.ast],'boolean',deepest,op);
        continue;
      }
      const name = binaryNames[op.value];
      if (!name) this.error('E_UNSUPPORTED','unsupported operator: '+op.value,op);
      if (['==','!='].includes(op.value)) {
        if (!(numeric(left.type) && numeric(right.type)) &&
            ![left.type,right.type].includes('unknown') && left.type !== right.type)
          this.error('E_TYPE','R01 comparison requires compatible scalar types',op);
        if (left.type === 'null' || right.type === 'null')
          this.error('E_UNSUPPORTED','NULL comparison requires R vector semantics',op);
        left = this.node([name,left.ast,right.ast],'boolean',deepest,op);
      } else if (['<','<=','>','>='].includes(op.value)) {
        if ((!numeric(left.type) && left.type !== 'unknown') ||
            (!numeric(right.type) && right.type !== 'unknown'))
          this.error('E_TYPE','R01 ordered comparison requires numeric scalars',op);
        left = this.node([name,left.ast,right.ast],'boolean',deepest,op);
      } else {
        if ((!numeric(left.type) && left.type !== 'unknown') ||
            (!numeric(right.type) && right.type !== 'unknown'))
          this.error('E_TYPE',op.value+' requires numeric scalar operands',op);
        const type = left.type === 'unknown' || right.type === 'unknown' ? 'unknown' :
          op.value === '/' || op.value === '^' ? 'number' :
          left.type === 'integer' && right.type === 'integer' ? 'integer' : 'number';
        left = this.node([name,left.ast,right.ast],type,deepest,op);
      }
    }
    return left;
  }
  program() {
    this.skipNewlines();
    if (this.at().kind === 'eof') this.error('E_EMPTY','expected an expression');
    const result = this.sequence();
    this.skipNewlines();
    if (this.at().kind !== 'eof') this.error('E_SYNTAX','unexpected trailing token');
    const ast=result.ast;
    // Count the actual emitted JSON node budget and depth, not just syntax nodes.
    const stack = [[ast,1]];
    let count = 0;
    while (stack.length) {
      const [value,depth] = stack.pop();
      if (++count > LIMIT.nodes || depth > LIMIT.depth)
        this.error('E_LIMIT','emitted AST complexity limit exceeded',this.at());
      if (Array.isArray(value)) for (const child of value) stack.push([child,depth+1]);
      else if (value && typeof value === 'object')
        for (const child of Object.values(value)) stack.push([child,depth+1]);
    }
    return ast;
  }
}

export function translateR(source) {
  if (typeof source !== 'string') throw new TypeError('fjR source must be a string');
  if (source.length > LIMIT.source)
    throw new FJRSyntaxError('E_LIMIT','source length exceeds '+LIMIT.source,{line:1,column:1});
  return new Parser(tokenize(source)).program();
}
