import re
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
    editor = page.locator('.editor-pane.active textarea')
    result = page.locator('#output .output-value').last
    tabs = page.locator('#tabs .tab-select')
    def select(index):
        tabs.nth(index).click()
    def menu_action(menu, action):
        if menu == 'layout' or action in {'theme-light','theme-dark'}:
            settings = page.locator('#settings-panel')
            misc = page.locator('#misc-menu-content')
            if settings.is_hidden():
                if misc.is_hidden():
                    page.locator('#misc-menu-button').click()
                page.locator('#settings-open').click()
            expect(settings).to_be_visible()
            section = 'Layout' if menu == 'layout' else 'Appearance'
            details = settings.locator('details').filter(has_text=section)
            if not details.evaluate('(node) => node.open'):
                details.locator('summary').click()
            page.locator('#'+action).click()
            page.locator('#settings-close').click()
            if not misc.is_hidden():
                page.locator('#misc-menu-button').click()
            return
        page.locator('#'+menu+'-menu-button').click()
        page.locator('#'+action).click()
    def create(kind):
        menu = 'new' if kind == 'app-workspace' else 'file' if kind == 'app-save-workspace' else 'help' if kind == 'app-docs' else 'apps' if kind.startswith('app-') else 'new'
        page.locator('#'+menu+'-menu-button').click()
        page.locator('#'+('docs-open' if kind == 'app-docs' else kind)).click()
    def run(text=None):
        if text is not None:
            editor.fill(text)
        page.locator('#run').click()
    expect(editor).to_be_visible()
    expect(tabs).to_have_count(3)
    assert page.locator('.toolbar > button, .toolbar > .showcase-menu > button').all_inner_texts() == ['▶ Run','> New','▾','File','Format','Apps','Misc','Help']
    expect(page.locator('.editor-pane:visible')).to_have_count(3)
    create('app-j-diffusion-lab')
    expect(page.locator('.editor-pane.active .j-diffusion-lab')).to_be_visible()
    page.locator('.tab-slot.active .tab-close').click()
    expect(tabs).to_have_count(3)
    select(0)
    for app_id in ['app-j-pde-diffusion','app-j-pde-burgers','app-j-pde-kdv']:
        create(app_id)
        lab=page.locator('.editor-pane.active .j-pde-lab')
        expect(lab).to_be_visible()
        lab.locator('[data-pde="backend"]').select_option('wasm')
        lab.locator('[data-pde="run"]').click()
        expect(lab.locator('[data-pde="status"]')).to_contain_text('Complete')
        report_data=json.loads(lab.locator('[data-pde="report"]').inner_text())
        assert report_data['results'][1]['backend']=='WASM FP64 scalar'
        assert report_data['results'][1]['maxAbsError'] < 1e-10,report_data
        expect(lab.locator('[data-pde="plot"] svg')).to_be_visible()
        page.locator('.tab-slot.active .tab-close').click()
        expect(tabs).to_have_count(3)
        select(0)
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
    page.locator('#help-menu-button').click()
    page.locator('#examples-menu-button').click()
    page.locator('#tutorial-menu-button').click()
    lesson = page.locator('#tutorial-menu-content [data-example="tour_hello"]')
    lesson.locator('..').locator('summary').click()
    lesson.click()
    expect(page.locator('#tutorial-panel')).to_be_visible()
    page.locator('#tutorial-run').click()
    expect(result).to_have_text('"Hallo fjson!"')
    with page.expect_download() as downloaded:
        menu_action('file','save')
    assert downloaded.value.suggested_filename.endswith(('.fjdata','.fjson','.fjnice'))
    menu_action('misc','reset')
    select(2)
    run('"@n"')
    expect(result).to_contain_text('ResolutionError')
    for width,height,count in [(390,844,1),(320,640,1),(900,800,3),(1280,800,3),(1800,900,3)]:
        page.set_viewport_size({'width':width,'height':height})
        expect(editor).to_be_visible()
        expect(page.locator('.editor-pane:visible')).to_have_count(count)
        boxes = [p.bounding_box() for p in page.locator('.editor-pane:visible').all()]
        out = page.locator('#output-pane').bounding_box()
        assert all(b is not None and b['y']+b['height'] <= out['y']+1 for b in boxes)
        assert all(a['x']+a['width'] <= b['x']+1 for a,b in zip(boxes,boxes[1:]))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        expect(page.locator('#output-pane')).to_have_count(1)
        expect(page.locator('#definitions-pane')).to_be_hidden()
        page.locator('#lower-info').click()
        expect(page.locator('#definitions-pane')).to_be_visible()
        expect(editor).to_be_visible()
        page.locator('#lower-results').click()
        page.locator('#new-menu-button').click()
        expect(page.locator('#new-menu-content button')).to_have_count(6)
        assert page.evaluate('new Set([...document.querySelectorAll(".toolbar > button, .toolbar > .showcase-menu > button")].map(e=>Math.round(e.getBoundingClientRect().top))).size <= 2')
        page.locator('#new-menu-button').click()
    # Upper pane count is configured in Settings; width still caps the count.
    def set_upper_count(count):
        if page.locator('#settings-panel').is_hidden():
            if page.locator('#misc-menu-content').is_hidden():
                page.locator('#misc-menu-button').click()
            page.locator('#settings-open').click()
        section = page.locator('#settings-panel details').filter(has_text='Layout Upper')
        if not section.evaluate('(node) => node.open'):
            section.locator('summary').click()
        control = page.locator('#upper-pane-count')
        control.fill(str(count))
        control.press('Tab')
        page.locator('#settings-close').click()
        if not page.locator('#misc-menu-content').is_hidden():
            page.locator('#misc-menu-button').click()
    set_upper_count(2)
    expect(page.locator('.editor-pane:visible')).to_have_count(2)
    left = page.locator('.editor-pane:visible').first
    before = left.bounding_box()['width']
    handle = page.locator('#editor-grid .vertical-splitter').first
    handle.focus()
    page.keyboard.press('ArrowRight')
    assert left.bounding_box()['width'] > before
    b = handle.bounding_box()
    page.mouse.move(b['x']+3,b['y']+30)
    page.mouse.down()
    page.mouse.move(b['x']+65,b['y']+30)
    page.mouse.up()
    assert left.bounding_box()['width'] > before+24
    set_upper_count(1)
    expect(page.locator('.editor-pane:visible')).to_have_count(1)
    set_upper_count(4)
    expect(page.locator('.editor-pane:visible')).to_have_count(4)
    page.locator('#misc-menu-button').click()
    page.locator('#compute-menu-button').click()
    page.locator('#compute-menu-content summary',has_text='WebGPU').click()
    expect(page.locator('#gpu-transformer-check')).to_be_visible()
    page.locator('#compute-menu-button').click()
    page.locator('#misc-menu-button').click()
    menu_action('misc','theme-light')
    expect(page.locator('html')).to_have_attribute('data-theme','light')
    menu_action('misc','theme-dark')
    expect(page.locator('html')).to_have_attribute('data-theme','dark')
    menu_action('misc','settings-open')
    expect(page.locator('#settings-panel')).to_be_visible()
    page.locator('#format-width').fill('100')
    page.locator('#format-width').press('Tab')
    page.locator('#reset-widths').click()
    page.locator('#settings-close').click()
    select(0)
    run('{"@n":41}')
    page.locator('#lower-info').click()
    expect(page.locator('#definitions [data-name="@n"]')).to_contain_text('41')
    page.locator('#lower-results').click()
    # Directly edit a non-active pane without rearranging visible panes.
    side = page.locator('.editor-pane[data-type="fjson"]:visible textarea').last
    side.fill('["@plus","@n",1]')
    page.locator('#run').click()
    expect(result).to_have_text('42')
    menu_action('misc','reset')
    expect(page.locator('#definitions [data-name="@n"]')).to_have_count(0)
    page.set_viewport_size({'width':390,'height':844})
    create('new-nice')
    editor.fill(r'Query(5,!X,!X \in')
    editor.press('Tab')
    expect(editor).to_have_value('Query(5,!X,!X ∈')
    editor.press_sequentially(' [1,2,3] ')
    editor.press_sequentially(r'\wedge')
    editor.press('Tab')
    editor.press_sequentially(' !X !== 2)')
    run()
    assert json.loads(result.inner_text()) == [1, 3]
    run("let({∧ := times}, 3 ∧ 4)")
    expect(result).to_have_text("12")
    menu_action("format","to-fjson")
    assert json.loads(editor.input_value()) == ["@let", {"@∧":"@times"}, ["@∧",3,4]]
    menu_action("format","to-nice")
    run()
    expect(result).to_have_text("12")
    run('do x:=2, x .+. 3 end')
    expect(result).to_have_text('5')
    menu_action('format','format-code')
    expect(editor).to_have_value('do\n  x := 2,\n  x .+. 3\nend')
    menu_action('format','to-fjson')
    expect(page.locator('.tab-slot.active')).to_have_attribute('data-type','fjson')
    run()
    expect(result).to_have_text('5')
    menu_action('format','to-nice')
    run()
    expect(result).to_have_text('5')
    create('new-nice')
    run('let({x := 2, y := 3}, x^y)')
    expect(result).to_have_text('8')
    menu_action('format','to-fjson')
    assert '"@let"' in editor.input_value()
    run()
    expect(result).to_have_text('8')
    menu_action('format','to-nice')
    assert 'let({' in editor.input_value() and 'core(' not in editor.input_value()
    run('let({scalar := plus, plus := min, times := scalar}, (2+3)*4)')
    expect(result).to_have_text('6')
    run('{"x":1+1,"nested":{"y":sqrt(144)}}')
    assert json.loads(result.inner_text()) == {"x":2,"nested":{"y":12}}
    menu_action('format','to-fjson')
    run()
    assert json.loads(result.inner_text()) == {"x":2,"nested":{"y":12}}
    create('app-docs')
    expect(page.locator('.editor-pane.active')).to_have_attribute('data-type','Reference')
    expect(page.locator('#run')).to_be_disabled()
    page.locator('.editor-pane.active .docs-search').fill('map')
    expect(page.locator('.editor-pane.active .help-body')).to_contain_text('@map')
    menu_action('help','handbook-open')
    expect(page.locator('.editor-pane.active .help-body')).to_contain_text('Internetverbindung')
    expect(page.locator('.editor-pane.active .help-body a')).to_have_attribute('href','https://jamitzky.github.io/fjson/handbook/')
    expect(page.locator('.editor-pane.active .handbook-load')).to_be_visible()
    expect(page.locator('.editor-pane.active iframe')).to_have_count(0)
    page.set_viewport_size({'width':1280,'height':800})
    set_upper_count(3)
    expect(page.locator('.editor-pane:visible')).to_have_count(3)
    expect(page.locator('.editor-pane[data-type="Reference"]:visible')).to_have_count(1)
    # Dedicated local LLM workspace, without downloading a model.
    create('app-smollm')
    llm = page.locator('.editor-pane.active[data-type="LLM"]')
    expect(llm).to_be_visible()
    expect(llm.locator('[data-llm="generate"]')).to_be_disabled()
    expect(llm.locator('[data-llm="config"]')).to_have_attribute('open','')
    expect(llm.locator('[data-llm="parameters"]')).not_to_have_attribute('open','')
    expect(llm.locator('[data-llm="clear-history"]')).to_be_disabled()
    expect(llm.locator('[data-llm="console"]')).to_be_visible()
    llm.locator('[data-llm="parameters"] summary').click()
    expect(llm.locator('[data-llm="temperature"]')).to_be_visible()
    llm.locator('[data-llm="parameters"] summary').click()
    expect(llm.locator('[data-llm="temperature"]')).to_be_hidden()
    expect(llm.locator('[data-llm="inspector"]')).to_be_visible()
    expect(llm.locator('[data-llm="inspect-enabled"]')).to_be_checked()
    expect(llm.locator('[data-llm="layers-enabled"]')).not_to_be_checked()
    expect(llm.locator('[data-llm="lens-enabled"]')).not_to_be_checked()
    llm.locator('[data-llm="layers-enabled"]').check()
    llm.locator('[data-llm="layers-enabled"]').uncheck()
    expect(llm.locator('[data-llm="inspect-step"]')).to_be_disabled()
    expect(llm.locator('[data-llm="inspect-export"]')).to_be_disabled()
    llm.locator('[data-llm="inspect-enabled"]').uncheck()
    llm.locator('[data-llm="inspect-enabled"]').check()
    expect(llm.locator('[data-llm="temperature"]')).to_have_value('0')
    expect(llm.locator('[data-llm="top-k"]')).to_have_value('40')
    expect(llm.locator('[data-llm="top-p"]')).to_have_value('0.95')
    llm.locator('[data-llm="model"]').select_option('instruct')
    expect(llm.locator('[data-llm="prompt"]')).to_have_value('What is a black hole?')
    llm.locator('[data-llm="model"]').select_option('base')
    llm.locator('[data-llm="load"]').click()
    expect(llm.locator('[data-llm="status"]')).to_contain_text('Select exactly')
    create('app-smollm')
    expect(page.locator('.tab-slot[data-type="LLM"]')).to_have_count(1)
    page.locator('.tab-slot.active .tab-close').click()
    # Dedicated data actions also work when Doku is active.
    # Load pure JSON into a new data tab while Doku is selected.
    with page.expect_file_chooser() as picker:
        menu_action('file','open-data')
    picker.value.set_files({'name':'test-data.json','mimeType':'application/json','buffer':b'{"@literal":["@plus",1,2]}'})
    expect(page.locator('.tab-slot.active')).to_have_attribute('data-type','fjdata')
    run()
    assert json.loads(result.inner_text()) == {"@literal":["@plus",1,2]}
    with page.expect_download() as downloaded_data:
        menu_action('file','save-data')
    assert downloaded_data.value.suggested_filename == 'test-data.json'
    page.locator('.tab-slot.active .tab-close').click()

    # DOM preview is declarative, local and free of script/network capabilities.
    create('new-nice')
    count_before=tabs.count()
    page.locator('#lower-html').click()
    expect(page.locator('#html-pane')).to_be_visible()
    expect(page.locator('#run')).to_be_enabled()
    run('do render@dom(node@dom("div",{},[node@dom("button",{"id":"calc"},["Calculate"]),node@dom("p",{"id":"result"},["Ready"])])), on@dom("#calc","click",e -> set@dom("#result",{"text":"42"})) end')
    expect(page.locator('#lower-html')).to_have_attribute('aria-selected','true')
    expect(tabs).to_have_count(count_before)
    preview=page.locator('#html-preview')
    expect(preview.locator('#result')).to_have_text('Ready')
    preview.locator('#calc').click()
    expect(preview.locator('#result')).to_have_text('42')
    run('query@dom("#result")')
    expect(page.locator('#lower-results')).to_have_attribute('aria-selected','true')
    assert json.loads(result.inner_text())[0]["children"] == ["42"]
    page.locator('#lower-html').click()
    expect(preview.locator('#result')).to_have_text('42')
    run('render@dom(plot@dom([0,1,2],[0,1,4]))')
    expect(preview.locator('svg polyline')).to_have_count(1)
    run('render@dom({"tag":"script","children":["alert(1)"]})')
    expect(result).to_contain_text('EvaluationError')
    page.locator('#lower-html').click()
    expect(preview.locator('svg polyline')).to_have_count(1)
    run('node@dom("div",{"onclick":"alert(1)"},[])')
    expect(result).to_contain_text('EvaluationError')
    run('doku("render@dom")')
    assert json.loads(result.inner_text())["name"] == "@render@dom"
    # Actual numeric WASM execution, followed by interpreter fallback.
    menu_action('misc','settings-open')
    page.locator('#execution-backend').select_option('auto')
    page.locator('#settings-close').click()
    run('let({x:=3,y:=4},x*x+y*y)')
    expect(result).to_have_text('25')
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('WebAssembly')
    expect(page.locator('#wasm-code')).to_contain_text('f64.mul', timeout=5000) if page.locator('#wasm-code').is_visible() else None
    run('reduce(plus,map(x -> x*x,range(1000)),0)')
    expect(result).to_have_text('332833500')
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('map-reduce-range fusion')
    run('map(x -> x*x,range(5))')
    assert json.loads(result.inner_text()) == [0,1,4,9,16]
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('map-range linear memory')
    expect(page.locator('#backend-info')).to_contain_text('f64x2 SIMD')
    run('map(x -> x*x,[1,2,3])')
    assert json.loads(result.inner_text()) == [1,4,9]
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('map-input linear memory')
    run('matmul@linalg([[1,2],[3,4]],[[5,6],[7,8]])')
    assert json.loads(result.inner_text()) == [[19,22],[43,50]]
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('WebAssembly matrix multiply')
    run('map(x -> x*x,[1,2+3])')
    assert json.loads(result.inner_text()) == [1,25]
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('Interpreter fallback')
    run('1/0')
    expect(result).to_contain_text('EvaluationError')
    # Verify a J example enables the numeric WASM path in the standalone IDE.
    menu_action('misc','reset')
    page.locator('#help-menu-button').click()
    page.locator('#examples-menu-button').click()
    page.locator('#code-menu-button').click()
    page.locator('#code-menu-content [data-example="j_identity"]').evaluate('(node) => node.click()')
    run()
    create('new-code')  # Plain FJSON AST, not FJ@nice array-literal syntax.
    grid = [1 + (i % 8) * 0.1 for i in range(64)]
    heat = json.dumps(["@heatStep2d@j", ["@quote", grid], 8, 8, 0.1, "periodic", 0])
    run(heat)
    wasm_heat = json.loads(result.inner_text())
    assert len(wasm_heat) == 64, repr(wasm_heat)
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('FJSON/J WebAssembly stencil')
    expect(page.locator('#backend-info')).to_contain_text('SIMD f64x2')
    run(heat)
    assert json.loads(result.inner_text()) == wasm_heat
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('cache hit')
    # Explicit WebGPU selection falls back cleanly when the browser exposes no adapter.
    page.evaluate("Object.defineProperty(navigator,'gpu',{configurable:true,value:undefined})")
    menu_action('misc','settings-open')
    page.locator('#execution-backend').select_option('gpu')
    page.locator('#settings-close').click()
    run(heat)
    page.locator('#lower-info').click()
    expect(page.locator('#backend-info')).to_contain_text('WebGPU fallback (WebGPU unavailable)')
    expect(page.locator('#backend-info')).to_contain_text('FJSON/J WebAssembly stencil')
    assert len(json.loads(result.inner_text())) == 64
    create('app-j-diffusion-lab')
    lab=page.locator('.editor-pane.active .j-diffusion-lab')
    expect(lab).to_be_visible()
    lab.locator('[data-diffusion="size"]').fill('8')
    lab.locator('[data-diffusion="steps"]').fill('3')
    lab.locator('[data-diffusion="backend"]').select_option('wasm')
    lab.locator('[data-diffusion="run"]').click()
    expect(lab.locator('[data-diffusion="status"]')).to_contain_text('Complete')
    lab_report=json.loads(lab.locator('[data-diffusion="report"]').inner_text())
    assert lab_report['results'][-1]['backend']=='wasm-f64-simd', lab_report
    assert lab_report['results'][-1]['maxAbsError']==0, lab_report
    lab.locator('[data-diffusion="compare"]').click()
    expect(lab.locator('[data-diffusion="status"]')).to_contain_text('Complete')
    compared=json.loads(lab.locator('[data-diffusion="report"]').inner_text())
    assert len(compared['results'])==3 and 'fallback' in compared['results'][-1]['backend'], compared
    # file:// may expose the API but reject actual storage operations.
    create('app-workspace')
    explorer = page.locator('.editor-pane.active[data-type="App"]')
    expect(explorer.get_by_role('heading',name='Workspace')).to_be_visible()
    probe = page.evaluate("""async () => {
        try {
            const root = await navigator.storage.getDirectory();
            const dir = await root.getDirectoryHandle('fjson-workspace', {create:true});
            const p = await dir.getDirectoryHandle('ci-probe', {create:true});
            const h = await p.getFileHandle('probe.txt', {create:true});
            const w = await h.createWritable(); await w.write('probe'); await w.close();
            if ((await (await h.getFile()).text()) !== 'probe') throw Error('readback mismatch');
            await dir.removeEntry('ci-probe', {recursive:true}); return {ok:true};
        } catch(e) { return {ok:false, error:String(e)}; }
    }""")
    print('file:// OPFS capability probe:', probe)
    if probe['ok']:
        expect(explorer.locator('.workspace-breadcrumb')).to_contain_text('Workspace')
    else:
        expect(explorer.locator('[data-workspace="status"]')).not_to_be_empty()
    assert not errors, errors
    assert not requests, requests
    print('Chromium file:// offline: typed tabs, shared Run, bindings, mobile layout, conversion, help, no network requests')
    context.close()

    # Mandatory persistence test on a secure loopback origin, independent of file://.
    from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
    from functools import partial
    from threading import Thread
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=tmp))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        context = browser.new_context(viewport={'width':1280,'height':800})
        page = context.new_page()
        editor = page.locator('.editor-pane.active textarea')
        result = page.locator('#output .output-value').last
        page.goto(f'http://127.0.0.1:{server.server_port}/fjson-studio.html', wait_until='load')

        # Chapter 180: use the published source and exercise the real app renderer.
        walk = (ROOT / 'handbook/examples/walk.fjnice').read_text(encoding='utf-8')
        chapter = (ROOT / 'handbook/16-mathematical-programming/180.md').read_text(encoding='utf-8')
        assert '```text\n' + walk + '```' in chapter
        create('new-nice')
        editor.fill(walk)
        create('app-register-editor')
        expect(page.locator('#status')).to_contain_text('App installed: Ringlabor')
        page.reload(wait_until='load')
        page.locator('#apps-menu-button').click()
        page.locator('#user-apps [data-app-id="handbook-walk"]').click()
        ui = page.locator('.editor-pane.active[data-type="App"]')
        values = ui.locator('table').first.locator('tbody td:nth-child(2)')
        bars = ui.locator('table').first.locator('tbody td:nth-child(3)')
        totals = ui.locator('table').last.locator('tbody td')
        p = [1.0, 0.0, 0.0]
        expect(values).to_have_text(['1', '0', '0'])
        for n in range(1, 8):
            ui.get_by_role('button', name='Ein Schritt').click()
            p = [(p[i] + p[i-1])/2 for i in range(3)]
            expect(totals).to_have_text([str(n), '1'])
            assert list(map(float, values.all_text_contents())) == p
            if n < 7:
                assert len(set(bars.all_text_contents())) > 1
            else:
                expect(bars).to_have_text(['█'*5]*3)
        ui.get_by_role('button', name='Neustart').click()
        expect(values).to_have_text(['1', '0', '0'])
        expect(totals).to_have_text(['0', '1'])
        print('Ringlabor registration, persistence, seven graph steps and restart passed')

        page.reload(wait_until='load')
        create('app-workspace')
        explorer = page.locator('.editor-pane.active[data-type="App"]')
        expect(explorer.get_by_role('heading',name='Workspace')).to_be_visible()
        expect(explorer.locator('.workspace-breadcrumb')).to_have_text('Folder: /')
        explorer.get_by_label('Workspace name').fill('regression')
        explorer.get_by_role('button',name='New folder',exact=True).click()
        explorer.get_by_role('button',name='regression',exact=True).click()
        explorer.get_by_label('Workspace name').fill('sample.fjn')
        explorer.get_by_role('button',name='New file',exact=True).click()
        explorer.get_by_role('button',name='sample.fjn',exact=True).click()
        expect(editor).to_have_value('')
        editor.fill('2+3')
        create('app-save-workspace')
        expect(page.locator('#status')).to_contain_text('Saved workspace: regression/sample.fjn')
        page.reload(wait_until='load')
        create('app-workspace')
        explorer.get_by_role('button',name='regression',exact=True).click()
        # Workspace file operations: Copy -> Paste (collision-safe name) -> Delete.
        source_row = explorer.locator('.workspace-row').filter(has_text='sample.fjn').first
        source_row.get_by_role('button',name='Copy',exact=True).click()
        expect(page.locator('#status')).to_contain_text('Copied sample.fjn')
        explorer.get_by_role('button',name='Paste here',exact=True).click()
        copy_row = explorer.locator('.workspace-row').filter(has_text='sample copy.fjn').first
        expect(copy_row).to_have_count(1)
        expect(copy_row.get_by_role('button',name='Download',exact=True)).to_be_visible()
        page.once('dialog',lambda dialog: dialog.accept())
        copy_row.get_by_role('button',name='Delete',exact=True).click()
        expect(explorer.get_by_role('button',name='sample copy.fjn',exact=True)).to_have_count(0)
        explorer.get_by_role('button',name='sample.fjn',exact=True).click()
        expect(editor).to_have_value('2+3')
        run()
        expect(result).to_have_text('5')
        print('OPFS workspace round trip across reload passed')
        # Deterministic OpenAI-compatible mock: real browser harness, no external service.
        create('app-agent')
        agent = page.locator('.editor-pane[data-type="Agent"]').last
        harness = agent.locator('[data-agent-harness]')
        harness.locator('summary').click()
        harness.get_by_label('Security scenario').select_option(label='Public report')
        harness.get_by_role('button', name='Run simulation').click()
        expect(harness.locator('[data-harness="report"]')).to_contain_text('"status": "ALLOWED"')
        harness.get_by_label('Security scenario').select_option(label='Confidential upload')
        harness.get_by_role('button', name='Run simulation').click()
        expect(harness.locator('[data-harness="report"]')).to_contain_text('Confidential data cannot reach this sink')
        harness.locator('summary').click()
        app_source = json.dumps({
            'id':'agent-counter','name':'Agent Counter','version':'1.0','permissions':[],
            'initialState':0,
            'view':['@function',['@s'],{'type':'column','children':[
                {'type':'text','text':'@s'},{'type':'button','text':'Increment','action':'inc'}]}],
            'update':['@function',['@s','@event'],['@plus','@s',1]]
        })
        calls = []
        mock_errors = []
        def mock_llm(route):
            try:
                payload = route.request.post_data_json
                calls.append(payload)
                n = len(calls)
                names = {t['function']['name'] for t in payload['tools']}
                assert 'app_propose_install' in names and 'fs_read' not in names and 'fs_write' not in names
                def tool(name,args):
                    return {'id':f'call-{n}-{name}','type':'function','function':{'name':name,'arguments':json.dumps(args)}}
                if n == 1:
                    tc = [tool('studio_create_tab',{'kind':'fjson','title':'Agent Counter source','content':app_source})]
                else:
                    last = json.loads(payload['messages'][-1]['content'])
                    assert 'error' not in last, last
                    if n == 2:
                        tc = [tool('app_validate',{'id':last['id']})]
                        calls[0]['test_tab_id'] = last['id']
                    elif n == 3:
                        assert last['valid']
                        tc = [tool('app_test',{'id':calls[0]['test_tab_id'],'cases':[{'events':[{'action':'inc'}]*3,'expected':3}]})]
                    elif n == 4:
                        assert last['passed'], last
                        tc = [tool('app_preview',{'id':calls[0]['test_tab_id']})]
                    elif n == 5:
                        assert 'tabId' in last
                        tc = [tool('app_propose_install',{'id':calls[0]['test_tab_id']})]
                    elif n == 6:
                        assert last['proposed'] and not last['installed']
                        tc = []
                    else:
                        raise AssertionError('Unexpected model request')
                message = {'role':'assistant','content':'App ready for approval' if not tc else None}
                if tc: message['tool_calls'] = tc
                route.fulfill(json={'choices':[{'message':message}]})
            except Exception as e:
                mock_errors.append(str(e))
                route.fulfill(status=500, body='mock failure')
        page.route('**/v1/chat/completions', mock_llm)
        agent.locator('[data-agent="endpoint"]').fill(f'http://127.0.0.1:{server.server_port}/v1')
        agent.locator('[data-agent="model"]').fill('mock')
        agent.locator('[data-agent="develop-apps"]').check()
        agent.locator('[data-agent="prompt"]').fill('Build a counter app')
        agent.locator('[data-agent="send"]').click()
        expect(agent.locator('[data-agent="status"]')).to_contain_text('Complete',timeout=15000)
        assert not mock_errors, mock_errors
        assert len(calls)==6
        expect(page.locator('#user-apps [data-app-id="agent-counter"]')).to_have_count(0)
        agent.get_by_role('button',name='Approve installation',exact=True).click()
        expect(agent.get_by_text('Installed in OPFS',exact=True)).to_be_visible()
        expect(page.locator('#user-apps [data-app-id="agent-counter"]')).to_have_count(1)
        page.reload(wait_until='load')
        page.locator('#apps-menu-button').click()
        page.locator('#user-apps [data-app-id="agent-counter"]').click()
        counter = page.locator('.editor-pane.active[data-type="App"]')
        counter.get_by_role('button',name='Increment',exact=True).click()
        expect(counter.get_by_text('1',exact=True)).to_be_visible()
        print('Agent mock tool calling, functional tests, explicit approval and persistent app reload passed')
        # Scientific reference apps are pure FJSON; compare rendered points and pixels.
        create('app-lorenz-explorer')
        science = page.locator('.editor-pane.active[data-type="App"]')
        line = science.locator('svg[data-app-plot] polyline')
        expect(line).to_be_visible()
        before = line.get_attribute('points')
        assert len(before.split()) == 100
        science.get_by_label('rho',exact=True).evaluate("(e) => {e.value='10';e.dispatchEvent(new Event('change',{bubbles:true}));}")
        expect(science.get_by_text('10',exact=True)).to_be_visible()
        expect(line).not_to_have_attribute('points',before)
        create('app-app-manager')
        manager = page.locator('.editor-pane.active[data-type="App"]')
        manager.get_by_label('Select local FJSON package').set_input_files(str(ROOT / 'examples/packages/mandelbrot.fjpkg'))
        expect(manager.get_by_text('Review the source before installing.')).to_be_visible()
        manager.get_by_role('button', name='Install reviewed package').click()
        expect(manager.get_by_text(re.compile(r'^Installed (in OPFS|for this session only)\.
        page.locator('#apps-menu-button').click()
        page.locator('#user-apps [data-app-id="mandelbrot-explorer"]').click()
        canvas = science.locator('canvas[data-app-canvas]')
        expect(canvas).to_be_visible()
        pixels = canvas.evaluate("c => Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)")
        assert len(pixels)==12*12*4
        expected = []
        for i in range(144):
            a = -.65+(i%12-5.5)*.25
            b = (i//12-5.5)*.25
            x=y=0
            n=0
            for _ in range(8):
                if x*x+y*y<4:
                    x,y,n=x*x-y*y+a,2*x*y+b,n+1
            v=0 if n==8 else 30*n
            expected.extend([v,v,v,255])
        assert pixels==expected
        science.get_by_label('zoom',exact=True).evaluate("(e) => {e.value='2';e.dispatchEvent(new Event('change',{bubbles:true}));}")
        expect(science.locator('[data-app="status"]')).to_have_text('')
        after = canvas.evaluate("c => Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)")
        assert after != pixels
        print('Pure FJSON scientific apps: Lorenz parameter update and Mandelbrot pixel reference passed')
        # Worker isolation: stop terminates the runtime; restart restores initial state.
        science.get_by_role('button',name='Restart app',exact=True).click()
        expect(canvas).to_be_visible()
        assert canvas.evaluate("c => Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)") == pixels
        science.get_by_role('button',name='Restart app',exact=True).click()
        # Trigger stop in the same browser task, before the worker reply is delivered.
        science.evaluate("""pane => {
            const buttons = [...pane.querySelectorAll('button')];
            buttons.find(b => b.textContent==='Restart app').click();
            buttons.find(b => b.textContent==='Stop computation').click();
        }""")
        expect(science.locator('[data-app="status"]')).to_contain_text('Stopped')
        science.get_by_role('button',name='Restart app',exact=True).click()
        expect(canvas).to_be_visible()
        print('App worker restart and cancellation passed')



    
        context.close()
    finally:
        server.shutdown()
        server.server_close()
    browser.close()
))).to_be_visible()
        page.locator('#apps-menu-button').click()
        page.locator('#user-apps [data-app-id="mandelbrot-explorer"]').click()
        canvas = science.locator('canvas[data-app-canvas]')
        expect(canvas).to_be_visible()
        pixels = canvas.evaluate("c => Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)")
        assert len(pixels)==12*12*4
        expected = []
        for i in range(144):
            a = -.65+(i%12-5.5)*.25
            b = (i//12-5.5)*.25
            x=y=0
            n=0
            for _ in range(8):
                if x*x+y*y<4:
                    x,y,n=x*x-y*y+a,2*x*y+b,n+1
            v=0 if n==8 else 30*n
            expected.extend([v,v,v,255])
        assert pixels==expected
        science.get_by_label('zoom',exact=True).evaluate("(e) => {e.value='2';e.dispatchEvent(new Event('change',{bubbles:true}));}")
        expect(science.locator('[data-app="status"]')).to_have_text('')
        after = canvas.evaluate("c => Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)")
        assert after != pixels
        print('Pure FJSON scientific apps: Lorenz parameter update and Mandelbrot pixel reference passed')
        # Worker isolation: stop terminates the runtime; restart restores initial state.
        science.get_by_role('button',name='Restart app',exact=True).click()
        expect(canvas).to_be_visible()
        assert canvas.evaluate("c => Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)") == pixels
        science.get_by_role('button',name='Restart app',exact=True).click()
        # Trigger stop in the same browser task, before the worker reply is delivered.
        science.evaluate("""pane => {
            const buttons = [...pane.querySelectorAll('button')];
            buttons.find(b => b.textContent==='Restart app').click();
            buttons.find(b => b.textContent==='Stop computation').click();
        }""")
        expect(science.locator('[data-app="status"]')).to_contain_text('Stopped')
        science.get_by_role('button',name='Restart app',exact=True).click()
        expect(canvas).to_be_visible()
        print('App worker restart and cancellation passed')



    
        context.close()
    finally:
        server.shutdown()
        server.server_close()
    browser.close()
