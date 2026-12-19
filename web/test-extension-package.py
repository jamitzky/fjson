"""Check explicit local package import in modular and standalone Studio."""
import functools
import http.server
import json
import os
import pathlib
import re
import threading
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1]
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root))
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
try:
    with sync_playwright() as pw:
        options = {"headless": True}
        if os.environ.get("CHROMIUM_EXECUTABLE"):
            options["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
        browser = pw.chromium.launch(**options)
        online = browser.new_context()
        page = online.new_page()
        requests = []
        page.on("request", lambda request: requests.append(request.url))
        page.goto(f"http://127.0.0.1:{server.server_port}/web/index.html")
        page.locator("#apps-menu-button").click()
        page.locator("#app-app-manager").click()
        assert not any("/catalog/" in url for url in requests)
        page.get_by_role("button", name="Load online catalog").click()
        page.get_by_text("Verified catalog", exact=False).wait_for()
        assert not any(".fjpkg" in url for url in requests)
        page.get_by_role("button", name="Download for review").first.click()
        page.get_by_text("Internet geladen", exact=False).wait_for()
        page.get_by_role("button", name="Install reviewed package").click()
        page.get_by_text("Counter · 1.0.0 · OPFS · Internet geladen", exact=True).wait_for()
        page.reload()
        page.locator("#apps-menu-button").click()
        page.locator("#app-app-manager").click()
        page.get_by_text("Counter · 1.0.0 · OPFS · Internet geladen", exact=True).wait_for()
        online.close()
        for offline in (False, True):
            context = browser.new_context()
            page = context.new_page()
            requests = []
            page.on("request", lambda request: requests.append(request.url))
            page.goto((root / "web/fjson-studio.html").as_uri() if offline else
                      f"http://127.0.0.1:{server.server_port}/web/index.html")
            page.locator("#apps-menu-button").click()
            page.locator("#app-app-manager").click()
            file = page.get_by_label("Select local FJSON package")
            install = page.get_by_role("button", name="Install reviewed package")
            assert install.is_disabled()
            assert not any("/catalog/" in url for url in requests)
            bad = json.loads((root / "examples/packages/counter.fjpkg").read_text())
            bad["manifest"]["files"]["counter.fjapp"] = "0" * 64
            file.set_input_files({"name": "bad.fjpkg", "mimeType": "application/json",
                                  "buffer": json.dumps(bad).encode()})
            page.get_by_text("Package rejected:", exact=False).wait_for()
            assert install.is_disabled()
            file.set_input_files(str(root / "examples/packages/counter.fjpkg"))
            page.get_by_text("Review the source before installing.").wait_for()
            page.get_by_text("Review source", exact=True).click()
            install.click()
            page.get_by_text(re.compile(r"^Installed (in OPFS|for this session only)\.$")).wait_for()
            page.locator("#apps-menu-button").click()
            page.locator('#user-apps [data-app-id="counter"]').click()
            page.get_by_role("button", name="Increment").click()
            if offline:
                assert not any(url.startswith(("http:", "https:")) for url in requests), requests
            else:
                page.reload()
                page.locator("#apps-menu-button").click()
                page.locator('#user-apps [data-app-id="counter"]').wait_for()
            context.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
print("Local extension import tests passed")
