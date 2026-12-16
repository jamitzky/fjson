# FJSON Studio 0.5.1 — 16 December 2026

This is a **standalone FJSON Studio release**, independently versioned from the Python package (`fjson-lang` 1.0.1). The **FJSON language Core stays frozen at 0.3**.

## Fix in 0.5.1

- Corrected the initial FJScript tab to use `for (i of range(10))` instead of `for (i in range(10))`. In FJScript, `of` iterates values while `in` iterates keys, like JavaScript. The example computes the sum of squares 0–9, **285**.
- Added a regression test that checks the default source and evaluates the example.

## What Studio 0.5 brings

- FJSON / FJ@nice / FJScript editors with shared compilation and formatting; flexible upper/lower tabs, Results, Info and HTML.
- OPFS workspace File Explorer, file operations and explicit manual Session Recovery.
- App Manager and Handbook Apps with inspected source and isolated App Worker execution.
- J scientific demos for 2D diffusion and 1D Diffusion, Burgers and KdV; interpreter and WASM backends, experimental WebGPU.
- Local LLM console/inspector and Agent panel; GPU LLM inference remains experimental/incomplete.
- Refactored Studio services, new [IDE Programming Handbook](https://github.com/jamitzky/fjson/blob/main/ide_programming_handbook.md) and [implementation plan](https://github.com/jamitzky/fjson/blob/main/PLAN.md).

## Downloads and verification

- **FJ-Studio.html:** self-contained, offline-capable Studio; open locally in Chromium/Chrome. Some features such as OPFS depend on secure origin/browser permissions.
- **LICENSE.txt:** GPL-3.0-only terms.
- **SHA256SUMS:** checksums for the above files. Verify with `sha256sum -c SHA256SUMS`.

This release does **not** publish or modify the PyPI package, and does not change Core 0.3.

[User handbook](https://jamitzky.github.io/fjson/handbook/) · [Source code](https://github.com/jamitzky/fjson)
