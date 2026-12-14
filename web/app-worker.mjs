// Dedicated app execution worker; messages carry only source, JSON events and bounded UI trees.
import { Closure, Interpreter, parseJson } from '../js/fjson.mjs';
import { translateNice } from '../studio/fjnice.mjs';
import { translateScript } from '../studio/fjscript.mjs';
function appJson(value,depth=0,budget={n:0}){
 if(++budget.n>8192||depth>32)throw Error('App data complexity limit');
 if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))return value;
 if(typeof value==='string'&&value.length<=8192)return value;
 if(Array.isArray(value))return value.map(v=>appJson(v,depth+1,budget));
 if(value&&typeof value==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(value)))return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,appJson(v,depth+1,budget)]));
 throw Error('App state and view must contain only bounded JSON data');
}
function compileUserApp(source,language){
 if(typeof source!=='string'||source.length>32768||!['json','nice'].includes(language))throw Error('Invalid app source');
 const vm=new Interpreter({maxSteps:100000,maxDepth:100});
 const def=vm.eval(language==='nice'?translateNice(source):language==='script'?translateScript(source):parseJson(source));
 if(!def||typeof def!=='object'||typeof def.id!=='string'||!(/^[a-z][a-z0-9-]{0,47}$/.test(def.id))||typeof def.name!=='string'||!def.name.trim()||def.name.length>80||typeof def.version!=='string'||def.version.length>32||!Array.isArray(def.permissions)||def.permissions.length!==0||!(def.view instanceof Closure)||!(def.update instanceof Closure)||def.view.minArity!==1||def.view.maxArity!==1||def.update.minArity!==2||def.update.maxArity!==2)throw Error('App requires id, name, version, permissions: [], initialState, view(state), update(state,event)');
 const state=appJson(def.initialState);
 const call=(fn,args)=>{vm.steps=0;return appJson(vm.invoke(fn,args,0));};
 const view=state=>call(def.view,[state]),update=(state,event)=>call(def.update,[state,event]);
 validateAppView(view(state));
 return {id:def.id,name:def.name,version:def.version,kind:'app',singleton:false,user:true,source,language,state,view,update};
}
function validateAppView(node,depth=0,budget={n:0}){
 if(++budget.n>256||depth>16||!node||typeof node!=='object'||Array.isArray(node))throw Error('Invalid UI tree');
 if(!['column','row','text','button','input','slider','select','table','plot','canvas'].includes(node.type))throw Error('Unsupported UI component: '+node.type);
 if(['column','row'].includes(node.type)){
   if(!Array.isArray(node.children))throw Error('Container requires children');
   node.children.forEach(n=>validateAppView(n,depth+1,budget));
 }else{
   if(node.type==='text'&&!['string','number','boolean'].includes(typeof node.text))throw Error('Text requires scalar');
   if(node.type==='button'&&(typeof node.text!=='string'||typeof node.action!=='string'||node.action.length>100))throw Error('Button requires text and action');
   if(node.type==='input'&&(typeof node.action!=='string'||node.action.length>100||typeof node.value!=='string'||node.value.length>2048))throw Error('Input requires action and value');
   if(node.type==='slider'&&(![node.min,node.max,node.step,node.value].every(Number.isFinite)||node.max<=node.min||node.step<=0||node.value<node.min||node.value>node.max||typeof node.action!=='string'||node.action.length>100))throw Error('Invalid slider');
   if(node.type==='select'&&(typeof node.action!=='string'||node.action.length>100||typeof node.value!=='string'||!Array.isArray(node.options)||node.options.length>100||!node.options.every(o=>o&&typeof o.label==='string'&&typeof o.value==='string')||!node.options.some(o=>o.value===node.value)))throw Error('Invalid select');
   if(node.type==='plot'&&(!Array.isArray(node.points)||node.points.length<2||node.points.length>1000||!node.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e100))||!['line','scatter'].includes(node.mode??'line')))throw Error('Invalid plot');
   if(node.type==='canvas'&&(!Number.isInteger(node.width)||!Number.isInteger(node.height)||node.width<1||node.height<1||node.width>64||node.height>64||!Array.isArray(node.pixels)||node.pixels.length!==node.width*node.height||!node.pixels.every(v=>Number.isInteger(v)&&v>=0&&v<=255)))throw Error('Invalid grayscale canvas');
   if(node.type==='table'&&(!Array.isArray(node.headers)||node.headers.length<1||node.headers.length>20||!node.headers.every(h=>typeof h==='string')||!Array.isArray(node.rows)||node.rows.length>100||!node.rows.every(r=>Array.isArray(r)&&r.length===node.headers.length&&r.every(c=>c===null||['string','number','boolean'].includes(typeof c)))))throw Error('Invalid table');
 }
}

let runtime=null,state=null;
self.onmessage=({data:m})=>{
 try{
  if(m.kind==='init'){runtime=compileUserApp(m.source,m.language);state=runtime.state;}
  else if(m.kind==='event'&&runtime){const next=runtime.update(appJson(state),appJson(m.event));const tree=runtime.view(appJson(next));validateAppView(tree);state=next;self.postMessage({id:m.id,tree});return;}
  else throw Error('Invalid worker request');
  const tree=runtime.view(appJson(state));validateAppView(tree);self.postMessage({id:m.id,tree});
 }catch(e){self.postMessage({id:m.id,error:String(e.message).slice(0,2000)});}
};
