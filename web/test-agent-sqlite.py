"""Exercise the actual SQLite worker in modular and offline Studio."""
import base64
import functools
import http.server
import os
import pathlib
import sqlite3
import tempfile
import threading
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1]
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root))
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
try:
    with tempfile.TemporaryDirectory() as tmp:
        path = pathlib.Path(tmp) / "data.db"
        db = sqlite3.connect(path)
        db.executescript("CREATE TABLE t(x INTEGER); INSERT INTO t VALUES (7),(9);")
        db.close()
        data = base64.b64encode(path.read_bytes()).decode()
        runtime = base64.b64encode((root / "studio/vendor/sqljs.mjs").read_bytes()).decode()
        with sync_playwright() as pw:
            options = {"headless": True}
            if os.environ.get("CHROMIUM_EXECUTABLE"):
                options["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
            browser = pw.chromium.launch(**options)
            for offline in (False, True):
                page = browser.new_page()
                requests = []
                page.on("request", lambda request: requests.append(request.url))
                page.goto((root / "web/fjson-studio.html").as_uri() if offline else
                          f"http://127.0.0.1:{server.server_port}/web/index.html")
                result = page.evaluate("""async ({offline,data,runtime}) => {
                  const api = offline ? {createSqliteQuery,loadSqliteRuntime,sqliteRuntimeReady} :
                    await import('../studio/sqlite-resource.mjs');
                  const policy={databasePath:'data.db',queries:{above:'SELECT x FROM t WHERE x > ? ORDER BY x'}};
                  let unloaded=false;try{api.createSqliteQuery(policy)}catch{unloaded=true}
                  let corrupt=false;try{await api.loadSqliteRuntime(new Uint8Array([1]))}catch{corrupt=true}
                  await api.loadSqliteRuntime(Uint8Array.from(atob(runtime),c=>c.charCodeAt(0)));
                  const query = api.createSqliteQuery(policy,
                    {readDatabase:async()=>Uint8Array.from(atob(data),c=>c.charCodeAt(0))});
                  const result = await query('above',[7],1024);
                  let denied=false;try{await query('other',[],1024)}catch{denied=true}
                  return {result,denied,unloaded,corrupt,ready:api.sqliteRuntimeReady()};
                }""", {"offline": offline, "data": data, "runtime": runtime})
                assert result == {"result": {"columns": ["x"], "rows": [[9]]}, "denied": True,
                                  "unloaded": True, "corrupt": True, "ready": True}, result
                if offline:
                    assert not any(url.startswith(("http:", "https:")) for url in requests), requests
                page.close()
            browser.close()
finally:
    server.shutdown()
    server.server_close()
print("SQLite modular and offline browser tests passed")
