// SPDX-License-Identifier: GPL-3.0-only
// S3a: trusted-UI-only command registry. Do not pass an instance to
// untrusted app view/update functions, Worker messages or FJSON bindings.
// The module exports only a factory, never the application's command table.

const validId = id => typeof id === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(id);

export function createStudioCommandRegistry() {
  const commands = new Map();

  function register(id, handler, options = {}) {
    if (!validId(id)) throw new TypeError('Invalid Studio command ID');
    if (typeof handler !== 'function') throw new TypeError('Studio command handler must be a function');
    if (commands.has(id)) throw new Error('Duplicate Studio command: ' + id);
    if (options.before !== undefined && typeof options.before !== 'function')
      throw new TypeError('Studio command before hook must be a function');
    commands.set(id, { handler, before: options.before });
  }

  function bindClick(id, element) {
    if (!commands.has(id)) throw new RangeError('Unknown Studio command: ' + id);
    if (element == null) return false; // Optional legacy toolbar controls.
    if (typeof element.addEventListener !== 'function')
      throw new TypeError('Command target must support addEventListener');
    // No command object, dispatch function or handler is exposed to the DOM.
    // The returned callback is only held as a browser event listener.
    element.addEventListener('click', () => {
      const command = commands.get(id);
      command.before?.();
      command.handler();
    });
    return true;
  }

  return Object.freeze({
    register,
    bindClick,
    list: () => [...commands.keys()]
  });
}
