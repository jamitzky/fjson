// SPDX-License-Identifier: GPL-3.0-only
// S3a: pure Studio tab selectors; no DOM, host capabilities, mutation or state ownership.
export function tabType(tab) {
  if (tab.fileType) return tab.fileType;
  return tab.kind === 'app' ? 'App'
    : tab.kind === 'agent' ? 'Agent'
    : tab.kind === 'llm' ? 'LLM'
    : tab.kind === 'docs' ? 'Reference'
    : tab.kind === 'data' ? 'json-data'
    : tab.language === 'extend' ? 'fjson@extend'
    : tab.language === 'nice' ? 'fjnice'
    : tab.language === 'script' ? 'fjscript'
    : tab.language === 'fjr' ? 'fjr'
    : 'fjson';
}

export function paneCapacityForWidth(width, upperPaneLimit) {
  const available = width || 390;
  const max = Math.max(1, Math.floor(available / 220));
  return Math.min(max, upperPaneLimit);
}

export function describeDataBindings(tabs) {
  return tabs.filter(tab => tab.kind === 'data')
    .map(tab => tab.binding).join(', ') || 'Keine Daten-Tabs';
}
