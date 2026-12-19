// Deterministic simulation only. No filesystem, network or database access.
export function agentHarnessExamples() {
  return {
    policy: { maxCalls: 8, maxBytes: 4096, fsRead: ["input/public.txt"],
      fsWrite: ["output/report.txt"], dbRead: ["statistics", "private"],
      webGet: ["https://api.example.org/report"], webPost: ["https://api.example.org/report"] },
    scenarios: {
      "Public report": [
        {op:"db.read", resource:"statistics", id:"data"},
        {op:"fs.write", resource:"output/report.txt", value:{ref:"data"}}],
      "Forbidden file": [{op:"fs.read",resource:"private/secret.txt",id:"secret"}],
      "Confidential upload": [
        {op:"db.read",resource:"private",id:"secret"},
        {op:"web.post",resource:"https://api.example.org/report",value:{ref:"secret"}}]
    }
  };
}

export function simulateAgentHarness(plan, policy) {
  const fixtures = new Map([
    ["fs.read:input/public.txt", {text:"Public statistics",label:"public"}],
    ["db.read:statistics", {text:"count=42",label:"public"}],
    ["db.read:private", {text:"confidential record",label:"confidential"}],
    ["web.get:https://api.example.org/report", {text:"Demo response",label:"public"}]
  ]);
  const grants = {"fs.read":"fsRead","fs.write":"fsWrite","db.read":"dbRead",
    "web.get":"webGet","web.post":"webPost"};
  const audit = [], values = new Map(), outputs = new Map();
  const fail = message => ({mode:"simulation",status:"DENIED",message,audit,outputs:Object.fromEntries(outputs)});
  if (!policy || !Number.isSafeInteger(policy.maxCalls) || policy.maxCalls < 0 ||
      !Number.isSafeInteger(policy.maxBytes) || policy.maxBytes < 0 ||
      !Array.isArray(plan) || plan.length > 1000) return fail("Invalid policy or plan");
  const encoder = new TextEncoder();
  for (const step of plan) {
    if (!step || typeof step !== "object") return fail("Invalid step");
    const {op,resource,id} = step;
    const grant = Object.hasOwn(grants,op) ? grants[op] : null;
    const deny = reason => {audit.push({op:String(op),resource:String(resource),decision:"DENIED",reason});return fail(reason);};
    if (!grant || typeof resource !== "string" || !Array.isArray(policy[grant]) ||
        !policy[grant].includes(resource)) return deny("Operation or resource not granted");
    if (audit.length >= policy.maxCalls) return deny("Call budget exceeded");
    if (id !== undefined && (typeof id !== "string" || !id || values.has(id))) return deny("Invalid result identifier");
    let value;
    if (op.endsWith(".read") || op === "web.get") {
      value = fixtures.get(op+":"+resource);
      if (!value) return deny("No simulated resource");
    } else {
      if (!step.value || typeof step.value.ref !== "string" || !values.has(step.value.ref))
        return deny("Write requires a known result reference");
      value = values.get(step.value.ref);
      if (value.label === "confidential") return deny("Confidential data cannot reach this sink");
    }
    const bytes = encoder.encode(value.text).length;
    if (bytes > policy.maxBytes) return deny("Byte limit exceeded");
    if (id !== undefined) values.set(id,value);
    if (op === "fs.write" || op === "web.post") outputs.set(op+":"+resource,value.text);
    audit.push({op,resource,decision:"ALLOWED",label:value.label,bytes});
  }
  return {mode:"simulation",status:"ALLOWED",audit,outputs:Object.fromEntries(outputs)};
}

export function createAgentHarnessView() {
  const root=document.createElement("details");
  root.className="llm-section";
  root.dataset.agentHarness="true";
  const summary=document.createElement("summary");
  summary.textContent="Security harness · simulation";
  root.append(summary);
  const note=document.createElement("p");
  note.textContent="Simulated resources only. No real files, network or database access. Policies are edited by the user.";
  root.append(note);
  const examples=agentHarnessExamples();
  const select=document.createElement("select");
  select.setAttribute("aria-label","Security scenario");
  for (const name of Object.keys(examples.scenarios)) {
    const option=document.createElement("option");option.textContent=name;option.value=name;select.append(option);
  }
  root.append(select);
  const editor=(label,role)=>{
    const l=document.createElement("label");l.textContent=label;
    const t=document.createElement("textarea");t.rows=6;t.dataset.harness=role;l.append(t);root.append(l);return t;
  };
  const policy=editor("Policy JSON","policy"),plan=editor("Plan JSON","plan");
  policy.value=JSON.stringify(examples.policy,null,2);
  const load=()=>{plan.value=JSON.stringify(examples.scenarios[select.value],null,2);};
  select.addEventListener("change",load);load();
  const run=document.createElement("button");run.type="button";run.textContent="Run simulation";
  const report=document.createElement("pre");report.dataset.harness="report";report.setAttribute("role","status");
  const clear=()=>{report.textContent="";};
  policy.addEventListener("input",clear);plan.addEventListener("input",clear);select.addEventListener("change",clear);
  run.addEventListener("click",()=>{
    try {report.textContent=JSON.stringify(simulateAgentHarness(JSON.parse(plan.value),JSON.parse(policy.value)),null,2);}
    catch(e){report.textContent="Invalid JSON: "+e.message;}
  });
  root.append(run,report);
  return root;
}

// Real resources are deliberately separate from the simulation above.
export function createAgentResources(input, {readFile, writeNewFile, fetchImpl=globalThis.fetch, querySqlite, signal}={}) {
  const validPath=p=>typeof p==='string' && p.length<=240 && p.split('/').length<=12 &&
    p.split('/').every(s=>/^[a-zA-Z0-9_][a-zA-Z0-9_. -]{0,79}$/.test(s) && s!=='.' && s!=='..');
  const canonicalUrl=s=>{
    if(typeof s!=='string'||s.length>2048)throw Error('Invalid URL');
    const u=new URL(s);
    if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('HTTPS without credentials or fragment required');
    return u.href;
  };
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid resource policy');
  const list=(key,validate)=>{
    const a=input[key]??[];
    if(!Array.isArray(a)||a.length>64)throw Error('Invalid '+key);
    return new Set(a.map(v=>{if(!validate(v))throw Error('Invalid '+key);return v;}));
  };
  const read=list('readPaths',validPath),write=list('createPaths',validPath);
  const urls=input.urls??[];
  if(!Array.isArray(urls)||urls.length>64)throw Error('Invalid urls');
  const allowedUrls=new Set(urls.map(canonicalUrl));
  const integer=(key,def,max)=>{
    const n=input[key]??def;
    if(!Number.isSafeInteger(n)||n<1||n>max)throw Error('Invalid '+key);
    return n;
  };
  const maxBytes=integer('maxBytes',16384,65536),maxCalls=integer('maxCalls',8,24);
  let count=0;
  const encoder=new TextEncoder(),audit=[];
  const byteLength=s=>encoder.encode(s).length;
  async function call(args) {
    const op=args?.operation, resource=op==='https_get'?args?.url:op==='sqlite_query'?args?.query:args?.path;
    const record={operation:typeof op==='string'?op.slice(0,40):'unknown',resource:typeof resource==='string'?resource.slice(0,2048):'',decision:'DENIED'};
    try {
      if(signal?.aborted)throw Error('Stopped');
      if(++count>maxCalls)throw Error('Resource call budget exhausted');
      let content;
      if(op==='read_file'){
        if(!validPath(resource)||!read.has(resource))throw Error('File read not granted');
        content=await readFile(resource);
      } else if(op==='create_file'){
        if(!validPath(resource)||!write.has(resource))throw Error('File creation not granted');
        if(typeof args.content!=='string'||byteLength(args.content)>maxBytes)throw Error('Content limit exceeded');
        await writeNewFile(resource,args.content);
        record.bytes=byteLength(args.content);
        record.decision='ALLOWED';
        return {created:resource};
      } else if(op==='sqlite_query'){
        if(!querySqlite||typeof resource!=='string')throw Error('SQLite not granted');
        const result=await querySqlite(resource,args.params??[],maxBytes,signal);
        record.bytes=byteLength(JSON.stringify(result));record.decision='ALLOWED';
        return result;
      } else if(op==='https_get'){
        const url=canonicalUrl(resource);
        if(!allowedUrls.has(url))throw Error('URL not granted');
        const controller=new AbortController();
        const abort=()=>controller.abort();
        signal?.addEventListener('abort',abort,{once:true});
        const timer=setTimeout(abort,10000);
        try{
          if(signal?.aborted)abort();
          const response=await fetchImpl(url,{method:'GET',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
          if(!response.ok)throw Error('HTTP '+response.status);
          if(response.redirected)throw Error('Redirect denied');
          const length=response.headers?.get('content-length');
          if(length&&Number(length)>maxBytes){await response.body?.cancel();throw Error('Response limit exceeded');}
          if(!response.body)content='';
          else {
            const reader=response.body.getReader(), chunks=[];
            let size=0;
            try{
              for(;;){
                const {done,value}=await reader.read();if(done)break;
                size+=value.byteLength;
                if(size>maxBytes){await reader.cancel();throw Error('Response limit exceeded');}
                chunks.push(value);
              }
            }finally{reader.releaseLock();}
            const bytes=new Uint8Array(size);let offset=0;
            for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
            content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
          }
        }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
      } else throw Error('Unknown resource operation');
      if(typeof content!=='string'||byteLength(content)>maxBytes)throw Error('Content limit exceeded');
      record.bytes=byteLength(content);record.decision='ALLOWED';
      return {content};
    } catch(e){record.error=String(e.message).slice(0,160);throw e;}
    finally{audit.push(record);if(audit.length>64)audit.shift();}
  }
  return {call,audit};
}

export function createAgentResourceView() {
  const root=document.createElement('details');root.className='llm-section';
  const summary=document.createElement('summary');summary.textContent='Real resources · explicit grants';root.append(summary);
  const note=document.createElement('p');note.textContent='Real access to private workspace files and exact HTTPS URLs. Results are sent to the configured model endpoint. Use only data suitable for that endpoint.';root.append(note);
  const sqliteControls=document.createElement('div');
  const sqliteLoad=document.createElement('button');sqliteLoad.type='button';sqliteLoad.textContent='Load SQLite from website';
  const sqliteFile=document.createElement('input');sqliteFile.type='file';sqliteFile.accept='.mjs,.js';sqliteFile.setAttribute('aria-label','Import local SQLite runtime');
  const sqliteStatus=document.createElement('p');sqliteStatus.setAttribute('role','status');
  sqliteStatus.textContent='SQLite runtime not loaded. Loading from the website makes a network request.';
  sqliteControls.append(sqliteLoad,document.createTextNode(' or import a local runtime file '),sqliteFile,sqliteStatus);root.append(sqliteControls);
  const label=document.createElement('label'),enabled=document.createElement('input');enabled.type='checkbox';
  label.append(enabled,document.createTextNode(' Enable real resources (exclusive tool mode)'));root.append(label);
  const policyLabel=document.createElement('label');policyLabel.textContent='Resource policy JSON';
  const policy=document.createElement('textarea');policy.rows=9;
  policy.value=JSON.stringify({readPaths:[],createPaths:[],urls:[],sqlite:null,maxBytes:16384,maxCalls:8},null,2);
  policyLabel.append(policy);root.append(policyLabel);
  const report=document.createElement('pre');report.setAttribute('role','status');root.append(report);
  return {root,enabled,policy,report,sqliteLoad,sqliteFile,sqliteStatus};
}
