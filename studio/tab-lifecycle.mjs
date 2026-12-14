// SPDX-License-Identifier: GPL-3.0-only
// S3a: pure tab lifecycle decisions. UI owns DOM, disposals, state and security.
// Tab identity is by object reference, not label or filename.

export function prioritizeTab(recency, tab) {
  return tab ? [tab, ...recency.filter(item => item !== tab)] : recency;
}

export function visibleTabSelection(tabs, active, recency, capacity) {
  const count = Math.min(tabs.length, capacity);
  const wanted = new Set(
    [...new Set([active, ...recency, ...tabs].filter(tab => tab && tabs.includes(tab)))].slice(0, count)
  );
  return tabs.filter(tab => wanted.has(tab));
}

export function closeTabSelection(tabs, recency, active, tab) {
  const index = tabs.indexOf(tab);
  if (index < 0) return null;
  const remaining = tabs.filter(candidate => candidate !== tab);
  return {
    remaining,
    recency: recency.filter(candidate => candidate !== tab),
    nextActive: tab === active ? (remaining[Math.min(index, remaining.length - 1)] ?? null) : active,
    activeClosed: tab === active
  };
}

// Preserve existing HTML drag semantics: drop before/after target midpoint.
// This mutates the owned tabs array in place so the current UI references
// remain valid, and returns false for invalid or self drops.
export function reorderTab(tabs, draggedId, target, after) {
  const from = tabs.findIndex(tab => tab.id === draggedId);
  const to = tabs.indexOf(target);
  if (from < 0 || to < 0 || from === to) return false;
  let insert = to + (after ? 1 : 0);
  const [moved] = tabs.splice(from, 1);
  if (from < insert) insert--;
  tabs.splice(insert, 0, moved);
  return true;
}
