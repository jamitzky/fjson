import { LanguageSupport, StreamLanguage } from '@codemirror/language';
import { Decoration, EditorView, ViewPlugin, ViewUpdate } from '@codemirror/view';

const rules: [RegExp, string][] = [
  [/^"@(?:[^"\\]|\\.)*"/, 'variableName'],
  [/^"(?:[^"\\]|\\.)*"?/, 'string'],
  [/^\b(?:true|false|null)\b/, 'keyword'],
  [/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, 'number'],
  [/^![A-Z]\w*/, 'atom'],
  [/^[\p{L}_][\p{L}\p{M}\p{Nd}_@]*(?=\s*\()/u, 'function(variableName)'],
  [/^[\p{L}_][\p{L}\p{M}\p{Nd}_@]*/u, 'variableName'],
  [/^(?:\.\w+\.|:=|->|[+*/^=|<>!-]+|[\p{Sm}\p{So}])/u, 'operator']
];

export function support() {
  return new LanguageSupport(StreamLanguage.define({
    token(stream) {
      if (stream.eatSpace()) return null;
      for (const [pattern, style] of rules) if (stream.match(pattern)) return style;
      stream.next();
      return null;
    }
  }));
}

export const magicHeader = /^%%(fjnice|fjcompile|fjson)(?=\s|$)/;
const colors: Record<string, string> = {
  string: 'string', number: 'number', keyword: 'keyword', atom: 'atom',
  'function(variableName)': 'def', variableName: 'variable', operator: 'operator'
};

// Limit decorations to visible magic cell lines. Leave Python mode and LSP intact.
function decorate(view: EditorView) {
  const doc = view.state.doc;
  if (!magicHeader.test(doc.line(1).text)) return Decoration.none;
  const marks = [];
  const first = Math.max(2, doc.lineAt(view.viewport.from).number);
  const last = doc.lineAt(view.viewport.to).number;
  for (let n = first; n <= last; n++) {
    const {text, from} = doc.line(n);
    let pos = 0;
    while (pos < text.length) {
      const start = pos;
      for (const [pattern, kind] of rules) {
        const match = pattern.exec(text.slice(pos));
        if (!match) continue;
        pos += match[0].length;
        marks.push(Decoration.mark({attributes: {
          style: 'color: var(--jp-mirror-editor-' + colors[kind] + '-color) !important'
        }}).range(from + start, from + pos));
        break;
      }
      if (start === pos) pos++;
    }
  }
  return Decoration.set(marks);
}

export const magicHighlight = ViewPlugin.fromClass(class {
  decorations;
  constructor(view: EditorView) { this.decorations = decorate(view); }
  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged) this.decorations = decorate(update.view);
  }
}, { decorations: plugin => plugin.decorations });
