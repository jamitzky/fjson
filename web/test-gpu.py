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
        page.locator('#gpu-transformer-check').click()
        result = page.locator('#output .output-entry').filter(has_text='WebGPU transformer self-test').last.locator('.output-value')
        expect(result).to_be_visible(timeout=60000)
        raw = result.inner_text()
        print('GPU diagnostic output: '+raw)
        report = json.loads(raw)
        assert report['passed'] and report['caseCount'] == 29, report
        print('Actual WGSL numerical verification: '+json.dumps(report))
        page.locator('#misc-menu-button').click()
        page.locator('#gpu-stencil-check').click()
        stencil = page.locator('#output .output-entry').filter(has_text='WebGPU FJSON/J stencil').last.locator('.output-value')
        expect(stencil).to_be_visible(timeout=60000)
        stencil_report = json.loads(stencil.inner_text())
        assert stencil_report['passed'] and stencil_report['backend'] == 'webgpu-f32', stencil_report
        assert len(stencil_report['cases']) == 3, stencil_report
        print('Actual WGSL FJSON/J stencil verification: '+json.dumps(stencil_report))
    browser.close()
