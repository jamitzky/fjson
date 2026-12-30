// SPDX-License-Identifier: GPL-3.0-only
// S3b: lower Results / Info / HTML DOM controller.
// Constructed only by trusted Studio UI, never exposed to untrusted Apps.

export function createLowerPaneController({ byId, computeSelection, onSelect }) {
  const panelIds = Object.freeze({results:'output-pane',info:'definitions-pane',html:'html-pane',terminal:'terminal-pane'});
  let dragged = null;

  function names() {
    return [...byId('lower-tabs').children]
      .map(button => button.id.replace('lower-', ''))
      .filter(name => Object.hasOwn(panelIds, name));
  }

  function select(name, paneCount) {
    const ordered = names();
    const layout = computeSelection(ordered, name, paneCount);
    const selected = layout.selected;
    onSelect(selected);
    byId('results-grid').style.setProperty('--lower-pane-count', String(layout.count));
    let column = 0;
    for (const key of ordered) {
      const pane = byId(panelIds[key]);
      pane.hidden = !layout.visible.includes(key);
      if (!pane.hidden) {
        pane.style.gridColumn = String(++column);
        pane.style.gridRow = '2';
      }
      const button = byId('lower-' + key);
      button.setAttribute('aria-selected', String(key === selected));
      button.tabIndex = key === selected ? 0 : -1;
    }
    return selected;
  }

  function bind(paneCount) {
    for (const name of ['results', 'info', 'html', 'terminal']) {
      const button = byId('lower-' + name);
      if (!button) continue;
      button.addEventListener('click', () => select(name, paneCount()));
      button.addEventListener('keydown', event => {
        const ordered = names(), i = ordered.indexOf(name);
        let next;
        if (event.key === 'ArrowRight') next = ordered[(i + 1) % ordered.length];
        else if (event.key === 'ArrowLeft') next = ordered[(i + ordered.length - 1) % ordered.length];
        else if (event.key === 'Home') next = ordered[0];
        else if (event.key === 'End') next = ordered.at(-1);
        else return;
        event.preventDefault();
        select(next, paneCount());
        byId('lower-' + next).focus?.();
      });
      button.draggable = true;
      button.addEventListener('dragstart', event => {
        dragged = name;
        event.dataTransfer?.setData('text/plain', name);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
        button.classList.add('dragging');
      });
      button.addEventListener('dragend', () => {
        dragged = null;
        button.classList.remove('dragging');
      });
      button.addEventListener('dragover', event => {
        if (dragged && dragged !== name) event.preventDefault();
      });
      button.addEventListener('drop', event => {
        event.preventDefault();
        const from = byId('lower-' + (dragged ?? event.dataTransfer?.getData('text/plain')));
        if (!from || from === button) return;
        const rect = button.getBoundingClientRect();
        byId('lower-tabs').insertBefore(
          from, event.clientX < rect.left + rect.width / 2 ? button : button.nextSibling
        );
        // Preserve the currently selected tab when the strip is rearranged.
        const selected = names().find(key => byId('lower-' + key).getAttribute('aria-selected') === 'true');
        select(selected ?? name, paneCount());
      });
    }
  }

  return Object.freeze({ select, bind, names });
}
