import assert from 'node:assert/strict';
import {createAppManagerView} from '../studio/app-manager-view.mjs';

function el(tag) {
 const listeners=new Map();
 return {
  tag,listeners,dataset:{},attributes:{},children:[],className:'',textContent:'',disabled:false,
  setAttribute(name,value){this.attributes[name]=value;},
  append(...nodes){this.children.push(...nodes);},
  replaceChildren(...nodes){this.children=[...nodes];},
  addEventListener(name,fn){listeners.set(name,fn);},
  click(){return listeners.get('click')?.();}
 };
}
const all=root=>[root,...root.children.flatMap(all)];
const button=(root,label)=>all(root).find(node=>node.tag==='button'&&node.textContent===label);
const app={user:true,id:'my-test',name:'Test App',version:'1.0',source:'1+2',language:'nice',persisted:true};
const other={user:false,id:'builtin',name:'Built in',version:'1.0'};
const apps=[app,other],actions=[],pane=el('section'),tab={view:{}};
let busy=false,fail=false;
const handlers={
 createElement:el,listApps:()=>apps,
 sourceDetails:(source,language)=>{actions.push(['source',source,language]);return el('details');},
 openApp:a=>actions.push(['open',a.id]),
 editApp:a=>actions.push(['edit',a.id]),
 exportApp:a=>actions.push(['export',a.id]),
 isBusy:()=>busy,
 packageMaxBytes:262144,
 loadCatalog:async()=>[{id:"example",name:"Example",version:"1.0.0",description:"Demo",bytes:1}],
 downloadCatalogPackage:async id=>({pkg:{raw:"online",manifest:{id,version:"1.0.0"},document:{source:"source"}},origin:{kind:"internet"}}),
 inspectPackage:async bytes=>{if(!bytes.length)throw Error("Invalid package");return {raw:"verified",manifest:{id:"example",version:"1.0.0"},document:{source:"source"}};},
 installPackage:async (raw,origin)=>{actions.push(["install",raw,origin]);return {persisted:true};},
 removeApp:async a=>{
  actions.push(['remove',a.id]);
  if(fail)throw Error('Storage write failed');
  const index=apps.indexOf(a);
  if(index<0)return false;
  apps.splice(index,1);
  tab.view.refreshApps();
  return true;
 }
};
const view=createAppManagerView(tab,pane,handlers);
assert.equal(view.root.className,'help-body');
assert(all(view.root).some(n=>n.textContent==='Installed applications'));
assert.equal(typeof tab.view.refreshApps,'function');
assert.equal(all(pane).filter(n=>n.tag==='section').length,4);
assert.equal(all(pane).some(n=>n.textContent==='Built in'),false);
assert(all(pane).some(n=>n.textContent==='Test App · 1.0 · OPFS'));
assert.deepEqual(actions[0],['source','1+2','nice']);
button(pane,'Open').click();button(pane,'Edit source').click();button(pane,'Export').click();
assert(actions.some(x=>x[0]==='open'));
assert(actions.some(x=>x[0]==='edit'));
assert(actions.some(x=>x[0]==='export'));
button(pane,'Remove…').click();
assert(button(pane,'Confirm removal'));
assert(button(pane,'Cancel'));
button(pane,'Cancel').click();
assert.equal(button(pane,'Confirm removal'),undefined,'cancel returns to base view');
button(pane,'Remove…').click();
busy=true;
await button(pane,'Confirm removal').click();
assert.equal(apps.length,2,'busy guard denies removal');
busy=false;
fail=true;
await button(pane,'Confirm removal').click();
assert.equal(view.status.textContent,'Storage write failed');
assert.equal(button(pane,'Confirm removal').disabled,false,'failure permits retry');
fail=false;
await button(pane,'Confirm removal').click();
assert.equal(apps.length,1);
assert.equal(view.status.textContent,'Removed Test App; open instances are unchanged');
assert(all(pane).some(n=>n.textContent==='No user apps installed'));
tab.view.refreshApps();
assert(all(pane).some(n=>n.textContent==='No user apps installed'));
const file=all(pane).find(n=>n.tag==='input');
const install=button(pane,'Install reviewed package');
assert.equal(install.disabled,true);
file.files=[{size:1,arrayBuffer:async()=>new Uint8Array([1]).buffer}];
await file.listeners.get('change')();
assert.equal(install.disabled,false);
assert(all(pane).some(n=>n.textContent.includes('SHA-256 verified')));
busy=true;await install.click();assert(!actions.some(a=>a[0]==='install'));
busy=false;await install.click();assert(actions.some(a=>a[0]==='install'&&a[1]==='verified'));
assert.equal(install.disabled,true);
file.files=[{size:0,arrayBuffer:async()=>new ArrayBuffer(0)}];
await file.listeners.get('change')();
assert.equal(install.disabled,true);
assert(all(pane).some(n=>n.textContent.includes('Package rejected')));
await button(pane,'Load online catalog').click();
await button(pane,'Download for review').click();
assert(all(pane).some(n=>n.textContent.includes('Internet geladen')));
await install.click();
assert(actions.some(a=>a[0]==='install'&&a[1]==='online'&&a[2]?.kind==='internet'));
console.log('S3b App Manager: display, callback dispatch, confirmation, busy guard, error/retry and remove passed');
