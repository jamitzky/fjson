// SPDX-License-Identifier: GPL-3.0-only
// S3b: source-editor DOM is trusted UI, not an FJSON runtime capability.
// Dependencies stay in the Studio host and are never exported to user Apps.
export function createSourceEditorView({
  tab, pane, view, createElement, makeDialectControls,
  updateCode, focusTab, renderTabs, runActive, saveActive, niceCompletions
}) {
  const wrap = createElement('div'); wrap.className = 'editor-wrap';
  const highlight = createElement('pre'); highlight.className = 'highlight';
  highlight.setAttribute('aria-hidden','true');
  const source = createElement('textarea'); source.spellcheck = false;
  source.setAttribute('autocapitalize','off');
  source.setAttribute('autocomplete','off');
  source.setAttribute('autocorrect','off');
  source.setAttribute('aria-label',tab.label);
  source.value = tab.content;
  Object.assign(view,{source,highlight});
  wrap.append(highlight,source); pane.append(wrap);
  // Preserve editor as pane.children[1] for layout/accessibility contracts.
  if(tab.kind === 'code' && tab.language === 'nice') makeDialectControls(tab,pane,view);
  source.addEventListener('input',()=>{
    focusTab(tab);
    tab.content = source.value;
    tab.dirty = true;
    updateCode(tab);
    renderTabs();
  });
  for (const event of ['scroll','click','keyup'])
    source.addEventListener(event,()=>updateCode(tab));
  source.addEventListener('keydown',event=>{
    if(tab.language === 'nice' && event.key === 'Tab' && !event.shiftKey &&
       !event.ctrlKey && !event.altKey && !event.metaKey &&
       source.selectionStart === source.selectionEnd) {
      const end=source.selectionStart;
      const match=/\\([a-z]+)$/.exec(source.value.slice(0,end));
      if(match && niceCompletions.has(match[1])) {
        event.preventDefault();
        source.setRangeText(niceCompletions.get(match[1]),end-match[0].length,end,'end');
        source.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
    }
    if((event.ctrlKey||event.metaKey) && event.key === 'Enter') {
      event.preventDefault();focusTab(tab);runActive();
    } else if((event.ctrlKey||event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();focusTab(tab);saveActive();
    }
  });
  updateCode(tab);
  return view;
}
