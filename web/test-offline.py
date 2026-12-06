"""Run the actual generated file alone with Chromium offline."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil
import os
import json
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
    editor = page.locator('#source')
    result = page.locator('#output .output-value').last
    tabs = page.locator('#tabs .tab-select')
    def select(index):
        tabs.nth(index).click()
    def create(kind):
        page.locator('#new-menu-button').click()
        page.locator('#'+kind).click()
    def run(text=None):
        if text is not None:
            editor.fill(text)
        page.locator('#run').click()
    expect(editor).to_be_visible()
    expect(tabs).to_have_count(3)
    expect(page.locator('textarea')).to_have_count(1)
    run()
    expect(result).to_have_text('42')
    select(1)
    run('{"answer":73,"literal":["@plus",1,2]}')
    assert json.loads(result.inner_text())["literal"] == ["@plus",1,2]
    select(0)
    run('["@plus",["@get","@data","answer"],1]')
    expect(result).to_have_text('74')
    run('{"@n":41}')
    select(2)
    run('["@plus","@n",1]')
    expect(result).to_have_text('42')
    create('new-data')
    run('{"answer":7}')
    select(0)
    run('["@get","@data2","answer"]')
    expect(result).to_have_text('7')
    select(3)
    run('[1,]')
    expect(result).to_contain_text('SyntaxError')
    select(0)
    run()
    expect(result).to_contain_text('SyntaxError')
    select(3)
    editor.fill('{"answer":7}')
    page.locator('#tutorial-menu-button').click()
    lesson = page.locator('#tutorial-menu-content [data-example="tour_hello"]')
    lesson.locator('..').locator('summary').click()
    lesson.click()
    expect(page.locator('#tutorial-panel')).to_be_visible()
    page.locator('#tutorial-run').click()
    expect(result).to_have_text('"Hallo fjson!"')
    with page.expect_download() as downloaded:
        page.locator('#save').click()
    assert downloaded.value.suggested_filename.endswith('.json')
    page.locator('#reset').click()
    select(2)
    run('"@n"')
    expect(result).to_contain_text('ResolutionError')
    for width,height in [(390,844),(320,640),(1280,800)]:
        page.set_viewport_size({'width':width,'height':height})
        expect(editor).to_be_visible()
        boxes = [page.locator(s).bounding_box() for s in ('#editor-pane','#output-pane')]
        assert all(b is not None for b in boxes)
        assert boxes[0]['y'] + boxes[0]['height'] <= boxes[1]['y']+1, boxes
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.evaluate('document.querySelectorAll("textarea").length === 1')
        expect(page.locator('#run-shell')).to_have_count(0)
        expect(page.locator('#run')).to_have_count(1)
        page.locator('#new-menu-button').click()
        expect(page.locator('#new-menu-content button')).to_have_count(5)
        page.locator('#new-menu-button').click()
    page.set_viewport_size({'width':390,'height':844})
    create('new-nice-shell')
    run('do x:=2, x .+. 3 end')
    expect(result).to_have_text('5')
    page.locator('#format-code').click()
    expect(editor).to_have_value('do\n  x := 2,\n  x .+. 3\nend')
    page.locator('#to-fjson').click()
    expect(page.locator('.tab-slot.active')).to_have_attribute('data-type','fjson-shell')
    run()
    expect(result).to_have_text('5')
    page.locator('#to-nice').click()
    run()
    expect(result).to_have_text('5')
    create('new-nice')
    run('{"x":1 .+. 1,"nested":{"y":sqrt(144)}}')
    assert json.loads(result.inner_text()) == {"x":2,"nested":{"y":12}}
    page.locator('#to-fjson').click()
    run()
    assert json.loads(result.inner_text()) == {"x":2,"nested":{"y":12}}
    page.locator('#docs-open').click()
    page.locator('#help-search').fill('map')
    expect(page.locator('#help-body')).to_contain_text('@map')
    page.locator('#help-close').click()
    page.locator('#handbook-open').click()
    expect(page.locator('#help-body')).to_contain_text('Was ist fjnice?')
    page.locator('#help-close').click()
    assert not errors, errors
    assert not requests, requests
    print('Chromium file:// offline: typed tabs, shared Run, bindings, mobile layout, conversion, help, no network requests')
    context.close()
    browser.close()
