// FJScript 0.1: small JavaScript-like, expression-oriented frontend for FJSON.
// No eval(), Function(), or host JavaScript execution is involved.
export class FJScriptSyntaxError extends SyntaxError {}
const tokenRe = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(?:[A-Za-z_$][\w$]*)|===|!==|=>|&&|\|\||<=|>=|==|!=|[{}()[\].,;:?+*\/%!<>=-]/gy;
const prec = {'||':1,'&&':2,'===':3,'!==':3,'==':3,'!=':3,'<':4,'<=':4,'>':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6};
const ops = {'+':'plus','-':'minus','*':'times','/':'divide','%':'mod','===':'eq','==':'eq','!==':'ne','!=':'ne','<':'lt','<=':'le','>':'gt','>=':'gte','&&':'and','||':'or'};
function lex(source) {
  const tokens=[]; let i=0;
  while(i<source.length) {
    tokenRe.lastIndex=i;
    const m=tokenRe.exec(source);
    if(!m) throw new FJScriptSyntaxError('Unexpected character at '+i);
    i=tokenRe.lastIndex;
    if(!/^\s|^\/\//.test(m[0]) && !m[0].startsWith('/*')) tokens.push(m[0]);
  }
  tokens.push('<eof>'); return tokens;
}
export function translateScript(source) {
  const tokens=lex(source); let pos=0;
  const peek=()=>tokens[pos];
  function take(expected) {
    const value=tokens[pos++];
    if(expected!==undefined && value!==expected) throw new FJScriptSyntaxError('Expected '+expected+', found '+value);
    return value;
  }
  const ident=()=>{const v=take();if(!/^[A-Za-z_$][\w$]*$/.test(v)||['const','let','return','if','else','while','for','function'].includes(v))throw new FJScriptSyntaxError('Expected identifier: '+v);return v;};
  function expr(min=0) {
    let left;
    if(peek()==='-'||peek()==='!') {
      const op=take();left=['@'+(op==='-'?'negate':'not'),expr(7)];
    } else if(peek()==='(') {
      take('(');left=expr();take(')');
    } else if(peek()==='[') {
      take('[');const values=[];while(peek()!==']'){values.push(expr());if(peek()!==']')take(',');else break;}take(']');
      left=['@list',...values];
    } else if(peek()==='{') {
      take('{');left={};
      while(peek()!=='}') {
        const key=take();if(!/^[A-Za-z_$][\w$]*$/.test(key)&&!key.startsWith('"'))throw new FJScriptSyntaxError('Invalid object key');
        take(':');left[key.startsWith('"')?JSON.parse(key):key]=expr();
        if(peek()!=='}')take(',');else break;
      }take('}');
    } else {
      const v=take();
      if(/^\d/.test(v))left=Number(v);
      else if(v==='true')left=true;
      else if(v==='false')left=false;
      else if(v==='null')left=null;
      else if(v.startsWith('"'))left=['@quote',JSON.parse(v)];
      else if(v.startsWith("'"))left=['@quote',v.slice(1,-1).replace(/\\'/g,"'")];
      else if(/^[A-Za-z_$][\w$]*$/.test(v))left='@'+v;
      else throw new FJScriptSyntaxError('Unexpected token '+v);
    }
    while(true) {
      if(peek()==='(') {
        take('(');const args=[];while(peek()!==')'){args.push(expr());if(peek()!==')')take(',');else break;}take(')');
        if(typeof left==='string'&&left.startsWith('@'))left=[left,...args];
        else left=['@apply',left,args];
      } else if(peek()==='.' || peek()==='[') {
        if(take()==='.')left=['@get',left,ident()];
        else {const key=expr();take(']');left=['@get',left,key];}
      } else if(peek()==='=>' && min===0) {
        take('=>');if(typeof left!=='string'||!left.startsWith('@'))throw new FJScriptSyntaxError('Arrow parameter must be identifier');
        left=['@function',[left],expr()];
      } else if(peek()==='?' && min===0) {
        take('?');const yes=expr();take(':');left=['@if',left,yes,expr()];
      } else if(prec[peek()]!==undefined && prec[peek()]>min) {
        const op=take(),right=expr(prec[op]);left=['@'+ops[op],left,right];
      } else break;
    }
    return left;
  }
  function statements(end='<eof>') {
    const items=[];
    while(peek()!==end && peek()!=='<eof>') {
      if(peek()==='const') {
        take();const name=ident();take('=');const value=expr();take(';');items.push({name,value});
      } else {
        const value=expr();if(peek()===';')take(';');items.push({value});
        if(peek()!==end&&peek()!=='<eof>'&&tokens[pos-1]!==';')throw new FJScriptSyntaxError('Expected semicolon');
      }
    }
    let body=null;
    for(let i=items.length-1;i>=0;i--) {
      const item=items[i];
      if('name' in item)body=['@let',{['@'+item.name]:item.value},body];
      else if(i===items.length-1)body=item.value;
      else throw new FJScriptSyntaxError('Only final expression may be a statement');
    }
    return body;
  }
  const result=statements();take('<eof>');return result;
}
