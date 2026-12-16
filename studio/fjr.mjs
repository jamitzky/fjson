// SPDX-License-Identifier: GPL-3.0-only
// fjR R02b1: bounded state-threaded while loops atop lexical R02a and Core 0.3.
// No R runtime, host eval, mutable environments, vectors or loops yet.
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
    if (token.kind !== 'id' || ['TRUE','FALSE','NULL','function','if','else','return'].includes(token.value))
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

  whileStatement() {
    const start=this.pop();
    if (this.loopDepth) this.error('E_UNSUPPORTED','nested loops are deferred to R02b2',start);
    // Parameterize the entire visible lexical state. Each loop iteration
    // receives values, not mutable host environments or R promises.
    const outer=this.bindings;
    const names=[...outer.keys()];
    if (names.length>64) this.error('E_LIMIT','too many captured loop bindings',start);
    const parameters=names.map(()=>this.gensym());
    const loopId=this.gensym(), resultId=this.gensym();
    this.bindings=new Map(names.map((name,i)=>[name,{...outer.get(name),id:parameters[i]}]));
    this.loopDepth++;
    let expression, body;
    try {
      if (this.at().value!=='(') this.error('E_SYNTAX','while requires (condition)',start);
      this.pop();this.parenDepth++;
      expression=this.expr();
      this.skipNewlines();
      if(this.at().value!==')')this.error('E_SYNTAX','expected closing ) for while',this.at());
      this.pop();this.parenDepth--;
      if(expression.type!=='boolean')this.error('E_TYPE','while condition must be logical scalar',start);
      this.skipNewlines();
      if(this.at().value!=='{')this.error('E_UNSUPPORTED','R02b1 while requires a braced body');
      this.pop();
      body=this.sequence('}',()=>{
        const updated=names.map(name=>this.bindings.get(name).id);
        return [loopId,...updated];
      },new Set(names));
      this.pop();
    } finally {
      this.bindings=outer;
      this.loopDepth--;
    }
    const fn=['@function',parameters,['@if',expression.ast,body.ast,['@list',...parameters]]];
    const ast=['@letrec',{[loopId]:fn},[loopId,...names.map(name=>outer.get(name).id)]];
    const outputs=names.map((name,i)=>{
      const binding={...outer.get(name),id:this.gensym()};
      this.bindings.set(name,binding);
      return {id:binding.id,index:i};
    });
    this.node(ast,'unknown',4,start);
    return {kind:'loop',ast,resultId,outputs};
  }

  sequence(terminator = 'eof',tailFactory = null,assignmentGuard = null) {
    // All user-visible names resolve through compiler-owned binding IDs.
    // A snapshot on rebinding preserves a function closure's previous capture.
    const statements = [];
    let last = this.node(null,'null',1,this.at());
    this.skipNewlines();
    while (!this.isBoundary(terminator)) {
      if (this.at().kind === 'eof') this.error('E_SYNTAX','unterminated block');
      if (this.at().value === 'while') {
        if (tailFactory === null && terminator !== 'eof' && !this.functionDepth)
          this.error('E_UNSUPPORTED','while unsupported in this block');
        const step=this.whileStatement();
        statements.push(step);
        last=this.node(null,'null',1,this.at());
      } else if (this.at().kind === 'id' && this.peek()?.value === '<-') {
        const name = this.pop();
        this.validateName(name);
        if (assignmentGuard && !assignmentGuard.has(name.value))
          this.error('E_UNSUPPORTED','new loop-body bindings are deferred to R02b2',name);
        this.pop();
        this.skipNewlines();
        const recursive = this.at().value === 'function';
        const id = this.gensym();
        if (recursive) this.bindings.set(name.value,{id,type:'function',arity:null});
        const value = this.expr();
        if (!recursive && value.type === 'function') {
          // A function assigned through a computed expression is not automatically recursive.
          this.bindings.set(name.value,{id,type:'function',arity:value.arity ?? null});
        } else {
          this.bindings.set(name.value,{id,type:value.type,arity:value.arity ?? null});
        }
        statements.push({kind:'binding',id,recursive,ast:value.ast});
        last = this.node(id,value.type,1,name);
      } else {
        const isReturn = this.at().value === 'return';
        last = this.expr();
        if (isReturn && this.at().value !== '}' && this.at().kind !== 'eof' &&
            this.at().value !== ';' && this.at().kind !== 'nl')
          this.error('E_SYNTAX','return must terminate function block');
        statements.push({kind:'expression',ast:last.ast,isReturn});
      }
      const delim = this.at();
      if (this.isBoundary(terminator)) break;
      if (delim.value === ';' || delim.kind === 'nl') {
        this.pop();
        this.skipNewlines();
        continue;
      }
      this.error('E_SYNTAX','expected newline, semicolon or end of block',delim);
    }
    if (statements.slice(0,-1).some(step=>step.isReturn))
      this.error('E_UNSUPPORTED','R02a supports return only as final function statement');
    let output = tailFactory ? tailFactory() : last.ast;
    // Wrap in original evaluation order; @letrec is needed only for a function's self-reference.
    for (let i=statements.length-1;i>=0;i--) {
      const step=statements[i];
      if (step.kind==='binding')
        output=[step.recursive?'@letrec':'@let',{[step.id]:step.ast},output];
      else if (step.kind==='loop') {
        for (let j=step.outputs.length-1;j>=0;j--)
          output=['@let',{[step.outputs[j].id]:['@get',step.resultId,step.outputs[j].index]},output];
        output=['@let',{[step.resultId]:step.ast},output];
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
