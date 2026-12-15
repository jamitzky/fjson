import assert from 'node:assert/strict';
import {createJPdeControls} from '../studio/j-pde-controls.mjs';
function element(tag){
 const attrs=new Map();
 return {tag,attrs,children:[],dataset:{},className:'',textContent:'',value:'',
  setAttribute:(name,val)=>attrs.set(name,val),append(...nodes){this.children.push(...nodes);}
 };
}
const all=root=>[root,...root.children.flatMap(all)];
const definitions={
 diffusion:{title:'Diffusion',description:'Heat',defaults:{dt:.0005,nu:.12},initial:n=>Array.from({length:n},()=>1)},
 burgers:{title:'Burgers',description:'Nonlinear',defaults:{dt:.0002,nu:.08,nonlinear:1},initial:n=>Array.from({length:n},()=>1.5)},
 kdv:{title:'KdV',description:'Dispersive',defaults:{dt:.00001,speed:1,nonlinear:1,beta:.01},initial:n=>Array.from({length:n},()=>.3)}
};
for(const kind of Object.keys(definitions)){
 const pane=element('section');
 const ui=createJPdeControls(pane,kind,definitions[kind],{createElement:element,sourceText:'J sample'});
 assert.equal(pane.children[0],ui.root);
 assert.equal(ui.root.className,'help-body j-pde-lab');
 assert.equal(ui.root.dataset.pde,kind);
 assert.deepEqual(ui.root.children.map(x=>x.tag),['h3','p','div','div','p','div','pre','details']);
 assert.equal(all(pane).find(x=>x.dataset.pde==='source').children[1].textContent,'J sample');
 const fields=all(pane).filter(x=>x.tag==='input');
 assert.equal(fields.some(x=>x.dataset.pde==='n'),true);
 assert.equal(fields.some(x=>x.dataset.pde==='steps'),true);
 assert.equal(ui.run.dataset.pde,'run');
 assert.equal(ui.compare.dataset.pde,'compare');
 assert.equal(ui.backend.value,'');
 assert.deepEqual(ui.backend.children.map(o=>o.value),['interpreter','wasm','gpu']);
 assert.equal(ui.params().n,128);
 assert.equal(ui.params().steps,24);
 ui.n.value='15';
 assert.throws(()=>ui.params(),/Invalid grid or PDE parameters/);
 ui.n.value='128';
 ui.steps.value='1001';
 assert.throws(()=>ui.params(),/Invalid grid or PDE parameters/);
 ui.steps.value='24';
 ui.dt.value='0';
 assert.throws(()=>ui.params(),/Invalid grid or PDE parameters/);
 ui.dt.value=String(definitions[kind].defaults.dt);
 if(kind==='diffusion'){
  assert.equal(ui.nu!==null,true);
  assert.equal(ui.speed,null);
  assert.equal(ui.nonlinear,null);
  ui.dt.value='.01';ui.nu.value='1';
  assert.throws(()=>ui.params(),/Explicit diffusion stability/);
 }
 if(kind==='burgers'){
  assert.equal(ui.nu!==null,true);
  assert.equal(ui.speed,null);
  assert.equal(ui.nonlinear!==null,true);
  ui.dt.value='.01';ui.nu.value='1';
  assert.throws(()=>ui.params(),/Burgers CFL limit/);
 }
 if(kind==='kdv'){
  assert.equal(ui.nu,null);
  assert.equal(ui.speed!==null,true);
  assert.equal(ui.beta!==null,true);
  ui.dt.value='.01';ui.beta.value='1';
  assert.throws(()=>ui.params(),/KdV step limit/);
 }
}
console.log('S3b J/PDE controls: all three equations, form DOM, backend options and stability guards passed');
