// SPDX-License-Identifier: GPL-3.0-only
// fjR R01: bounded, pure R-expression frontend targeting frozen FJSON Core 0.3.
// No R runtime, host eval, mutable bindings, vectors or user-defined functions yet.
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
  }
  at() { return this.tokens[this.i]; }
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
        if (!numeric(argument.type))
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
      if (!numeric(operand.type)) this.error('E_TYPE','unary sign expects numeric scalar',start);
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
      if (op.value === ':' || op.value === '|>' || op.value === '%/%' ||
          (op.value.startsWith('%') && op.value !== '%%') ||
          op.value === '&' || op.value === '|')
        this.error('E_UNSUPPORTED', 'operator '+op.value+' is reserved for a later fjR card',op);
      if (op.value === '%%') {
        if (left.type !== 'integer' || right.type !== 'integer')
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
        if (!(numeric(left.type) && numeric(right.type)) && left.type !== right.type)
          this.error('E_TYPE','R01 comparison requires compatible scalar types',op);
        if (left.type === 'null' || right.type === 'null')
          this.error('E_UNSUPPORTED','NULL comparison requires R vector semantics',op);
        left = this.node([name,left.ast,right.ast],'boolean',deepest,op);
      } else if (['<','<=','>','>='].includes(op.value)) {
        if (!numeric(left.type) || !numeric(right.type))
          this.error('E_TYPE','R01 ordered comparison requires numeric scalars',op);
        left = this.node([name,left.ast,right.ast],'boolean',deepest,op);
      } else {
        if (!numeric(left.type) || !numeric(right.type))
          this.error('E_TYPE',op.value+' requires numeric scalar operands',op);
        const type = op.value === '/' || op.value === '^' ? 'number' :
          left.type === 'integer' && right.type === 'integer' ? 'integer' : 'number';
        left = this.node([name,left.ast,right.ast],type,deepest,op);
      }
    }
    return left;
  }
  program() {
    this.skipNewlines();
    if (this.at().kind === 'eof') this.error('E_EMPTY','expected a scalar expression');
    const result = this.expr();
    this.skipNewlines();
    if (this.at().value === ';') { this.pop(); this.skipNewlines(); }
    const next = this.at();
    if (next.kind !== 'eof') {
      const code = next.value === '<-' || next.value === '=' || next.value === ';' ?
        'E_UNSUPPORTED' : next.kind === 'id' || next.kind === 'number' ? 'E_UNSUPPORTED' : 'E_SYNTAX';
      this.error(code,'R01 accepts one expression, not statements or extra tokens',next);
    }
    // Count the actual emitted JSON node budget and depth, not just syntax nodes.
    const stack = [[result.ast,1]];
    let count = 0;
    while (stack.length) {
      const [value,depth] = stack.pop();
      if (++count > LIMIT.nodes || depth > LIMIT.depth)
        this.error('E_LIMIT','emitted AST complexity limit exceeded',this.at());
      if (Array.isArray(value)) for (const child of value) stack.push([child,depth+1]);
      else if (value && typeof value === 'object')
        for (const child of Object.values(value)) stack.push([child,depth+1]);
    }
    return result.ast;
  }
}

export function translateR(source) {
  if (typeof source !== 'string') throw new TypeError('fjR source must be a string');
  if (source.length > LIMIT.source)
    throw new FJRSyntaxError('E_LIMIT','source length exceeds '+LIMIT.source,{line:1,column:1});
  return new Parser(tokenize(source)).program();
}
