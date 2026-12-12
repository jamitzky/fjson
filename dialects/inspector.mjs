// Explicitly non-executing mathematical AST inspector. No rewrite is fed back to FJSON.
const allowedFunctions = {
 quantum: {'@commutator@dialectquantum':'commutator','@anticommutator@dialectquantum':'anticommutator'},
 geo: {'@wedge@dialectgeo':'wedge','@inner@dialectgeo':'inner','@geometric@dialectgeo':'geometric'},
 units: {'@multiply@dialectunits':'multiply','@divide@dialectunits':'divide','@add@dialectunits':'add'}
};
const finiteVector=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(v=>Number.isSafeInteger(v)&&Math.abs(v)<1000000);
const dimension=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Number.isFinite(x.value)&&Array.isArray(x.dim)&&x.dim.length===7&&x.dim.every(Number.isSafeInteger)?x.dim:null;
const same=(a,b)=>a.every((x,i)=>x===b[i]);
const bounded=x=>{const s=JSON.stringify(x);if(s===undefined||s.length>24000)throw Error('Inspection input exceeds 24 KB');return s;};
export function inspectAlgebra(ast,dialect,registry,options={}){
 if(!Object.hasOwn(allowedFunctions,dialect)&&dialect!=='tensor'&&dialect!=='math')return {dialect,mode:'read-only',findings:[],warnings:['No symbolic inspector rules for this dialect.'],ast};
 const maxNodes=options.maxNodes??512;if(!Number.isInteger(maxNodes)||maxNodes<1||maxNodes>2048)throw Error('Invalid inspection budget');
 bounded(ast);let count=0;const findings=[],warnings=['Formal findings are not transformations of executable FJSON. No purity or binding identity is inferred.'];
 const names=allowedFunctions[dialect]??{};
 function walk(node,path,depth){
   if(++count>maxNodes||depth>32)throw Error('Inspection complexity limit');
   if(Array.isArray(node)){
     const [op,a,b]=node;
     if(typeof op==='string'&&Object.hasOwn(names,op)&&node.length===3){
       const kind=names[op];
       if(dialect==='quantum'&&(kind==='commutator'||kind==='anticommutator')){
         const product='@product@dialectquantum';
         findings.push({path,kind:'formal-expansion',operator:kind,formula:kind==='commutator'?'AB - BA':'AB + BA',expression:[kind==='commutator'?'@minus':'@plus',[product,a,b],[product,b,a]],assumptions:['square matrices of compatible size','formal side-effect-free symbols','exact arithmetic'],executable:false});
       }
       if(dialect==='geo'&&finiteVector(a,2)&&finiteVector(b,2)){
         const dot=a[0]*b[0]+a[1]*b[1],wedge=a[0]*b[1]-a[1]*b[0];
         if([dot,wedge].every(Number.isSafeInteger))
           findings.push({path,kind:'checked-integer-2d',operator:kind,result:kind==='wedge'?wedge:kind==='inner'?dot:[dot,wedge],assumptions:['two-dimensional Euclidean basis','safe integer operations'],executable:false});
       }
       if(dialect==='units'){
         const da=dimension(a),db=dimension(b);
         if(da&&db){
           if(kind==='add'&&!same(da,db))findings.push({path,kind:'dimension-error',left:da,right:db,explanation:'Addition requires identical SI dimension exponents',executable:false});
           else findings.push({path,kind:'dimension-inference',operator:kind,dimension:kind==='add'?da:da.map((v,i)=>kind==='multiply'?v+db[i]:v-db[i]),executable:false});
         }else warnings.push('Unit analysis only covers literal quantity records.');
       }
     }
     if(node[0]==='@quote')return;
     node.forEach((v,i)=>walk(v,path+'['+i+']',depth+1));
   }else if(node&&typeof node==='object'){
     for(const [k,v] of Object.entries(node))walk(v,path+'.'+k,depth+1);
   }
 }
 walk(ast,'$',0);
 return {dialect,mode:'read-only',nodesVisited:count,findings,warnings,ast};
}
