// SPDX-License-Identifier: GPL-3.0-only
// S3b: editor highlight/line-count sync with injected trusted renderers.

export function editorLineCountText(source) {
  const lines = source.value.split(/\r\n|\n|\r/).length;
  const currentLine = source.value.slice(0, source.selectionStart ?? 0)
    .split(/\r\n|\n|\r/).length;
  return 'Zeile ' + currentLine + ' · ' + lines +
    (lines === 1 ? ' Zeile' : ' Zeilen');
}

export function createEditorRefreshController({ lineCount, colorize, isActive }) {
  function updateLineCount(source) {
    lineCount.textContent = editorLineCountText(source);
  }

  function updateCode(tab) {
    const view = tab?.view;
    if (!view?.source) return;
    view.highlight.innerHTML = colorize(view.source.value, tab.language === 'nice' || tab.language === 'fjr');
    view.highlight.scrollTop = view.source.scrollTop;
    view.highlight.scrollLeft = view.source.scrollLeft;
    if (isActive(tab)) updateLineCount(view.source);
  }

  return Object.freeze({ updateLineCount, updateCode });
}
