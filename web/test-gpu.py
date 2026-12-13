"""Exercise actual WGSL in Chromium; distinguish software adapters and absence."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=[
        '--enable-unsafe-webgpu', '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader', '--use-vulkan=swiftshader',
        '--disable-vulkan-surface',
    ])
    page = browser.new_page()
    page.goto((ROOT / 'dist/web/fjson-studio.html').as_uri())
    adapter = page.evaluate("""async () => {
        if (!navigator.gpu) return null;
        const a = await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
        if (!a) return null;
        return {vendor:a.info?.vendor, architecture:a.info?.architecture,
                fallback:a.info?.isFallbackAdapter ?? null};
    }""")
    if adapter is None:
        print('SKIPPED: Chromium has no WebGPU adapter; mock tests are not GPU arithmetic verification.')
    else:
        print('WebGPU CI adapter: '+json.dumps(adapter))
        page.locator('#misc-menu-button').click()
        page.locator('#compute-menu-button').click()
        page.locator('#compute-menu-content summary',has_text='WebGPU').click()
        page.locator('#gpu-transformer-check').click()
        result = page.locator('#output .output-entry').filter(has_text='WebGPU transformer self-test').last.locator('.output-value')
        expect(result).to_be_visible(timeout=60000)
        raw = result.inner_text()
        print('GPU diagnostic output: '+raw)
        report = json.loads(raw)
        assert report['passed'] and report['caseCount'] == 29, report
        print('Actual WGSL numerical verification: '+json.dumps(report))
        page.locator('#misc-menu-button').click()
        page.locator('#compute-menu-button').click()
        webgpu_section=page.locator('#compute-menu-content summary',has_text='WebGPU')
        if not webgpu_section.evaluate('(node) => node.parentElement.open'):
            webgpu_section.click()
        page.locator('#gpu-stencil-check').click()
        stencil = page.locator('#output .output-entry').filter(has_text='WebGPU FJSON/J stencil').last.locator('.output-value')
        expect(stencil).to_be_visible(timeout=60000)
        stencil_report = json.loads(stencil.inner_text())
        assert stencil_report['passed'] and stencil_report['backend'] == 'webgpu-f32', stencil_report
        assert len(stencil_report['cases']) == 3, stencil_report
        print('Actual WGSL FJSON/J stencil verification: '+json.dumps(stencil_report))
        page.locator('#help-menu-button').click()
        page.locator('#examples-menu-button').click()
        page.locator('#code-menu-button').click()
        page.locator('#code-menu-content [data-example="j_identity"]').evaluate('(node) => node.click()')
        page.locator('#run').click()
        page.locator('#new-menu-button').click()
        page.locator('#new-code').click()
        grid = [1 + (i % 8) * 0.1 for i in range(64)]
        heat = json.dumps(["@heatStep2d@j", ["@quote", grid], 8, 8, 0.1, "periodic", 0])
        page.locator('.editor-pane.active textarea').fill(heat)
        page.locator('#misc-menu-button').click()
        page.locator('#settings-open').click()
        page.locator('#execution-backend').select_option('gpu')
        page.locator('#settings-close').click()
        page.locator('#run').click()
        page.locator('#lower-info').click()
        expect(page.locator('#backend-info')).to_contain_text('FJSON/J WebGPU FP32 stencil',timeout=60000)
        page.locator('#lower-results').click()
        gpu_heat = page.locator('#output .output-value').last
        values = json.loads(gpu_heat.inner_text())
        assert len(values) == 64 and all(isinstance(v,(int,float)) for v in values), values
        print('FJSON/J Auto WebGPU dispatch passed with '+str(len(values))+' output cells')
        page.locator('#run').click()
        expect(page.locator('#backend-info')).to_contain_text('pipeline cached',timeout=60000)
        print('FJSON/J WebGPU pipeline cache reuse passed')
        page.locator('#apps-menu-button').click()
        page.locator('#app-j-diffusion-lab').click()
        lab = page.locator('.editor-pane.active .j-diffusion-lab')
        expect(lab).to_be_visible()
        lab.locator('[data-diffusion="size"]').fill('8')
        lab.locator('[data-diffusion="steps"]').fill('3')
        lab.locator('[data-diffusion="compare"]').click()
        expect(lab.locator('[data-diffusion="status"]')).to_contain_text('Complete',timeout=60000)
        lab_report = json.loads(lab.locator('[data-diffusion="report"]').inner_text())
        assert [x['backend'] for x in lab_report['results']] == ['fjson-j-interpreter','wasm-f64-simd','webgpu-f32'], lab_report
        assert max(x['maxAbsError'] for x in lab_report['results']) < 2e-5, lab_report
        print('FJSON/J Diffusion Lab compared interpreter, WASM and WebGPU')
        for app_id in ['app-j-pde-diffusion','app-j-pde-burgers','app-j-pde-kdv']:
            page.locator('#apps-menu-button').click()
            page.locator('#'+app_id).click()
            pde = page.locator('.editor-pane.active .j-pde-lab')
            expect(pde).to_be_visible()
            pde.locator('[data-pde="compare"]').click()
            expect(pde.locator('[data-pde="status"]')).to_contain_text('Complete',timeout=60000)
            report = json.loads(pde.locator('[data-pde="report"]').inner_text())
            assert [x['backend'] for x in report['results']] == ['FJSON/J interpreter','WASM FP64 scalar','WebGPU FP32'], report
            assert report['results'][1]['maxAbsError'] < 1e-10, report
            assert report['results'][2]['maxAbsError'] < 1e-3, report
            print(app_id+' matched interpreter, WASM and WebGPU')
    browser.close()
