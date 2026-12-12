import { parseJson } from '../../js/fjson.mjs';
import { translateNice, coreToNice, formatNice, formatFjson } from '../../studio/fjnice.mjs';

export function transform(text, nice, convert) {
  if (!convert) return nice ? formatNice(text) : formatFjson(text);
  if (nice) return formatFjson(JSON.stringify(translateNice(text)));
  const value = parseJson(text);
  const source = coreToNice(value);
  if (JSON.stringify(translateNice(source)) !== JSON.stringify(value)) {
    throw new Error('Conversion would change the expression.');
  }
  return source;
}

export function syntaxTree(source, nice) {
  return nice ? translateNice(source) : parseJson(source);
}
