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
        with sync_playwright() as pw:
            options = {"headless": True}
            if os.environ.get("CHROMIUM_EXECUTABLE"):
                options["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
            browser = pw.chromium.launch(**options)
            for offline in (False, True):
                page = browser.new_page()
                page.goto((root / "web/fjson-studio.html").as_uri() if offline else
                          f"http://127.0.0.1:{server.server_port}/web/index.html")
                result = page.evaluate("""async ({offline,data}) => {
                  const create = offline ? createSqliteQuery :
                    (await import('../studio/sqlite-resource.mjs')).createSqliteQuery;
                  const query = create({databasePath:'data.db',
                    queries:{above:'SELECT x FROM t WHERE x > ? ORDER BY x'}},
                    {readDatabase:async()=>Uint8Array.from(atob(data),c=>c.charCodeAt(0))});
                  const result = await query('above',[7],1024);
                  let denied=false;try{await query('other',[],1024)}catch{denied=true}
                  return {result,denied};
                }""", {"offline": offline, "data": data})
                assert result == {"result": {"columns": ["x"], "rows": [[9]]}, "denied": True}, result
                page.close()
            browser.close()
finally:
    server.shutdown()
    server.server_close()
print("SQLite modular and offline browser tests passed")
