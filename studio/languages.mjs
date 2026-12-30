// SPDX-License-Identifier: GPL-3.0-only
// S2a: pure language boundary. No execution, DOM, filesystem or host privileges.
// Keep the frozen FJSON Core 0.3 parser as the canonical AST validator.
import { parseJson } from '../js/fjson.mjs';
import { translateNice, coreToNice, coreToExtend, formatNice, formatFjson } from './fjnice.mjs';
import { translateScript } from './fjscript.mjs';
import { translateR } from './fjr.mjs';

const aliases = Object.freeze({
  json: 'fjson',
  code: 'fjson',
  nice: 'fjnice',
  script: 'fjscript',
  fjs: 'fjscript',
  r: 'fjr'
});

const definitions = Object.freeze({
  fjson: Object.freeze({ id: 'fjson', label: 'FJSON', extension: '.fjson', formats: true }),
  fjnice: Object.freeze({ id: 'fjnice', label: 'FJ@nice', extension: '.fjnice', formats: true }),
  fjscript: Object.freeze({ id: 'fjscript', label: 'FJScript', extension: '.fjs', formats: false }),
  fjr: Object.freeze({ id: 'fjr', label: 'fjR', extension: '.fjr', formats: false }),
  extend: Object.freeze({ id:'extend', label:'fjson@extend', extension:'.fjext', formats:true })
});

function languageId(id) {
  const resolved = id==='json'?'fjson':aliases[id] || id;
  if (!Object.hasOwn(definitions, resolved)) throw new RangeError('Unknown FJSON language: ' + String(id));
  return resolved;
}

function sourceText(source) {
  if (typeof source !== 'string') throw new TypeError('Language source must be a string');
  return source;
}

export function listLanguages() {
  return Object.values(definitions).map(info => ({ ...info }));
}

export function compileLanguage(language, source, options = {}) {
  const id = languageId(language);
  const text = sourceText(source);
  const operators = options.operators;
  // A JSON roundtrip enforces the established portable AST format also used
  // by Studio before this boundary was introduced. No host eval is involved.
  if (id === 'fjson') return parseJson(text);
  const translated = id === 'fjnice' || id === 'extend' ? translateNice(text, operators) :
    id === 'fjscript' ? translateScript(text) : translateR(text);
  return parseJson(JSON.stringify(translated));
}

export function formatLanguage(language, source, options = {}) {
  const id = languageId(language);
  const text = sourceText(source);
  const width = options.width ?? 88;
  if (id === 'fjson') return formatFjson(text, width);
  if (id === 'extend') return coreToExtend(compileLanguage(id,text,options));
  if (id === 'fjnice') return formatNice(text, width, options.operators);
  throw new RangeError('Formatting is not supported for ' + id);
}

export function convertLanguage(from, to, source, options = {}) {
  const target = languageId(to);
  const ast = compileLanguage(from, source, options);
  if (target === 'extend') return coreToExtend(ast);
  if (target === 'fjson') return formatFjson(JSON.stringify(ast), options.width ?? 88);
  if (target === 'fjnice') return formatNice(coreToNice(ast), options.width ?? 88, options.operators);
  throw new RangeError('Conversion to ' + target + ' is not supported');
}

export function getLanguageDiagnostics(language, source, options = {}) {
  try {
    compileLanguage(language, source, options);
    return [];
  } catch (error) {
    return [{ severity: 'error', name: error.name, message: error.message }];
  }
}

// An opt-in API for Studio/Worker/Jupyter adapters; never exposes the host.
export const languages = Object.freeze({
  list: listLanguages,
  compile: compileLanguage,
  format: formatLanguage,
  convert: convertLanguage,
  getDiagnostics: getLanguageDiagnostics
});
