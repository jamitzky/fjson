import { Inspector } from './inspector';
import { IDefaultFileBrowser } from '@jupyterlab/filebrowser';
import { JupyterFrontEnd, JupyterFrontEndPlugin } from '@jupyterlab/application';
import { ICommandPalette, MainAreaWidget, showErrorMessage } from '@jupyterlab/apputils';
import { IEditorLanguageRegistry, IEditorExtensionRegistry, EditorExtensionRegistry } from '@jupyterlab/codemirror';
import { IEditorTracker } from '@jupyterlab/fileeditor';
import { IMainMenu } from '@jupyterlab/mainmenu';
import { INotebookTracker } from '@jupyterlab/notebook';
import { Menu, Widget } from '@lumino/widgets';
import { referenceCatalog as catalog } from '../../../web/reference-catalog.mjs';
import { transform } from '../tools.mjs';
import { magicHeader, magicHighlight, support } from './language';

function panel(title: string) {
  const content = new Widget();
  content.node.style.cssText = 'overflow:auto;background:var(--jp-layout-color0);color:var(--jp-ui-font-color1)';
  const widget = new MainAreaWidget({content});
  widget.title.label = title;
  widget.title.closable = true;
  return widget;
}

function help(book: boolean) {
  const widget = panel(book ? 'FJ@ Handbook' : 'FJSON Reference');
  const root = widget.content.node;
  const link = document.createElement('a');
  link.href = catalog.handbook;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Open Handbook ↗';
  link.style.cssText = 'display:block;padding:12px;color:var(--jp-content-link-color)';
  root.append(link);
  if (book) {
    const frame = document.createElement('iframe');
    frame.title = 'FJ@ Handbook';
    frame.setAttribute('sandbox', 'allow-scripts allow-popups');
    frame.referrerPolicy = 'no-referrer';
    frame.src = catalog.handbook;
    frame.style.cssText = 'border:0;width:100%;height:calc(100% - 48px)';
    root.append(frame);
    return widget;
  }
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Search functions, operators and examples…';
  input.setAttribute('aria-label', input.placeholder);
  input.style.cssText = 'width:calc(100% - 24px);margin:0 12px;padding:8px';
  const list = document.createElement('div');
  list.style.padding = '12px';
  root.append(input, list);
  const entries = [...catalog.entries, ...catalog.syntax, ...catalog.operators];
  function render() {
    list.replaceChildren();
    for (const entry of entries) {
      const label = (entry.id ?? entry.symbol) + '   ·   ' + entry.library;
      const desc = (entry.desc ?? entry.fn ?? '') + (entry.verified === false ? ' · Call schema, check arguments and module imports.' : '');
      if (![label, desc, entry.example].join(' ').toLowerCase().includes(input.value.toLowerCase())) continue;
      const item = document.createElement('details');
      item.style.cssText = 'padding:8px 0;border-bottom:1px solid var(--jp-border-color2)';
      const summary = document.createElement('summary');
      summary.textContent = label;
      summary.style.cursor = 'pointer';
      const code = document.createElement('pre');
      code.textContent = entry.example;
      code.style.whiteSpace = 'pre-wrap';
      const a = link.cloneNode(true) as HTMLAnchorElement;
      a.href = catalog.handbook + entry.href;
      item.append(summary, desc, code, a);
      list.append(item);
    }
    if (!list.childElementCount) list.textContent = 'No matches';
  }
  input.oninput = render;
  render();
  return widget;
}

const plugin: JupyterFrontEndPlugin<void> = {
  id: 'fjson-jupyterlab:studio', autoStart: true,
  requires: [IEditorLanguageRegistry, IEditorExtensionRegistry, IMainMenu,
             ICommandPalette, IEditorTracker, INotebookTracker, IDefaultFileBrowser],
  activate(app: JupyterFrontEnd, langs: IEditorLanguageRegistry, ext: IEditorExtensionRegistry,
           menus: IMainMenu, palette: ICommandPalette, files: IEditorTracker, books: INotebookTracker, browser: IDefaultFileBrowser) {
    const {commands, shell} = app;
    for (const nice of [true, false]) {
      const name = nice ? 'fjnice' : 'fjson';
      const displayName = nice ? 'FJ@nice' : 'FJSON';
      const extensions = nice ? ['fjn', 'fjnice'] : ['fjson'];
      const mime = 'text/x-' + name;
      langs.addLanguage({name, displayName, extensions, mime, support: support()});
      app.docRegistry.addFileType({name, displayName, extensions: extensions.map(x => '.'+x),
        mimeTypes: [mime], contentType: 'file', fileFormat: 'text'});
    }
    ext.addExtension({name: 'fjson-magic-highlight', factory: options =>
      options.inline ? EditorExtensionRegistry.createImmutableExtension(magicHighlight) : null});

    function target() {
      const file = files.currentWidget;
      const notebook = books.currentWidget;
      if (file && shell.currentWidget === file && /\.(fjn|fjnice|fjson)$/i.test(file.context.path)) {
        return {editor: file.content.editor, nice: !/\.fjson$/i.test(file.context.path), header: ''};
      }
      if (!notebook || shell.currentWidget !== notebook) return;
      const cell = notebook.content.activeCell;
      if (cell?.model.type !== 'code' || !cell.editor) return;
      const source = cell.editor.model.sharedModel.getSource();
      const magic = magicHeader.exec(source);
      if (magic) {
        const end = source.indexOf('\n');
        if (end < 0) return;
        return {editor: cell.editor, nice: magic[1] !== 'fjson', header: source.slice(0, end+1)};
      }
      const kernel = notebook.sessionContext.session?.kernel?.name ??
        notebook.content.model?.getMetadata('kernelspec')?.name;
      if (kernel === 'fjnice' || kernel === 'fjson') {
        return {editor: cell.editor, nice: kernel === 'fjnice', header: ''};
      }
    }

    async function create(nice: boolean, source = '') {
      const cwd = browser.model.path;
      const model = await commands.execute('docmanager:new-untitled',
        {path: cwd, type:'file', ext:nice ? '.fjn' : '.fjson'});
      const widget = await commands.execute('docmanager:open', {path:model.path, factory:'Editor'});
      await widget.context.ready;
      if (source) {
        widget.content.editor.model.sharedModel.setSource(source);
        shell.activateById(widget.id);
      }
    }

    const menu = new Menu({commands});
    menu.title.label = 'FJSON';
    menu.id = 'fjson-menu';
    function add(id: string, label: string, execute: () => unknown, parent = menu) {
      const command = 'fjson:' + id;
      commands.addCommand(command, {label, execute: async () => {
        try { await execute(); }
        catch (error) { await showErrorMessage(label, String(error)); }
      }});
      parent.addItem({command});
      palette.addItem({command, category:'FJSON'});
    }
    add('new-nice', 'New FJ@nice File', () => create(true));
    add('new-json', 'New FJSON File', () => create(false));
    menu.addItem({type:'separator'});
    for (const convert of [false, true]) {
      add(convert ? 'convert' : 'format', convert ? 'Convert to Other Language in New File' : 'Format Cell or File', () => {
        const active = target();
        if (!active) throw new Error('Select an FJSON or FJ@nice file, notebook cell or IPython magic cell.');
        const {editor, nice, header} = active;
        const model = editor.model.sharedModel;
        const result = transform(model.getSource().slice(header.length), nice, convert);
        if (convert) return create(!nice, result);
        if (editor.getOption('readOnly')) throw new Error('Read-only editor');
        model.setSource(header + result);
      });
    }
    const inspector = new Inspector(app, books, target);
    shell.add(inspector, 'right', {rank: 850});
    add('inspector', 'Show FJSON Inspector', () => shell.activateById(inspector.id));
    const symbols = new Menu({commands});
    symbols.title.label = 'Insert Unicode Operator';
    for (const [id, symbol] of Object.entries({times:'×',div:'÷',equiv:'≡',ne:'≠',in:'∈',and:'∧',or:'∨'})) {
      add('insert-' + id, symbol + '   ' + id, () => {
        const active = target();
        if (!active?.nice || !active.editor.replaceSelection || active.editor.getOption('readOnly'))
          throw new Error('Select an editable FJ@nice expression.');
        active.editor.replaceSelection(symbol);
        active.editor.focus();
      }, symbols);
    }
    menu.addItem({type:'submenu', submenu:symbols});
    menu.addItem({type:'separator'});
    for (const book of [false,true]) {
      const key = book ? 'handbook' : 'reference';
      let tab: MainAreaWidget | undefined;
      add(key, book ? 'Handbook' : 'Function Reference', () => {
        if (!tab || tab.isDisposed) {
          tab = help(book);
          tab.id = 'fjson-' + key;
          shell.add(tab, 'main');
        }
        shell.activateById(tab.id);
      });
    }
    menus.addMenu(menu);
  }
};
export default plugin;
