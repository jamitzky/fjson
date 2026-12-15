// SPDX-License-Identifier: GPL-3.0-only
// PDE UI and safe parameter bounds. Numerical engines stay in trusted host.
export function createJPdeControls(pane,kind,def,{createElement,sourceText}){
 const def=pdeDefinitions[kind],root=createElement('article');root.className='help-body j-pde-lab';root.dataset.pde=kind;
 const h=createElement('h3');h.textContent=def.title;const intro=createElement('p');intro.textContent=def.description+' · gleiche periodische Anfangsdaten für Interpreter, WASM und WebGPU.';
 const controls=createElement('div');controls.className='docs-controls';
 const field=(label,value,min,max,step,key)=>{const l=createElement('label');l.textContent=label;const x=createElement('input');x.type='number';x.value=String(value);x.min=String(min);x.max=String(max);x.step=String(step);x.dataset.pde=key;l.append(x);controls.append(l);return x;};
 const n=field('Grid points',128,16,1024,16,'n'),steps=field('Time steps',24,1,1000,1,'steps'),dt=field('Δt',def.defaults.dt,.000001,.01,.000001,'dt');
 const nu=kind!=='kdv'?field('Viscosity ν',def.defaults.nu,0,1,.001,'nu'):null;
 const speed=kind==='kdv'?field('Wave speed c',def.defaults.speed,-4,4,.01,'speed'):null;
 const nonlinear=kind!=='diffusion'?field('Nonlinear α',def.defaults.nonlinear,0,4,.01,'alpha'):null;
 const beta=kind==='kdv'?field('Dispersion β',def.defaults.beta,-1,1,.001,'beta'):null;
 const backend=createElement('select');backend.dataset.pde='backend';backend.setAttribute('aria-label','PDE backend');for(const [v,t] of [['interpreter','FJSON/J interpreter'],['wasm','WASM FP64'],['gpu','WebGPU FP32']]){const o=createElement('option');o.value=v;o.textContent=t;backend.append(o);}const bl=createElement('label');bl.textContent='Backend';bl.append(backend);controls.append(bl);
 const actions=createElement('div');actions.className='docs-controls';const run=createElement('button');run.type='button';run.textContent='Run selected backend';run.dataset.pde='run';const compare=createElement('button');compare.type='button';compare.textContent='Compare all backends';compare.dataset.pde='compare';actions.append(run,compare);
 const status=createElement('p');status.dataset.pde='status';status.setAttribute('role','status');const plot=createElement('div');plot.dataset.pde='plot';const report=createElement('pre');report.dataset.pde='report';const source=createElement('details');source.dataset.pde='source';const summary=createElement('summary');summary.textContent='J basics source · FJ@nice';const code=createElement('pre');code.textContent=sourceText;source.append(summary,code);
 root.append(h,intro,controls,actions,status,plot,report,source);pane.append(root);
 const params=()=>{const p={n:Number(n.value),steps:Number(steps.value),dt:Number(dt.value),nu:nu?Number(nu.value):0,speed:speed?Number(speed.value):0,nonlinear:nonlinear?Number(nonlinear.value):0,beta:beta?Number(beta.value):0};if(!Number.isSafeInteger(p.n)||p.n<16||p.n>1024||!Number.isSafeInteger(p.steps)||p.steps<1||p.steps>1000||![p.dt,p.nu,p.speed,p.nonlinear,p.beta].every(Number.isFinite)||p.dt<=0||p.nu<0)throw Error('Invalid grid or PDE parameters');const dx=2*Math.PI/p.n,maxU=Math.max(...def.initial(p.n).map(Math.abs));if(kind==='diffusion'&&p.dt*p.nu/(dx*dx)>.5)throw Error('Explicit diffusion stability requires Δt·ν/Δx² ≤ 0.5');if(kind==='burgers'&&p.dt*(p.nonlinear*maxU/dx+2*p.nu/(dx*dx))>.8)throw Error('Burgers CFL limit exceeded; reduce Δt or the coefficients');if(kind==='kdv'&&p.dt*(Math.abs(p.speed)/dx+Math.abs(p.nonlinear)*maxU/dx+Math.abs(p.beta)/(dx*dx*dx))>.25)throw Error('KdV step limit exceeded; reduce Δt or the coefficients');return p;};
 return {def,root,n,steps,dt,nu,speed,nonlinear,beta,backend,run,compare,status,plot,report,params};
}
