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

export function createSqliteQuery(policy,{readDatabase}={}) {
  const config=validateSqlitePolicy(policy);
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
        if(typeof sqliteWorkerSource==='string'){
          url=URL.createObjectURL(new Blob([sqliteWorkerSource],{type:'text/javascript'}));
          worker=new Worker(url);
        }else worker=new Worker(new URL('../studio/sqlite-resource-worker.mjs',document.baseURI),{type:'module'});
        worker.onmessage=({data})=>data?.error?finish(Error(data.error)):finish(null,data.result);
        worker.onerror=()=>finish(Error('SQLite worker failed'));
        signal?.addEventListener('abort',abort,{once:true});
        worker.postMessage({policy:config,name,params,maxBytes,databaseBytes});
      }catch(error){finish(error);}
    });
  };
}
