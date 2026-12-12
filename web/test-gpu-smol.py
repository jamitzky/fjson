"""Offline comparison of trained Q8 SmolLM2 with real WGSL (software adapter on CI)."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=[
        '--enable-unsafe-webgpu', '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader', '--use-vulkan=swiftshader',
        '--disable-vulkan-surface',
    ])
    page = browser.new_page(offline=True)
    page.on('console', lambda message: print(message.text, flush=True))
    page.goto((ROOT/'web/fjson-studio.html').as_uri())
    page.evaluate("""() => {const f=document.createElement('input');f.id='gpu-fixture';f.type='file';f.multiple=true;document.body.append(f);}""")
    page.locator('#gpu-fixture').set_input_files([str(ROOT/'checkpoint'/f) for f in ['config.json','tokenizer.json','model.safetensors']])
    result = page.evaluate("""async () => {
      const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
      if(!adapter)throw Error('Real checkpoint test requires a WebGPU adapter');
      const device=await adapter.requestDevice();
      const gpu=createGpuTensorArena(device,{maxBytes:256*1024*1024,maxHandles:1024});
      let budget=1500000000;
      const cpu=createTensorArena({maxBytes:256*1024*1024,maxHandles:1024,charge:n=>{if(n>budget)throw RangeError('CPU test budget');budget-=n;}});
      try{
        const files=new Map(Array.from(document.querySelector('#gpu-fixture').files,f=>[f.name,f]));
        const cfg=parseJson(await files.get('config.json').text()),tokenizer=createByteBPE(parseJson(await files.get('tokenizer.json').text()));
        const source=await openSafeTensorBlob(files.get('model.safetensors'),parseJson),manifest=smol135Plan(cfg,source.info(),8);
        const loadStart=performance.now(),staged=await stageSafeTensorWeights(source,manifest,cpu,{onProgress:(i,n)=>{if(i%50===0||i===n)console.log('CPU prepared '+i+'/'+n);}});
        const weights=manifest.map(e=>staged.get(e.name)),cpuLoadMs=performance.now()-loadStart,gpuWeights=[],uploadStart=performance.now();
        for(let i=0;i<weights.length;i++){
          budget=1500000000;gpuWeights.push(gpu.upload(cpu.gpuSnapshot(weights[i])));
          if(i%8===7||i===weights.length-1)await gpu.flush();
        }
        const gpuUploadMs=performance.now()-uploadStart,weightBytes=gpu.stats().usedBytes;
        const vm=new Interpreter({maxSteps:1000000,maxDepth:500});
        const bindings={
          embedding:[2,cpu.embedding],rmsnorm:[2,cpu.rmsNorm],mul:[2,(a,b)=>cpu.binary(a,b,'mul')],add:[2,(a,b)=>cpu.binary(a,b,'add')],
          mixedmatmul:[2,cpu.compiledMixedMatmul],splitheads:[2,cpu.splitHeads],mergeheads:[1,cpu.mergeHeads],rope:[3,cpu.rope],swiglu:[2,cpu.swiGLU],
          kvcreate32:[2,(s,d)=>cpu.kvCreate(s,d,'F32')],kvappend:[3,cpu.kvAppend],kvattention:[2,cpu.kvAttention],kvposition:[1,cpu.cachePosition],kvclear:[1,cpu.kvClear],kvfree:[1,cpu.kvFree],
          tiedlogits:[2,cpu.tiedLogits],lastargmax:[1,cpu.lastArgmax],free:[1,cpu.release],json:[1,cpu.json]
        };
        for(const [name,[arity,fn]] of Object.entries(bindings))vm.registerStudioNative('@'+name+'@wasm',arity,fn);
        vm.registerStudioNative('@fixture@wasm',0,()=>weights);
        budget=1500000000;vm.eval(translateNice(llmDecoderSource));
        vm.eval(translateNice('decoder := makeDecoder(fixture@wasm(),'+JSON.stringify(cfg)+',8)'));
        const dec=makeGpuDecoder(gpu,gpuWeights,cfg,8);
        const prompt='Once upon a time',ids=tokenizer.encode(prompt),steps=[],argmax=a=>a.reduce((best,x,i)=>x>a[best]?i:best,0);
        const input=ids.slice();let nextId=null;
        for(let i=0;i<ids.length+1;i++){
          const id=i<ids.length?ids[i]:nextId;budget=1500000000;
          let start=performance.now();
          const c=vm.eval(translateNice('let({h:=apply(decoder["step"],['+id+']),v:=json@wasm(h),f:=free@wasm(h)},v)'))[0],cpuMs=performance.now()-start;
          start=performance.now();const g=await dec.step(id),gpuMs=performance.now()-start;
          if(c.length!==cfg.vocab_size||g.length!==c.length||!g.every(Number.isFinite))throw Error('Invalid logits');
          let maxAbsError=0,sq=0,dot=0,nc=0,ng=0;
          for(let j=0;j<c.length;j++){let d=c[j]-g[j];maxAbsError=Math.max(maxAbsError,Math.abs(d));sq+=d*d;dot+=c[j]*g[j];nc+=c[j]*c[j];ng+=g[j]*g[j];}
          const row={inputId:id,cpuMs,gpuMs,maxAbsError,rmse:Math.sqrt(sq/c.length),cosine:dot/Math.sqrt(nc*ng),cpuTop:argmax(c),gpuTop:argmax(g)};
          console.log('Real model step '+JSON.stringify(row));steps.push(row);nextId=row.cpuTop;
        }
        dec.close();await gpu.flush();vm.eval(translateNice('apply(decoder["close"],[null])'));
        return {adapter:{vendor:adapter.info?.vendor,architecture:adapter.info?.architecture,fallback:adapter.info?.isFallbackAdapter??null},quantization:'Q8',prompt,promptIds:ids,cpuLoadMs,gpuUploadMs,weightBytes,steps};
      }finally{cpu.reset();gpu.close();}
    }""")
    (ROOT/'gpu-comparison.json').write_text(json.dumps(result, indent=2))
    print(json.dumps(result), flush=True)
    # Provisional numerical gate; do not treat fallback timings as hardware speed.
    assert all(s['cosine'] > 0.9999 and s['maxAbsError'] < 0.1 for s in result['steps']), result
    assert all(s['cpuTop'] == s['gpuTop'] for s in result['steps'][-2:]), result
    # Exercise the actual Studio console, not only the isolated decoder.
    page.reload()
    page.locator('#apps-menu-button').click()
    page.locator('#app-smollm').click()
    llm = page.locator('.editor-pane.active[data-type="LLM"]')
    def item(name):
        return llm.locator('[data-llm="'+name+'"]')
    from playwright.sync_api import expect
    item('backend').select_option('gpu')
    item('gpu-kernel').select_option('parallel-8')
    item('files').set_input_files([str(ROOT/'checkpoint'/f) for f in ['config.json','tokenizer.json','model.safetensors']])
    item('load').click()
    expect(item('generate')).to_be_enabled(timeout=180000)
    expect(item('status')).to_contain_text('Ready · WebGPU')
    expect(item('layers-enabled')).to_be_disabled()
    item('parameters').locator('summary').click()
    item('count').fill('2')
    item('parameters').locator('summary').click()
    item('generate').click()
    expect(item('history').locator('.llm-assistant')).to_have_count(1,timeout=180000)
    expect(item('generate')).to_be_enabled(timeout=180000)
    expect(item('metrics')).to_contain_text('WebGPU')
    expect(item('inspect-step')).to_be_enabled()
    # Benchmark is isolated from chat and inspector; exported values are measured.
    before_history = item('history').inner_text()
    before_prompt = item('prompt').input_value()
    item('benchmark').locator('summary').click()
    item('bench-prompt').fill('Once upon a time')
    item('bench-count').fill('3')
    item('bench-repeats').fill('2')
    item('bench-run').click()
    expect(item('bench-status')).to_contain_text('Benchmark complete', timeout=180000)
    expect(item('bench-results').locator('tr')).to_have_count(2)
    assert item('history').inner_text() == before_history
    assert item('prompt').input_value() == before_prompt
    with page.expect_download() as downloaded:
        item('bench-export').click()
    report = json.loads(Path(downloaded.value.path()).read_text())
    assert report['schema'] == 'fjson-llm-benchmark-1'
    row = report['reports'][0]
    assert row['backend'] == 'gpu'
    assert row['gpuKernel'] == 'parallel-8'
    assert row['repeats'] == 2 and row['newTokens'] == 3
    assert len(row['runs']) == 2 and row['arenaBytes'] > 0
    assert row['prepareMs'] > 0 and row['loadMs'] >= row['prepareMs']
    for run in row['runs']:
        assert run['ttftMs'] >= run['prefillMs'] > 0
        assert run['decodeTokensPerSecond'] > 0
        assert len(run['outputIds']) == 3
    assert row['runs'][0]['outputIds'] == row['runs'][1]['outputIds']
    print('Real GPU benchmark: '+json.dumps(row), flush=True)
    item('config').locator('summary').click()
    item('unload').click()
    expect(item('load')).to_be_enabled()
    expect(item('bench-results').locator('tr')).to_have_count(2)
    expect(item('bench-export')).to_be_enabled()
    print('Real GPU console: load, generate, inspect and unload passed', flush=True)
    browser.close()
