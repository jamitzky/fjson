// SPDX-License-Identifier: GPL-3.0-only
// S3b: pure layout geometry. All DOM, persistence and pointer capture stay in
// the trusted Studio shell. No change to FJSON Core 0.3.

export function lowerPaneSelection(names, selected, requestedCount) {
  const name = names.includes(selected) ? selected : (names[0] ?? 'results');
  const count = Math.max(1, Math.min(names.length, requestedCount));
  const index = names.indexOf(name);
  const start = Math.min(index, names.length - count);
  return { selected: name, count, visible: names.slice(start, start + count) };
}

export function clampPaneCount(value, max) {
  return Math.max(1, Math.min(max, Math.trunc(Number(value) || 1)));
}

export function paneColumns(count, weights) {
  const values = weights ?? Array.from({length: count}, () => 1 / count);
  const columns = [];
  for (let i = 0; i < count; i++) {
    if (i) columns.push('7px');
    columns.push('minmax(0,' + values[i] + 'fr)');
  }
  return columns.join(' ') || 'minmax(0,1fr)';
}

export function resizedPaneWeights(count, index, delta, gridWidth, initial) {
  const width = gridWidth - 7 * (count - 1);
  if (width <= 0 || index < 0 || index >= count - 1) return null;
  const weights = (initial ?? Array.from({length: count}, () => 1 / count)).slice();
  const total = weights[index] + weights[index + 1];
  const min = Math.min(140 / width, total / 2);
  const next = Math.max(min, Math.min(total - min, weights[index] + delta / width));
  weights[index] = next;
  weights[index + 1] = total - next;
  return weights;
}
