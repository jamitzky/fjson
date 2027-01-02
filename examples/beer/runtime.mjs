// Experimental bindings scoped to a fresh interpreter for this example.
import { Interpreter } from '../../js/fjson.mjs';
import { translateNice } from '../../studio/fjnice.mjs';

export function run(source, write = console.log, options = {}) {
  const vm = new Interpreter(options);
  vm.registerStudioNative('@str@dom', 1, String);
  vm.registerStudioNative('@concat@dom', null, (...parts) => parts.join(''));
  vm.registerStudioNative('@print@dom', null, (...parts) => {
    write(parts.join(''));
    return null;
  });
  vm.registerStudioNative('@iterate@dom', 3, (test, body, state) => {
    for (;;) {
      const active = vm.invoke(test, [state], 0);
      if (typeof active !== 'boolean') throw Error('Expected a boolean loop condition');
      if (!active) return state;
      state = vm.invoke(body, [state], 0);
    }
  });
  return vm.eval(translateNice(source));
}
