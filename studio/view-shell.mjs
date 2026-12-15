// SPDX-License-Identifier: GPL-3.0-only
// S3b: trusted Studio tab-view shell and dispatch. The host injects renderers;
// untrusted app code never receives the renderer map or a command dispatcher.
export function createTabViewShell(tab, {createElement, tabType, focusTab}) {
  const pane = createElement('section');
  pane.className = 'editor-pane';
  pane.dataset.tabId = String(tab.id);
  pane.dataset.type = tabType(tab);
  const header = createElement('div'); header.className = 'pane-header';
  const title = createElement('strong'); title.className = 'editor-title';
  const hint = createElement('span'); hint.className = 'editor-hint';
  header.append(title,hint); pane.append(header);
  const view = {pane,title,hint};
  tab.view = view;
  pane.addEventListener('focusin',()=>focusTab(tab));
  pane.addEventListener('pointerdown',()=>focusTab(tab));
  return view;
}

export function renderSpecialTabView(tab, pane, handlers) {
  if (tab.kind === 'app') {
    const id = tab.app.id;
    if (id === 'workspace') handlers.workspace(tab,pane);
    else if (id === 'app-manager') handlers.appManager(tab,pane);
    else if (id === 'handbook-gallery') handlers.handbookGallery(tab,pane);
    else if (id === 'j-diffusion-lab') handlers.jDiffusion(tab,pane);
    else if (id.startsWith('j-pde-')) handlers.jPde(tab,pane,id.slice(6));
    else if (tab.app.user || tab.app.declarative) handlers.userApp(tab,pane);
    else handlers.fjsonApp(tab,pane);
    if (id !== 'function-explorer' && tab.app.source)
      pane.append(handlers.appSource(tab.app.source,tab.app.language));
    return true;
  }
  if (tab.kind === 'agent') { handlers.agent(tab,pane); return true; }
  if (tab.kind === 'llm') { handlers.llm(tab,pane); return true; }
  return false;
}
