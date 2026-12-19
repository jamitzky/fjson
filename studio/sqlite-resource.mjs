// SQLite runs in a disposable worker. Only user-defined query names reach it.
export function validateSqlitePolicy(policy) {
  if(!policy||typeof policy!=='object'||Array.isArray(policy)||
     (policy.setupSql!==undefined&&(typeof policy.setupSql!=='string'||policy.setupSql.length>32768))||
     !policy.queries||typeof policy.queries!=='object'||Array.isArray(policy.queries))throw Error('Invalid SQLite policy');
  const databasePath=policy.databasePath??null;
  if(databasePath!==null&&(typeof databasePath!=='string'||databasePath.length>240||
    databasePath.split('/').length>12||!databasePath.split('/').every(p=>/^[a-zA-Z0-9_][a-zA-Z0-9_. -]{0,79}$/.test(p)&&p!=='.'&&p!=='..')))throw Error('Invalid SQLite database path');
  if(databasePath&&policy.setupSql)throw Error('Choose a database file or setup SQL');
  const entries=Object.entries(policy.queries);
  if(!entries.length||entries.length>32)throw Error('Invalid SQLite queries');
  for(const [name,sql] of entries){
    if(!/^[a-zA-Z][a-zA-Z0-9_]{0,47}$/.test(name)||typeof sql!=='string'||sql.length>4096||!/^\s*(SELECT|WITH)\b/i.test(sql))throw Error('Invalid SQLite query');
  }
  const maxRows=policy.maxRows??100;
  if(!Number.isSafeInteger(maxRows)||maxRows<1||maxRows>1000)throw Error('Invalid SQLite row limit');
  return {databasePath,setupSql:policy.setupSql??'',queries:Object.fromEntries(entries),maxRows};
}

export function runSqliteQuery(SQL,policy,name,params,maxBytes,databaseBytes=null) {
  const config=validateSqlitePolicy(policy);
  if(typeof name!=='string'||!Object.hasOwn(config.queries,name))throw Error('SQLite query not granted');
  if(!Array.isArray(params)||params.length>32||params.some(v=>v!==null&&typeof v!=='boolean'&&
    !(typeof v==='number'&&Number.isFinite(v))&&!(typeof v==='string'&&v.length<=2048)))throw Error('Invalid SQLite parameters');
  const db=databaseBytes?new SQL.Database(databaseBytes):new SQL.Database();
  let stmt;
  try{
    if(config.setupSql)db.exec(config.setupSql);
    db.run('PRAGMA query_only=ON');
    const sql=config.queries[name];
    stmt=db.prepare(sql);
    if(sql.slice(stmt.getSQL().length).trim())throw Error('Only one SQLite statement is allowed');
    stmt.bind(params.map(v=>typeof v==='boolean'?Number(v):v));
    const columns=stmt.getColumnNames(),rows=[];
    const encoder=new TextEncoder();
    let size=encoder.encode(JSON.stringify({columns,rows})).length;
    while(stmt.step()){
      if(rows.length>=config.maxRows)throw Error('SQLite row limit exceeded');
      const row=stmt.get();
      if(row.some(v=>v instanceof Uint8Array||typeof v==='number'&&!Number.isFinite(v)))throw Error('Unsupported SQLite value');
      size+=encoder.encode(JSON.stringify(row)).length+1;
      if(size>maxBytes)throw Error('SQLite response limit exceeded');
      rows.push(row);
    }
    const result={columns,rows};
    if(encoder.encode(JSON.stringify(result)).length>maxBytes)throw Error('SQLite response limit exceeded');
    return result;
  }finally{stmt?.free();db.close();}
}

export function sqliteWorkerMain(initSqlJs,sqliteWasmBase64) {
  self.onmessage=async({data})=>{
    try{
      const wasmBinary=Uint8Array.from(atob(sqliteWasmBase64),c=>c.charCodeAt(0));
      const SQL=await initSqlJs({wasmBinary});
      const result=runSqliteQuery(SQL,data.policy,data.name,data.params,data.maxBytes,data.databaseBytes);
      self.postMessage({result});
    }catch(error){self.postMessage({error:String(error.message).slice(0,200)});}
  };
}

// The optional runtime is never fetched by the adapter. The UI must explicitly
// load a verified copy before a query can be created.
export const SQLITE_RUNTIME_SHA256 = '7905e0f8e769a8df3f05a24b4e9d8edc261dc1933913f435d0aba9cac3329d52';
let sqliteRuntimeWorkerSource = null;

export function sqliteRuntimeReady() {
  return sqliteRuntimeWorkerSource !== null;
}

export async function loadSqliteRuntime(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > 2097152 || !bytes.byteLength)
    throw Error('Invalid SQLite runtime size');
  if (!globalThis.crypto?.subtle) throw Error('SQLite integrity verification requires a secure context');
  // Copy before the asynchronous digest so callers cannot change the bytes
  // between verification and use.
  const copy = Uint8Array.from(bytes);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', copy));
  const hex = Array.from(digest, b=>b.toString(16).padStart(2,'0')).join('');
  if (hex !== SQLITE_RUNTIME_SHA256) throw Error('SQLite runtime integrity check failed');
  const vendor = new TextDecoder('utf-8', {fatal:true}).decode(copy);
  const exportLine = /^export \{ initSqlJs, sqliteWasmBase64 \};\s*$/m;
  if (!exportLine.test(vendor)) throw Error('Invalid SQLite runtime module');
  sqliteRuntimeWorkerSource = vendor.replace(exportLine, '') + '\n' +
    validateSqlitePolicy.toString() + '\n' + runSqliteQuery.toString() + '\n' +
    sqliteWorkerMain.toString() + '\nsqliteWorkerMain(initSqlJs,sqliteWasmBase64);';
}

export function createSqliteQuery(policy,{readDatabase}={}) {
  const config=validateSqlitePolicy(policy);
  if(!sqliteRuntimeWorkerSource)throw Error('Load the optional SQLite runtime first');
  const workerSource=sqliteRuntimeWorkerSource;
  return async function query(name,params,maxBytes,signal){
    if(typeof name!=='string'||!Object.hasOwn(config.queries,name))return Promise.reject(Error('SQLite query not granted'));
    if(!Array.isArray(params)||params.length>32||JSON.stringify(params).length>8192)return Promise.reject(Error('Invalid SQLite parameters'));
    if(signal?.aborted)throw Error('Stopped');
    const databaseBytes=config.databasePath?await readDatabase(config.databasePath,4194304):null;
    return new Promise((resolve,reject)=>{
      if(signal?.aborted){reject(Error('Stopped'));return;}
      let worker,url;
      const finish=(error,result)=>{
        clearTimeout(timer);signal?.removeEventListener('abort',abort);
        worker?.terminate();if(url)URL.revokeObjectURL(url);
        if(error)reject(error);else resolve(result);
      };
      const abort=()=>finish(Error('Stopped'));
      const timer=setTimeout(()=>finish(Error('SQLite query timed out')),5000);
      try{
        url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
        worker=new Worker(url);
        worker.onmessage=({data})=>data?.error?finish(Error(data.error)):finish(null,data.result);
        worker.onerror=()=>finish(Error('SQLite worker failed'));
        signal?.addEventListener('abort',abort,{once:true});
        worker.postMessage({policy:config,name,params,maxBytes,databaseBytes});
      }catch(error){finish(error);}
    });
  };
}
