// SPDX-License-Identifier: GPL-3.0-only
// Trusted Studio adapter. No raw HTML, script, URL, CSS, or host-object access.
const domTags = new Set('div section article header footer main h1 h2 h3 h4 p span strong em small pre code ul ol li table thead tbody tr th td button label input select option output hr br details summary svg g path line polyline polygon rect circle ellipse text'.split(' '));
const domSvgTags = new Set('svg g path line polyline polygon rect circle ellipse text'.split(' '));
const domAttrs = new Set('id class title role aria-label aria-live type value min max step placeholder checked disabled selected open for colspan rowspan viewBox width height x y x1 y1 x2 y2 cx cy r rx ry d points fill stroke stroke-width opacity font-size text-anchor'.split(' '));
const domEvents = new Set(['click','input','change']);
const domCopy = x => JSON.parse(JSON.stringify(x));
const domFail = msg => { throw new Error('DOM: '+msg); };
function domTree(value) {
  let count=0, size=0; const ids=new Set();
  function visit(v,depth,svg=false) {
    if (++count>4000 || depth>48) domFail('tree limit exceeded');
    if (typeof v==='string'||typeof v==='number'||typeof v==='boolean') {
      const t=String(v); size+=t.length; if(size>250000)domFail('text limit exceeded');return t;
    }
    if (!v||typeof v!=='object'||Array.isArray(v)||!domTags.has(v.tag))domFail('invalid or disallowed tag');
    const inSvg=svg||v.tag==='svg';if(inSvg&&!domSvgTags.has(v.tag)||!inSvg&&domSvgTags.has(v.tag))domFail('invalid SVG nesting');
    const attrs=v.attrs??{}, children=v.children??[];
    if(!attrs||typeof attrs!=='object'||Array.isArray(attrs)||!Array.isArray(children))domFail('invalid attributes or children');
    const safe={};
    for(const [k,val] of Object.entries(attrs)){
      if(!domAttrs.has(k)||!['string','number','boolean'].includes(typeof val))domFail('disallowed attribute '+k);
      const t=String(val);size+=t.length;if(size>250000||t.length>50000)domFail('attribute limit exceeded');
      if(['fill','stroke'].includes(k)&&! /^(?:none|currentColor|#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,24})$/.test(t))domFail('invalid paint');
      if(k==='type'&&v.tag==='input'&&!['text','number','range','checkbox'].includes(t))domFail('input type not allowed');
      if(k==='id'){if(typeof val!=='string'||!/^[A-Za-z_][\w-]{0,80}$/.test(t)||ids.has(t))domFail('invalid or duplicate id');ids.add(t);}
      safe[k]=val;
    }
    return {tag:v.tag,attrs:safe,children:children.map(c=>visit(c,depth+1,inSvg))};
  }
  const tree=visit(value,0);if(typeof tree==='string')domFail('root must be a node');return tree;
}
function domNode(tag,attrs,children){return domTree({tag,attrs,children:Array.isArray(children)?children:[children]});}
function domMatch(tree,selector){
  if(typeof selector!=='string'||! /^(?:#[A-Za-z_][\w-]{0,80}|[a-z][a-z0-9]*)$/.test(selector))domFail('use #id or tag selector');
  const matches=[];function visit(n){if(typeof n==='string')return;if(selector[0]==='#'?String(n.attrs.id)===selector.slice(1):n.tag===selector)matches.push(n);n.children.forEach(visit);}visit(tree);return matches;
}
function domMarkup(n){
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  if(typeof n==='string')return esc(n);
  const a=Object.entries(n.attrs).map(([k,v])=>v===false?'':v===true?' '+k:' '+k+'="'+esc(v)+'"').join('');
  return '<'+n.tag+a+'>'+(['input','hr','br'].includes(n.tag)?'':n.children.map(domMarkup).join('')+'</'+n.tag+'>');
}
function domPlot(xs,ys){
  if(!Array.isArray(xs)||!Array.isArray(ys)||xs.length!==ys.length||xs.length<2||xs.length>2000||[...xs,...ys].some(x=>typeof x!=='number'||!Number.isFinite(x)))domFail('plot expects 2–2000 finite x/y pairs');
  const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);
  if(!Number.isFinite(b-a)||!Number.isFinite(d-c))domFail('plot range overflow');
  const sx=x=>40+520*(b===a?.5:(x-a)/(b-a)),sy=y=>220-190*(d===c?.5:(y-c)/(d-c));
  const points=xs.map((x,i)=>sx(x).toFixed(2)+','+sy(ys[i]).toFixed(2)).join(' ');
  return domNode('svg',{viewBox:'0 0 600 260',width:'100%',role:'img','aria-label':'Line plot'},[
    {tag:'line',attrs:{x1:40,y1:30,x2:40,y2:220,stroke:'gray'},children:[]},
    {tag:'line',attrs:{x1:40,y1:220,x2:560,y2:220,stroke:'gray'},children:[]},
    {tag:'polyline',attrs:{points,fill:'none',stroke:'#2563eb','stroke-width':2},children:[]},
    {tag:'text',attrs:{x:40,y:244,'font-size':12},children:[String(a)]},
    {tag:'text',attrs:{x:560,y:244,'font-size':12,'text-anchor':'end'},children:[String(b)]},
    {tag:'text',attrs:{x:5,y:30,'font-size':12},children:[String(d)]},
    {tag:'text',attrs:{x:5,y:220,'font-size':12},children:[String(c)]}
  ]);
}
export function createDomAdapter({target,paint,accepts,invoke,onError}) {
  const handlers=new Map();
  const get=()=>target();
  const replace=(tab,tree)=>{const checked=domTree(tree);const previous=tab.domTree;tab.domTree=checked;try{paint(tab);}catch(e){tab.domTree=previous;throw e;}return domCopy(checked);};
  const edit=fn=>{const tab=get(),tree=domCopy(tab.domTree);fn(tree);return replace(tab,tree);};
  const find=(tree,selector)=>{const n=domMatch(tree,selector);if(n.length!==1)domFail('selector must match exactly one node');return n[0];};
  const functions=[
    ['node',3,'Construct validated JSON DOM node',(tag,attrs,children)=>domNode(tag,attrs,children),true],
    ['plot',2,'Construct offline SVG line plot from x/y arrays',domPlot,true],
    ['html',1,'Serialize validated DOM tree as escaped HTML',tree=>domMarkup(domTree(tree)),true],
    ['tree',0,'Read selected HTML tab tree',()=>domCopy(get().domTree),false],
    ['render',1,'Replace selected HTML tab document',tree=>{const tab=get();return replace(tab,tree);},false],
    ['query',1,'Read matching nodes (#id or tag)',selector=>domCopy(domMatch(get().domTree,selector)),false],
    ['append',2,'Append node to exactly one matching parent',(selector,node)=>edit(tree=>find(tree,selector).children.push(domTree(node))),false],
    ['set',2,'Set attributes or text on one matching node',(selector,patch)=>edit(tree=>{const n=find(tree,selector);if(!patch||typeof patch!=='object'||Array.isArray(patch))domFail('invalid patch');for(const [k,v] of Object.entries(patch)){if(k==='text'){if(!['string','number','boolean'].includes(typeof v))domFail('text must be scalar');n.children=[String(v)];}else if(domAttrs.has(k))n.attrs[k]=v;else domFail('invalid patch key '+k);}}),false],
    ['remove',1,'Remove one matching nonroot node',selector=>edit(tree=>{const n=find(tree,selector);if(n===tree)domFail('cannot remove root');function walk(p){if(typeof p==='string')return;p.children=p.children.filter(c=>c!==n);p.children.forEach(walk);}walk(tree);}),false],
    ['on',3,'Register closure for click/input/change on #id',(selector,event,fn)=>{const tab=get();if(typeof selector!=='string'||!selector.startsWith('#')||!domEvents.has(event)||!accepts(fn,1))domFail('expected #id, supported event, unary closure');find(tab.domTree,selector);let h=handlers.get(tab.id);if(!h)handlers.set(tab.id,h=new Map());if(h.size>=128&&!h.has(selector+':'+event))domFail('handler limit');h.set(selector+':'+event,fn);return true;},false]
  ];
  return {functions,clear(){handlers.clear();},close(id){handlers.delete(id);},dispatch(tab,event){try{const fn=handlers.get(tab.id)?.get('#'+event.id+':'+event.type);if(fn)invoke(tab,fn,event);}catch(e){onError(e);}}};
}
// Render only validated tags and attributes through browser node APIs. A
// shadow root separates preview styles and selectors; no untrusted script runs.
export function paintDomPreview(root,tree,dispatch) {
  const validated=domTree(tree);
  function build(n,svg=false){
    if(typeof n==='string')return document.createTextNode(n);
    const inSvg=svg||n.tag==='svg';if(inSvg&&!domSvgTags.has(n.tag))domFail('non-SVG tag inside SVG');
    const el=inSvg?document.createElementNS('http://www.w3.org/2000/svg',n.tag):document.createElement(n.tag);
    for(const [k,v] of Object.entries(n.attrs))if(v!==false)el.setAttribute(k,v===true?'':String(v));
    if(n.tag==='button')el.setAttribute('type','button');
    if(n.attrs.id)for(const type of domEvents)el.addEventListener(type,e=>{e.stopPropagation();dispatch({id:n.attrs.id,type,value:typeof el.value==='string'?el.value.slice(0,10000):null,checked:typeof el.checked==='boolean'?el.checked:null});});
    for(const c of n.children)el.append(build(c,inSvg));
    return el;
  }
  const body=build(validated);root.replaceChildren(body);
}
