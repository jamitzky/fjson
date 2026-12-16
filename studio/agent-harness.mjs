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
