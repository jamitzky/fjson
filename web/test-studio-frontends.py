"""S1: deterministic, offline browser smoke tests for the three source frontends.

Execute after the CI standalone build / dist assembly; no external resources.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import shutil
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "dist/web/fjson-studio.html"
assert SOURCE.is_file(), "Build and assemble dist/web/fjson-studio.html first"

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    path = Path(tmp) / "fjson-studio.html"
    shutil.copyfile(SOURCE, path)
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    context = browser.new_context(offline=True, viewport={"width": 1280, "height": 800})
    page = context.new_page()
    exceptions, network = [], []
    page.on("pageerror", lambda e: exceptions.append(str(e)))
    context.on("request", lambda r: network.append(r.url) if r.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
    page.goto(path.as_uri(), wait_until="load")
    output = page.locator("#output .output-value").last

    def execute(source):
        editor = page.locator(".editor-pane.active textarea")
        expect(editor).to_be_visible()
        editor.fill(source)
        page.locator("#run").click()
        return editor

    # Initial FJSON editor, then both text-based language frontends.
    execute('["@plus",20,22]')
    expect(output).to_have_text("42")

    def create(kind):
        page.locator("#new-menu-button").click()
        page.locator("#" + kind).click()

    create("new-nice")
    execute("20+22")
    expect(output).to_have_text("42")

    create("new-script")
    expect(page.locator(".tab-slot.active")).to_have_attribute("data-type", "fjscript")
    execute("let x = 20; x = x + 22; x;")
    expect(output).to_have_text("42")
    execute("const x = 1; x = 2;")
    expect(output).to_contain_text("SyntaxError")
    execute("let total = 0; for (i of range(5)) { total = total + i; } total;")
    expect(output).to_have_text("10")

    # Workspaces must retain distinct tab types and values across switching.
    for tab_type, code, expected in [
        ("fjson", '["@plus",20,22]', "42"),
        ("fjnice", "20+22", "42"),
        ("fjscript", "let total = 0; for (i of range(5)) { total = total + i; } total;", "10"),
    ]:
        tabs = page.locator('.tab-slot[data-type="' + tab_type + '"]')
        expect(tabs).not_to_have_count(0)
        tabs.last.locator(".tab-select").click()
        expect(page.locator(".editor-pane.active textarea")).to_have_value(code)
        page.locator("#run").click()
        expect(output).to_have_text(expected)

    assert not network, f"Unexpected offline network requests: {network}"
    assert not exceptions, f"Uncaught browser errors: {exceptions}"
    context.close()
    browser.close()

print("S1 frontends: FJSON, FJ@nice, FJScript and offline tab switching passed")
