# Local FJSON app packages

Open **Apps → App Manager**, select a .fjpkg file, inspect the source and
choose **Install reviewed package**. Import never makes a network request.
The counter example is in examples/packages/counter.fjpkg.

Package format 1 is UTF-8 JSON with format "fjson.extension", version 1,
a schema-version-1 manifest, and a files object containing the base64
encoding of the single .fjapp entry. The manifest records its SHA-256.
Only capability-free, dependency-free apps are supported. A hash checks
integrity against the manifest and does not authenticate the publisher.

Create a package from a .fjapp document with

    node scripts/make-fjpackage.mjs input.fjapp id 1.0.0 output.fjpkg

The document's app ID and version must match the manifest at installation.
The command refuses to overwrite an existing output file. Installed packages
are stored with their app in OPFS when available. Export the package for a
backup. Editing and registering a user app creates an ordinary user app.


## Online catalog

Load the catalog in App Manager, then choose Download for review on an entry.
Each action makes a network request. Installation still requires confirmation.
The index hash is pinned in catalog-pin.mjs; packages are checked against the
index. Installed entries are marked Internet geladen and can run offline.

Edit examples/packages/catalog.json and run node scripts/build-extension-catalog.mjs.
Commit the generated pin, index and package assets. Keep historical assets
so previously distributed Studio builds can still fetch their pinned catalog.
CI verifies generated files with --check. The pin authenticates the index
relative to the Studio build; trust in the build itself is still required.
