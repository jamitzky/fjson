"""S1: compare modular Studio with the truly offline standalone distribution."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import os
import shutil
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "dist/web/fjson-studio.html"
assert SOURCE.is_file(), "Build and assemble dist/web/fjson-studio.html first"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


def run_suite(context, url, *, offline):
    page = context.new_page()
    exceptions, network = [], []
    page.on("pageerror", lambda e: exceptions.append(str(e)))
    origin = url.split("/web/")[0] if not offline else None
    page.on("request", lambda r: network.append(r.url) if r.url.startswith(("http:", "https:", "ws:", "wss:")) and (offline or not r.url.startswith(origin)) else None)
    page.goto(url, wait_until="load")
    output = page.locator("#output .output-value").last

    def execute(source):
        editor = page.locator(".editor-pane.active textarea")
        expect(editor).to_be_visible()
        editor.fill(source)
        page.locator("#run").click()

    execute('["@plus",20,22]')
    expect(output).to_have_text("42")

    def create(kind):
        page.locator("#new-menu-button").click()
        page.locator("#" + kind).click()

    create("new-nice")
    execute("20+22")
    expect(output).to_have_text("42")

    create("new-script")
    expect(page.locator(".tab-slot.active")).to_have_attribute("data-type", "fjs")
    execute("let x = 20; x = x + 22; x;")
    expect(output).to_have_text("42")
    execute("const x = 1; x = 2;")
    expect(output).to_contain_text("SyntaxError")
    execute("let total = 0; for (i of range(5)) { total = total + i; } total;")
    expect(output).to_have_text("10")

    create("new-fjr")
    expect(page.locator(".tab-slot.active")).to_have_attribute("data-type", "fjr")
    execute("2 + 3 * 4")
    expect(output).to_have_text("14")
    page.locator("#format-menu-button").click()
    page.locator("#to-fjson").click()
    expect(page.locator(".tab-slot.active")).to_have_attribute("data-type", "fjson")
    page.locator("#run").click()
    expect(output).to_have_text("14")
    page.locator('.tab-slot[data-type="fjr"] .tab-select').last.click()
    page.locator("#format-menu-button").click()
    page.locator("#to-nice").click()
    expect(page.locator(".tab-slot.active")).to_have_attribute("data-type", "fjnice")
    page.locator("#run").click()
    expect(output).to_have_text("14")
    page.locator('.tab-slot[data-type="fjr"] .tab-select').last.click()
    execute("x <- 2; x + 3")
    expect(output).to_have_text("5")
    execute("2 + 3 * 4")

    results = []
    for tab_type, code, expected in [
        ("fjson", '["@plus",20,22]', "42"),
        ("fjnice", "20+22", "42"),
        ("fjs", "let total = 0; for (i of range(5)) { total = total + i; } total;", "10"),
        ("fjr", "2 + 3 * 4", "14"),
    ]:
        tabs = page.locator('.tab-slot[data-type="' + tab_type + '"]')
        expect(tabs).not_to_have_count(0)
        (tabs.first if tab_type in ("fjson", "fjnice") else tabs.last).locator(".tab-select").click()
        expect(page.locator(".editor-pane.active textarea")).to_have_value(code)
        page.locator("#run").click()
        expect(output).to_have_text(expected)
        results.append(output.inner_text())

    # Install the same local package in each edition without network access.
    # Check identical deterministic SVG output and safe restart.
    page.locator("#apps-menu-button").click()
    page.locator("#app-app-manager").click()
    manager = page.locator('.editor-pane.active[data-type="App"]')
    manager.get_by_label("Select local FJSON package").set_input_files(str(ROOT / "examples/packages/lorenz.fjpkg"))
    expect(manager.get_by_text("Review the source before installing.")).to_be_visible()
    manager.get_by_role("button", name="Install reviewed package").click()
    expect(manager.get_by_text("Lorenz Explorer · 1.0.0", exact=False)).to_be_visible()
    page.locator("#apps-menu-button").click()
    page.locator('#user-apps [data-app-id="lorenz-explorer"]').click()
    lab = page.locator('.editor-pane.active[data-type="App"]')
    line = lab.locator("svg[data-app-plot] polyline")
    expect(line).to_be_visible()
    points_before = line.get_attribute("points")
    assert len(points_before.split()) == 100
    lab.get_by_role("button", name="Restart app", exact=True).click()
    expect(line).to_have_attribute("points", points_before)
    results.append(points_before)

    assert not network, f"Unexpected network requests for {url}: {network}"
    assert not exceptions, f"Uncaught browser errors for {url}: {exceptions}"
    page.close()
    return results


with TemporaryDirectory() as tmp, sync_playwright() as pw:
    path = Path(tmp) / "fjson-studio.html"
    shutil.copyfile(SOURCE, path)
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    offline_context = browser.new_context(offline=True, viewport={"width": 1280, "height": 800})
    offline_results = run_suite(offline_context, path.as_uri(), offline=True)
    offline_context.close()

    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        modular_context = browser.new_context(viewport={"width": 1280, "height": 800})
        modular_results = run_suite(modular_context, f"http://127.0.0.1:{server.server_port}/web/index.html", offline=False)
        modular_context.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    assert modular_results == offline_results, (modular_results, offline_results)
    browser.close()

print("S1 parity: FJSON, FJ@nice, FJScript, fjR, conversions, tab switching and offline/modular execution passed")
