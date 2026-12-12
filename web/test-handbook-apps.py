"""Exercise the full Handbook gallery and every app in the standalone Studio."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import os, shutil

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as tmp:
    shutil.copyfile(root/'web/fjson-studio.html',Path(tmp)/'fjson-studio.html')
    server = ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=tmp))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
            page=browser.new_page()
            errors=[]
            page.on('pageerror',lambda error: errors.append(str(error)))
            url=f'http://127.0.0.1:{server.server_port}/fjson-studio.html'
            page.goto(url)
            page.locator('#apps-menu-button').click()
            page.locator('#app-handbook-gallery').click()
            gallery=page.locator('.editor-pane.active .handbook-app-gallery')
            expect(gallery.locator('.handbook-app-card')).to_have_count(17)
            gallery.get_by_label('Handbook Apps durchsuchen').fill('Prolog')
            expect(gallery.locator('.handbook-app-card')).to_have_count(1)
            gallery.get_by_label('Handbook Apps durchsuchen').fill('')
            gallery.locator('.handbook-app-card').first.get_by_role('button',name='App öffnen').click()
            expect(page.locator('.editor-pane.active[data-type="App"] table').first).to_be_visible()
            page.locator('.editor-pane.active').get_by_role('button',name='FJ@nice-Quelltext').click()
            assert page.locator('.editor-pane.active textarea').input_value().startswith('let(')
            for i in range(1,18):
                page.goto(f'{url}?handbook-app={i}')
                app=page.locator('.editor-pane.active[data-type="App"]')
                expect(app.locator('[data-app="status"]')).to_have_text('',timeout=20000)
                expect(app.locator('table').first).to_be_visible()
                original=app.locator('table').first.inner_text()
                handbook=app.get_by_role('link',name='Kapitel im Handbuch')
                assert handbook.get_attribute('href').endswith(f'#part-{i}')
                action='Ein Schritt' if i==16 else 'Nächster Wert'
                app.get_by_role('button',name=action).click()
                expect(app.locator('table').first).not_to_have_text(original,timeout=20000)
                expect(app.locator('[data-app="status"]')).to_have_text('',timeout=20000)
                if i==12:
                    app.get_by_label('query').fill('<img src=x onerror=alert(1)>')
                    app.get_by_label('query').dispatch_event('change')
                    expect(app.get_by_text('<img src=x onerror=alert(1)>')).to_be_visible()
                    assert app.locator('img').count()==0
                app.get_by_role('button',name='FJ@nice-Quelltext').click()
                editor=page.locator('.editor-pane.active textarea')
                assert editor.input_value().startswith('let(')
                assert editor.input_value()==(root/f'handbook/examples/apps/{i:02}.fjnice').read_text()
            assert not errors,errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
print('17 Handbook apps, gallery, source links and safe text rendering checked in Chromium')
