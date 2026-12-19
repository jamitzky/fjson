# Agent SQLite resources

Enable **Real resources** in the Agent panel. For a self-contained example, use this policy:

```json
{
  "readPaths": [],
  "createPaths": [],
  "urls": [],
  "maxBytes": 16384,
  "maxCalls": 8,
  "sqlite": {
    "setupSql": "CREATE TABLE measurements(sensor TEXT, value REAL); INSERT INTO measurements VALUES ('A', 2.5), ('B', 4.0);",
    "queries": {
      "by_sensor": "SELECT value FROM measurements WHERE sensor = ?"
    },
    "maxRows": 100
  }
}
```

Ask the agent to call `resource_call` with `{"operation":"sqlite_query","query":"by_sensor","params":["A"]}`. The user can describe parameter meanings in the prompt. Query SQL and setup SQL remain on the host. Results and query names are shared with the configured model endpoint.

For an existing database, upload a checkpointed `.db`, `.sqlite` or `.sqlite3` file through the Workspace explorer. Replace `setupSql` with `"databasePath": "data.db"`. The file must be at most 4 MiB. WAL sidecar files are not loaded. A fresh in-memory snapshot is opened for each query, and writes are never persisted.

Only configured SELECT/WITH statements are accepted, with SQLite query_only enabled. One statement is allowed per query. Parameters are bound as values. Row and UTF-8 response limits reject oversized results. A disposable Worker has a five-second timeout. BLOB results are unsupported. SQL setup is trusted user configuration. This capability gate does not prove information-flow safety or establish Lean verification.

The optional sql.js 1.13.0 runtime is MIT licensed. Its license is in `vendor/sqljs-LICENSE.txt`. SQLite is public domain.

## Load the optional runtime

In Agent → Real resources, choose **Load SQLite from website** to explicitly
download the runtime. In an offline standalone session, select a local
`sqljs.mjs` using the file input instead. The file is available in the
repository at `studio/vendor/sqljs.mjs`, or in the published site at
`web/optional/sqljs.mjs` after the standalone build. Save it before going
offline. Loading is session-local and does not grant query permissions.

Both paths verify the pinned SHA-256 before creating any worker. Web Crypto
requires a secure context, including supported local file contexts. A failed
verification leaves the runtime unavailable. The base HTML makes no SQLite
network request on startup. Rebuild with `node web/build-standalone.mjs` to
produce the separate site asset and verify the pinned hash.
