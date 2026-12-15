// SPDX-License-Identifier: GPL-3.0-only
// S3b: result output view. Kept in the trusted UI layer, never exposed to Apps.
// DOM nodes are created as text, not from untrusted HTML.
export function createResultsController({ output, outputCount, createElement }) {
  let entries = 0;

  function append(tab, result, failed = false) {
    if (entries === 0) output.replaceChildren();
    const entry = createElement('div');
    entry.className = failed ? 'output-entry error' : 'output-entry';
    const label = createElement('div');
    label.className = 'output-label';
    label.textContent = tab.label + (tab.binding ? ' · ' + tab.binding : '') +
      (failed ? ' · Fehler' : ' · Ergebnis');
    const value = createElement('pre');
    value.className = 'output-value';
    value.textContent = result;
    entry.append(label, value);
    output.append(entry);
    entries++;
    outputCount.textContent = entries + (entries === 1 ? ' Eintrag' : ' Einträge');
    output.scrollTop = output.scrollHeight;
  }

  function clear() {
    output.replaceChildren();
    const empty = createElement('p');
    empty.className = 'empty-output';
    empty.textContent = 'Ausführen zeigt Ergebnisse und Fehler hier an.';
    output.append(empty);
    entries = 0;
    outputCount.textContent = '0 Einträge';
  }

  return Object.freeze({ append, clear, count: () => entries });
}
