"""Run the actual generated file alone with Chromium offline."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    path = Path(tmp) / 'fjson-studio.html'
    shutil.copyfile(ROOT / 'dist/web/fjson-studio.html', path)
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    context = browser.new_context(offline=True, viewport={'width':1280,'height':800}, accept_downloads=True)
    page = context.new_page()
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    context.on('request', lambda r: requests.append(r.url) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    page.goto(path.as_uri(), wait_until='load')
    expect(page.locator('#source')).to_be_visible()
    expect(page.locator('#data-source')).to_be_visible()
    result = page.locator('#output .output-value').last
    page.locator('#run').click()
    expect(result).to_have_text('42')
    page.locator('#data-source').fill('{"answer": 73}')
    page.locator('#source').fill('["@plus",["@get","@data","answer"],1]')
    page.locator('#run').click()
    expect(result).to_have_text('74')
    page.locator('#source').fill('{"@n":41}')
    page.locator('#run').click()
    expect(result).to_have_text('41')
    page.locator('#shell-source').fill('["@plus","@n",1]')
    page.locator('#run-shell').click()
    expect(result).to_have_text('42')
    page.locator('#new-data').click()
    page.locator('#data-source').fill('{"answer": 7}')
    page.locator('#source').fill('["@get","@data2","answer"]')
    page.locator('#run').click()
    expect(result).to_have_text('7')
    page.locator('#data-source').fill('[1,]')
    page.locator('#run').click()
    expect(result).to_contain_text('SyntaxError')
    page.locator('#data-source').fill('{"answer": 7}')
    page.locator('#tutorial-menu-button').click()
    lesson = page.locator('#tutorial-menu-content [data-example="tour_hello"]')
    lesson.locator('..').locator('summary').click()
    lesson.click()
    expect(page.locator('#tutorial-panel')).to_be_visible()
    page.locator('#tutorial-run').click()
    expect(result).to_have_text('"Hallo fjson!"')
    page.locator('#source').click()
    with page.expect_download() as downloaded:
        page.locator('#save').click()
    assert downloaded.value.suggested_filename.endswith('.json')
    page.locator('#reset').click()
    page.locator('#shell-source').fill('"@n"')
    page.locator('#run-shell').click()
    expect(result).to_contain_text('ResolutionError')
    assert not errors, errors
    assert not requests, requests
    print('Chromium file:// offline: editors, data bindings, shell, errors, tutorial, save, reset; no network requests')
    context.close()
    browser.close()
