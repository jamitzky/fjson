import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { studioReference } from './studio-reference.mjs';
const root=dirname(fileURLToPath(import.meta.url));
const index=JSON.parse(readFileSync(resolve(root,'contents.json'),'utf8'));
const dest=resolve(process.argv[2]||'dist/handbook');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ids=new Map(index.parts.flatMap(p=>p.chapters.filter(c=>c.path).map(c=>[c.path,'chapter-'+c.number])));
for(const a of index.appendices)if(a.path)ids.set(a.path,'appendix-'+a.letter);
function link(target,source){
  if(/^https:\/\//.test(target))return target;
  if(target.startsWith('#'))return target;
  if(/^[a-z][a-z0-9+.-]*:/i.test(target)||target.startsWith('//'))return '#';
  const p=posix.normalize(posix.join(posix.dirname(source),target));
  if(ids.has(p))return '#'+ids.get(p);
  if(p==='README.md')return '#contents';
  if(p==='appendices/README.md')return '#appendices';
  if(index.parts.some(x=>x.path===p))return '#part-'+index.parts.find(x=>x.path===p).part;
  return new URL('handbook/'+p,'https://github.com/jamitzky/fjson/blob/main/').href;
}
function inline(s,source){
  // Tokenize supported inline markup; escape every input fragment before emitting HTML.
  const re=/`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let out='',last=0;
  for(const m of s.matchAll(re)){
    out+=esc(s.slice(last,m.index));
    if(m[1])out+='<code>'+esc(m[1])+'</code>';
    else if(m[2]){const href=link(m[3],source);out+='<a href="'+esc(href)+'"'+(href.startsWith('https:')?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(m[2])+'</a>';}
    else if(m[4])out+='<strong>'+esc(m[4])+'</strong>';
    else out+='<em>'+esc(m[5])+'</em>';
    last=m.index+m[0].length;
  }
  return out+esc(s.slice(last));
}
function render(md,source){
  const out=[];let code=null,list=false;
  const close=()=>{if(list){out.push('</ul>');list=false;}};
  for(const line of md.split(/\r?\n/)){
    if(line.startsWith('```')){
      if(code!==null){out.push('<pre><code>'+esc(code.join('\n'))+'</code></pre>');code=null;}
      else {close();code=[];}
      continue;
    }
    if(code!==null){code.push(line);continue;}
    if(line.startsWith('# '))continue;
    if(line.startsWith('- ')){if(!list){out.push('<ul>');list=true;}out.push('<li>'+inline(line.slice(2),source)+'</li>');continue;}
    close();
    if(!line.trim())continue;
    const h=line.match(/^(#{2,6}) (.*)$/);
    if(h){const n=Math.min(6,h[1].length+1);out.push('<h'+n+'>'+inline(h[2],source)+'</h'+n+'>');}
    else if(line.startsWith('> '))out.push('<blockquote>'+inline(line.slice(2),source)+'</blockquote>');
    else out.push('<p>'+inline(line,source)+'</p>');
  }
  close();if(code!==null)throw Error('Unclosed code fence: '+source);
  return out.join('\n');
}
const toc=index.parts.map(p=>'<li><a href="#part-'+p.part+'">'+esc(p.title)+'</a><ol start="'+p.chapters[0].number+'">'+p.chapters.map(c=>'<li><a href="#chapter-'+c.number+'">'+esc(c.title)+'</a></li>').join('')+'</ol></li>').join('');
const chapters=index.parts.map(p=>'<section><h2 id="part-'+p.part+'">Teil '+p.part+' – '+esc(p.title)+'</h2><p><a href="https://jamitzky.github.io/fjson/web/?handbook-app='+p.part+'" target="_blank" rel="noopener noreferrer">Interaktive App zu Teil '+p.part+' im Studio öffnen</a></p>'+p.chapters.map(c=>{
  if(!c.path)throw Error('Missing chapter path '+c.number);
  const md=readFileSync(resolve(root,c.path),'utf8');
  return '<article id="chapter-'+c.number+'"><h2>'+c.number+'. '+esc(c.title)+'</h2>'+render(md,c.path)+'<p><a href="#contents">Zum Inhaltsverzeichnis</a></p></article>';
}).join('')+'</section>').join('');
const registry=JSON.parse(readFileSync(resolve(root,'../fjson/function_registry.json'),'utf8'));
const registryHtml=()=>Object.entries(registry).map(([name,entry])=>'<section class="reference-entry" id="fn-'+esc(name.slice(1))+'"><h3>'+esc(name)+'</h3><p>'+esc(entry.desc??'')+'</p><dl>'+Object.entries(entry).filter(([k])=>!['name','desc'].includes(k)).map(([k,v])=>'<dt>'+esc(k)+'</dt><dd><code>'+esc(JSON.stringify(v))+'</code></dd>').join('')+'</dl></section>').join('');
const studioRows=studioReference(readFileSync(resolve(root,'../web/app.mjs'),'utf8'));
const studioHtml=group=>studioRows.filter(r=>r.group===group).map(r=>'<section class="reference-entry" id="studio-'+esc(r.name)+'"><h3>'+esc(r.name)+'</h3><p>'+esc(r.desc)+'</p><p>Arity: '+r.arity+' · Studio host binding</p></section>').join('');
const appendixToc='<ul>'+index.appendices.map(a=>'<li><a href="#appendix-'+a.letter+'">'+esc(a.letter+'. '+a.title)+'</a></li>').join('')+'</ul>';
const appendixHtml='<section><h2 id="appendices">Anhänge</h2>'+index.appendices.map(a=>{
  const md=readFileSync(resolve(root,a.path),'utf8');
  let extra='';
  for(const src of a.includes??[]){
    const content=readFileSync(resolve(root,src.path),'utf8');
    extra+='<h3>'+esc(src.path.split('/').pop())+'</h3>';
    extra+=src.format==='code'?'<pre><code>'+esc(content)+'</code></pre>':render(content,src.path);
  }
  if(a.generated==='registry')extra+=registryHtml();
  if(['tensor-reference','llm-reference','gpu-reference'].includes(a.generated))extra+=studioHtml(a.generated);
  if(a.generated==='chapter-index')extra+='<ul>'+index.parts.flatMap(p=>p.chapters).sort((a,b)=>a.title.localeCompare(b.title,'de')).map(c=>'<li><a href="#chapter-'+c.number+'">'+esc(c.title)+' ('+c.number+')</a></li>').join('')+'</ul>';
  return '<article id="appendix-'+a.letter+'"><h2>'+esc(a.letter+'. '+a.title)+'</h2>'+render(md,a.path)+extra+'<p><a href="#contents">Zum Inhaltsverzeichnis</a></p></article>';
}).join('')+'</section>';
mkdirSync(dest,{recursive:true});
writeFileSync(resolve(dest,'index.html'),'<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FJ@ Handbook</title><style>body{font:16px/1.65 system-ui,sans-serif;max-width:76ch;margin:auto;padding:1.5rem;color:#203040;background:#fafafa}a{color:#145c85}h1,h2,h3{line-height:1.25}article{border-top:1px solid #ccd5dc;margin:3rem 0}pre{overflow:auto;background:#e8eef2;padding:1rem;border-radius:6px}code{overflow-wrap:anywhere}blockquote{border-left:3px solid #527b91;margin:1rem 0;padding-left:1rem}li{margin:.25rem 0}dt{font-weight:bold}dd{margin:0 0 .4rem 1rem}.reference-entry{border-bottom:1px solid #ccd5dc;padding:.5rem 0}@media(prefers-color-scheme:dark){body{color:#dce7ed;background:#18232c}a{color:#91d4f4}pre{background:#263846}}</style></head><body><header><p>Core '+esc(index.coreVersion)+' · Erste Ausgabe · Entwurf</p><h1>'+esc(index.title)+'</h1><p>'+esc(index.subtitle)+'</p><p>'+index.parts.flatMap(p=>p.chapters).length+' vertiefte Kapitel und Referenzanhänge. Beispiele werden in CI geprüft. Verwende die Browsersuche für Volltext.</p></header><nav id="contents" aria-label="Inhaltsverzeichnis"><h2>Inhaltsverzeichnis</h2><ol>'+toc+'</ol><h3>Anhänge</h3>'+appendixToc+'</nav>'+chapters+appendixHtml+'<footer><p><a href="https://github.com/jamitzky/fjson/tree/main/handbook" target="_blank" rel="noopener noreferrer">Markdown-Quellen auf GitHub</a></p></footer></body></html>','utf8');
console.log('Handbook built: '+index.parts.flatMap(p=>p.chapters).length+' chapters');
