// SPDX-License-Identifier: GPL-3.0-only
// S3b: the trusted Studio renders user-defined interpreter bindings.
// Keep values in the interpreter; this view receives a read-only snapshot
// and uses textContent exclusively, never evaluates or injects HTML.

export function definitionEntries(values, builtinBindings) {
  return [...values].filter(([name,value]) =>
    !builtinBindings.has(name) || builtinBindings.get(name) !== value
  ).sort(([a],[b]) => a.localeCompare(b));
}

export function definitionPreview(value, { Closure, LogicVar, Goal }) {
  let summary;
  if (value instanceof Closure) summary = '(' + value.names.join(', ') + ') → …';
  else if (value instanceof LogicVar) summary = '!' + value.name;
  else if (value instanceof Goal) summary = 'Goal';
  else if (value && typeof value === 'object')
    summary = Array.isArray(value) ? 'Array [' + value.length + ']' : 'Objekt';
  else summary = String(value);
  return summary.length > 160 ? summary.slice(0,157) + '…' : summary;
}

export function createDefinitionsController({ list, count, createElement, types }) {
  function render(values, builtinBindings) {
    list.replaceChildren();
    const entries = definitionEntries(values, builtinBindings);
    count.textContent = String(entries.length);
    if (!entries.length) {
      const empty = createElement('p');
      empty.className = 'empty-output';
      empty.textContent = 'Noch keine globalen Definitionen.';
      list.append(empty);
      return;
    }
    for (const [name,value] of entries) {
      const row = createElement('div');
      row.className = 'definition-row';
      row.dataset.name = name;
      const key = createElement('code');
      key.textContent = name;
      const preview = createElement('span');
      preview.textContent = definitionPreview(value,types);
      row.append(key,preview);
      list.append(row);
    }
  }
  return Object.freeze({render});
}
