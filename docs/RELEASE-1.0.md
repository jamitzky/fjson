# FJSON 1.0 release checklist

This is a release **preparation**. Do not tag until all checks pass and PyPI Trusted Publishing is configured.

## Deliverables
- GitHub Release attachment `FJ-Studio.html` (offline single-file Studio).
- GitHub Release Python wheel and source distribution, `LICENSE.txt`, and `SHA256SUMS`.
- PyPI distribution **fjson-lang 1.0.0**, installable via `python -m pip install fjson-lang==1.0.0`.

## Release procedure
1. Merge the preparation PR and ensure all existing main CI workflows are green.
2. Check that the name `fjson-lang` on PyPI is available to this project and that version 1.0.0 is not already published. A PyPI name cannot be claimed by an unrelated project.
3. In PyPI project settings, configure a Trusted Publisher for owner `jamitzky`, repository `fjson`, workflow `release.yml`, environment `pypi`. Create the corresponding GitHub Actions environment `pypi`; use approval rules if desired.
4. Trigger the release workflow manually to inspect build artifacts (manual dispatch **does not** publish).
5. Create and push annotated tag `v1.0.0` on the tested main commit; this publishes a GitHub Release and attempts PyPI publication.
6. Verify the GitHub Release files, checksums and installation in a clean environment: `python -m pip install fjson-lang==1.0.0`.
7. Verify that `FJ-Studio.html` works offline via `file://`, including interpreter, FJ@nice, file explorer and panels. CI release workflow does not yet include a real-browser smoke test; the existing Studio Pages workflow does.
8. Update release notes and record the tag, PyPI version and links in PLAN.md.

## Notes
- Python import remains `fjson`, even though the PyPI distribution is `fjson-lang`.\n- Python **distribution version 1.0.0** does not change the FJSON language core specification (0.3).
- There is currently one Python distribution named `fjson-lang`; do not advertise multiple separately published packages unless configured.
- The release workflow is intentionally tag-gated. Do not publish from unreviewed PR code.
- The HTML artifact is renamed to the requested `FJ-Studio.html`; existing `web/fjson-studio.html` and GitHub Pages routes remain unchanged.
