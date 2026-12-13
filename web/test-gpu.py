"""Exercise actual WGSL in Chromium; distinguish software adapters and absence."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=[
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
    browser.close()
