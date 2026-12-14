// SPDX-License-Identifier: GPL-3.0-only
// S3b: host-side DOM controller. Only the trusted Studio creates it.
// Never expose this controller to FJSON, untrusted Apps or Worker messages.

export function wireVerticalSplitter(handle, read, move) {
  let dragState = null;
  handle.addEventListener('pointerdown', event => {
    dragState = { x: event.clientX, initial: read() };
    handle.setPointerCapture?.(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (dragState) move(event.clientX - dragState.x, dragState.initial);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    handle.addEventListener(type, () => { dragState = null; });
  }
  handle.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 24 : -24, read());
    }
  });
}

export function createUpperSplitterController({ grid, createElement, readWeights, resizePair, applyWidths }) {
  let splitters = [];
  let splitKey = '';

  function refresh(visibleTabs) {
    const key = visibleTabs.map(tab => tab.id).join(',');
    if (key !== splitKey) {
      splitKey = key;
      for (const handle of splitters) handle.remove();
      splitters = [];
      visibleTabs.forEach((tab, index) => {
        tab.view.pane.style.setProperty('grid-column', String(index * 2 + 1));
        tab.view.pane.style.setProperty('grid-row', '1');
        if (index === visibleTabs.length - 1) return;
        const handle = createElement('div');
        handle.className = 'vertical-splitter';
        handle.setAttribute('role', 'separator');
        handle.setAttribute('aria-orientation', 'vertical');
        handle.setAttribute('aria-label', 'Resize upper windows ' + (index + 1) + ' / ' + (index + 2));
        handle.tabIndex = 0;
        handle.style.setProperty('grid-column', String(index * 2 + 2));
        handle.style.setProperty('grid-row', '1');
        handle.append(createElement('span'));
        grid.append(handle);
        splitters.push(handle);
        wireVerticalSplitter(handle, () => readWeights(visibleTabs.length), (delta, initial) => resizePair(index, delta, initial));
      });
    }
    applyWidths();
  }

  return Object.freeze({ refresh });
}
