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
      else if(/^[A-Za-z_$][\w$]*$/.test(v))left='@'+(resolve(v)?.emitted||v);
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
  let gensym=0;
  // Lexical scope frames track declarations, including immutable bindings.
  const scopes=[new Map()];
  let bindingSerial=0;
  // Identity belongs to a declaration, not its spelling. Shadowed names have
  // different IDs even when they share the same source-level identifier.
  const declare=(name,kind,hygienic=false)=>{
    const frame=scopes[scopes.length-1];
    if(frame.has(name)) throw new FJScriptSyntaxError('Duplicate declaration: '+name);
    const shadowed=hygienic && scopes.slice(0,-1).some(scope=>scope.has(name));
    const id=++bindingSerial;
    let emitted=name;
    if(shadowed) {
      emitted='__fjs_binding_'+id;
      while(tokens.includes(emitted)) emitted+='_';
    }
    const binding={id,name,kind,emitted};
    frame.set(name,binding);
    return binding;
  };
  const resolve=(name)=>{
    for(let i=scopes.length-1;i>=0;i--)
      if(scopes[i].has(name)) return scopes[i].get(name);
    return null;
  };
  const canAssign=(name)=>resolve(name)?.kind==='let';
  const mutableBindings=()=>{
    const visible=new Map();
    for(const frame of scopes) for(const [name,binding] of frame) visible.set(name,binding);
    return [...visible.values()].filter(binding=>binding.kind==='let');
  };
  const mutableNames=()=>mutableBindings().map(binding=>binding.emitted);
  const fresh=(label)=>'@__fjs_'+label+'_'+(gensym++);
  let functionDepth=0;
  function block(parameters=[],isFunction=false) {
    take('{');
    scopes.push(new Map());
    if(isFunction) functionDepth++;
    try {
      for(const name of parameters) declare(name,'parameter');
      const body=statements('}');take('}');return body;
    } finally {
      scopes.pop();
      if(isFunction) functionDepth--;
    }
  }
  function params() {
    take('(');const names=[];
    while(peek()!==')'){names.push('@'+ident());if(peek()!==')')take(',');else break;}
    take(')');return names;
  }
  // Loop body returns [state..., control], control: 0=normal, 1=break, 2=continue.
  function compileLoop(kind, states, body, options) {
    const loop=fresh('loop'),vector=fresh('control');
    if(kind==='for') options.index=fresh('index');
    const snapshot=['@list',...states.map(n=>'@'+n)];
    const bodyResult=lowerLoopBody(body,['@list',...states.map(n=>'@'+n),0],states);
    const updated=states.map((_,i)=>['@get',vector,i]);
    const onBreak=['@list',...updated];
    const next=kind==='for'?[loop,['@plus',options.index,1],...updated]:[loop,...updated];
    const iteration=['@let',{[vector]:bodyResult},['@if',['@eq',['@get',vector,states.length],1],onBreak,next]];
    if(kind==='for') {
      const array=fresh('array'),index=options.index;
      const fn=['@function',[index,...states.map(n=>'@'+n)],['@if',['@lt',index,['@length',array]],['@let',{['@'+options.variable]:['@get',array,index]},iteration],snapshot]];
      return ['@let',{[array]:options.iterable},['@letrec',{[loop]:fn},[loop,0,...states.map(n=>'@'+n)]]];
    }
    const fn=['@function',states.map(n=>'@'+n),['@if',options.condition,iteration,snapshot]];
    return ['@letrec',{[loop]:fn},[loop,...states.map(n=>'@'+n)]];
  }
  function loopBlock(states) {
    take('{');const items=[];
    scopes.push(new Map());
    try {
    while(peek()!=='}' && peek()!=='<eof>') {
      if(peek()==='let'||peek()==='const') {
        const kind=take(),name=ident();take('=');const value=expr();take(';');
        const binding=declare(name,kind,true);items.push({declaration:true,name:binding.emitted,value,bindingId:binding.id});
      } else if(peek()==='for') {
        take();take('(');const variable=ident(),keyword=take();
        if(keyword!=='in'&&keyword!=='of')throw new FJScriptSyntaxError('Expected in or of');
        const source=expr();take(')');
        const iterable=keyword==='in'?['@keys',source]:source;
        const nestedStates=mutableNames();
        const body=loopBlock(nestedStates);
        items.push({nested:compileLoop('for',nestedStates,body,{variable,iterable}),nestedStates});
      } else if(peek()==='while') {
        take();take('(');const condition=expr();take(')');
        const nestedStates=mutableNames();
        const body=loopBlock(nestedStates);
        items.push({nested:compileLoop('while',nestedStates,body,{condition}),nestedStates});
      } else if(peek()==='if') {
        take();take('(');const condition=expr();take(')');
        const yes=loopBlock(states);
        let no=[];if(peek()==='else'){take();no=loopBlock(states);}
        items.push({conditional:condition,yes,no});
      } else if(peek()==='return') {
        throw new FJScriptSyntaxError('return inside loops requires structured return lowering (not yet supported)');
      } else if(peek()==='break'||peek()==='continue') {
        const control=take();take(';');items.push({control});
      } else if(/^[A-Za-z_$][\w$]*$/.test(peek())&&tokens[pos+1]==='=') {
        const name=ident();if(!canAssign(name))throw new FJScriptSyntaxError('Assignment to non-let variable: '+name);
        take('=');const value=expr();take(';');const binding=resolve(name);items.push({name:binding.emitted,value,bindingId:binding.id});
      } else {
        const value=expr();take(';');items.push({value});
      }
    }
    take('}');return items;
    } finally { scopes.pop(); }
  }
  function lowerLoopBody(items,tail,states) {
    let result=tail;
    for(let i=items.length-1;i>=0;i--) {
      const item=items[i];
      if(item.control) {
        result=['@list',...states.map(n=>'@'+n),item.control==='break'?1:2];
      } else if(Object.hasOwn(item,'conditional')) {
        const vector=fresh('branch_state');
        const snapshot=['@list',...states.map(n=>'@'+n),0];
        const yes=lowerLoopBody(item.yes,snapshot,states);
        const no=lowerLoopBody(item.no,snapshot,states);
        let next=result;
        for(let j=states.length-1;j>=0;j--)
          next=['@let',{['@'+states[j]]:['@get',vector,j]},next];
        result=['@let',{[vector]:['@if',item.conditional,yes,no]},['@if',['@eq',['@get',vector,states.length],0],next,vector]];
      } else if(item.declaration) {
        result=['@let',{['@'+item.name]:item.value},result];
      } else if(item.nested) {
        const vector=fresh('nested_state');
        let next=result;
        for(let j=item.nestedStates.length-1;j>=0;j--)
          next=['@let',{['@'+item.nestedStates[j]]:['@get',vector,j]},next];
        result=['@let',{[vector]:item.nested},next];
      } else result=['@let',{[item.name?'@'+item.name:fresh('effect')]:item.value},result];
    }
    return result;
  }
  function statements(end='<eof>', loopContext=null) {
    const items=[];
    while(peek()!==end && peek()!=='<eof>') {
      if(peek()==='let' || peek()==='const') {
        const kind=take();const name=ident();take('=');const value=expr();take(';');const binding=declare(name,kind);items.push({type:'binding',name:binding.emitted,value,bindingId:binding.id});
      } else if(/^[A-Za-z_$][\w$]*$/.test(peek()) && tokens[pos+1]==='=') {
        const name=ident();if(!canAssign(name))throw new FJScriptSyntaxError('Assignment to non-let variable: '+name);take('=');const value=expr();take(';');const binding=resolve(name);items.push({type:'assign',name:binding.emitted,value,bindingId:binding.id});
      } else if(peek()==='function') {
        take();const name=ident(),names=params();
        declare(name,'function');
        const body=block(names.map(n=>n.slice(1)),true);
        items.push({type:'function',name,value:['@function',names,body]});
      } else if(peek()==='return') {
        if(!functionDepth) throw new FJScriptSyntaxError('return outside function');
        take();const value=expr();take(';');items.push({type:'return',value});
        if(peek()!==end)throw new FJScriptSyntaxError('Statements after return are not supported');
      } else if(peek()==='break'||peek()==='continue') {
        throw new FJScriptSyntaxError(peek()+' outside loop');
      } else if(peek()==='for') {
        take();take('(');const variable=ident();const iteratorKeyword=take();
        if(iteratorKeyword!=='in' && iteratorKeyword!=='of') throw new FJScriptSyntaxError('Expected in or of, found '+iteratorKeyword);
        const sourceIterable=expr();take(')');
        const iterable=iteratorKeyword==='in' ? ['@keys',sourceIterable] : sourceIterable;
        const states=mutableNames(),body=loopBlock(states);
        items.push({type:'loop',states,value:compileLoop('for',states,body,{variable,iterable})});
      } else if(peek()==='while') {
        take();take('(');const condition=expr();take(')');
        const states=mutableNames(),body=loopBlock(states);
        items.push({type:'loop',states,value:compileLoop('while',states,body,{condition})});
      } else if(peek()==='if') {
        take();take('(');const condition=expr();take(')');
        const states=mutableNames();
        // Keep expression-valued terminal branches (including terminal return).
        // Stateful branches are lowered to a vector and rebound after selection.
        const branchStart=pos;
        const yes=block();
        let no=null;if(peek()==='else'){take();no=block();}
        const branchEnd=pos;
        const branchTokens=tokens.slice(branchStart,branchEnd);
        const localNames=new Set();
        for(let i=0;i<branchTokens.length-1;i++)
          if(branchTokens[i]==='let'||branchTokens[i]==='const') localNames.add(branchTokens[i+1]);
        const hasAssignments=branchTokens.some((t,i,a)=>/^[A-Za-z_$][\w$]*$/.test(t)&&a[i+1]==='='&&!localNames.has(t));
        if(hasAssignments && states.some(name=>localNames.has(name)))
          throw new FJScriptSyntaxError('Mixed shadowing and outer assignments in if/else are not yet supported');
        if(hasAssignments) {
          pos=branchStart;
          const yesItems=loopBlock(states);
          let noItems=[];if(peek()==='else'){take();noItems=loopBlock(states);}
          const snapshot=['@list',...states.map(n=>'@'+n),0];
          const value=['@if',condition,lowerLoopBody(yesItems,snapshot,states),lowerLoopBody(noItems,snapshot,states)];
          items.push({type:'branchState',states,value});
        } else items.push({type:'conditional',value:['@if',condition,yes,no]});
      } else {
        const value=expr();if(peek()===';')take(';');
        else if(peek()!==end&&peek()!=='<eof>')throw new FJScriptSyntaxError('Expected semicolon');
        items.push({type:'expression',value});
      }
    }
    let body=null;
    for(let i=items.length-1;i>=0;i--) {
      const item=items[i];
      if(item.type==='branchState') {
        const vector=fresh('branch_state');
        let next=body;
        for(let j=item.states.length-1;j>=0;j--)
          next=['@let',{['@'+item.states[j]]:['@get',vector,j]},next];
        body=['@let',{[vector]:item.value},next];
      } else if(item.type==='loop') {
        const result=fresh('state');let next=body;
        for(let j=item.states.length-1;j>=0;j--)next=['@let',{['@'+item.states[j]]:['@get',result,j]},next];
        body=['@let',{[result]:item.value},next];
      } else if(item.type==='assign')body=['@let',{['@'+item.name]:item.value},body];
      else if(item.type==='binding')body=['@let',{['@'+item.name]:item.value},body];
      else if(item.type==='function')body=['@letrec',{['@'+item.name]:item.value},body];
      else if(item.type==='return')body=item.value;
      else if(item.type==='conditional' && i===items.length-1)body=item.value;
      else if(item.type==='conditional')body=['@let',{[fresh('effect')]:item.value},body];
      else if(i===items.length-1)body=item.value;
      else body=['@let',{[fresh('effect')]:item.value},body];
    }
    return body;
  }
  const result=statements();take('<eof>');return result;
}
