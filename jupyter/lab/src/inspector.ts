import type { JupyterFrontEnd } from '@jupyterlab/application';
import type { INotebookTracker, NotebookPanel } from '@jupyterlab/notebook';
import type { IEditorTracker } from '@jupyterlab/fileeditor';
import { Widget } from '@lumino/widgets';
import { syntaxTree } from '../tools.mjs';

type Editor = NonNullable<IEditorTracker['currentWidget']>['content']['editor'];
type Target = () => {editor: Editor; nice: boolean; header: string} | undefined;
type Snapshot = {
  version: number;
  bindings: {name: string; type: string; value: unknown}[];
  total: number;
  last: {language: string; steps: number; ms: number; error?: string; result?: unknown} | null;
};
const mime = 'application/vnd.fjson.inspector+json';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

// Build children on demand, in pages. Never interpret kernel values as markup.
function tree(label: string, value: unknown): HTMLElement {
  if (value === null || typeof value !== 'object') {
    const row = element('div');
    row.append(element('strong', label + '  '), element('code', JSON.stringify(value)));
    return row;
  }
  const node = element('details');
  const keys = Object.keys(value);
  node.append(element('summary', label + (Array.isArray(value) ? ' [' : ' {') +
    keys.length + (Array.isArray(value) ? ']' : '}')));
  let i = 0;
  function more() {
    const end = Math.min(i + 32, keys.length);
    for (; i < end; i++) {
      const key = keys[i];
      node.append(tree(key, (value as Record<string, unknown>)[key]));
    }
    if (i < keys.length) {
      const button = element('button', 'Show more');
      button.onclick = () => { button.remove(); more(); };
      node.append(button);
    }
  }
  node.ontoggle = () => { if (node.open && i === 0) more(); };
  return node;
}

export class Inspector extends Widget {
  private notebook: NotebookPanel | null = null;
  private source?: Editor['model'];
  private sequence = 0;
  private timer = 0;
  private runtime = element('section');
  private ast = element('section');
  private filter = element('input');
  private rows = element('div');

  constructor(private app: JupyterFrontEnd, private books: INotebookTracker,
              private target: Target) {
    super();
    this.id = 'fjson-inspector';
    this.title.label = 'FJ@';
    this.title.caption = 'FJSON Inspector';
    const style = element('style', `
      #fjson-inspector {overflow:auto;padding:12px;box-sizing:border-box;
        background:var(--jp-layout-color1);color:var(--jp-ui-font-color1);
        font:var(--jp-ui-font-size1) var(--jp-ui-font-family);overflow-wrap:anywhere}
      #fjson-inspector h3 {margin:16px 0 8px;border-top:1px solid var(--jp-border-color2);
        padding-top:10px;font-size:var(--jp-ui-font-size1)}
      #fjson-inspector details,#fjson-inspector div {padding:3px 0}
      #fjson-inspector details>*:not(summary) {margin-left:12px}
      #fjson-inspector summary,#fjson-inspector button {cursor:pointer}
      #fjson-inspector code {color:var(--jp-content-link-color);white-space:pre-wrap}
      #fjson-inspector input {width:100%;box-sizing:border-box;margin-bottom:6px;padding:5px}
      #fjson-inspector button {background:var(--jp-layout-color2);color:inherit;
        border:1px solid var(--jp-border-color2);padding:4px 8px}
    `);
    const refresh = element('button', 'Refresh');
    refresh.style.float = 'right';
    refresh.onclick = () => this.bind();
    this.filter.type = 'search';
    this.filter.placeholder = 'Filter names or types';
    this.filter.oninput = () => this.applyFilter();
    this.node.append(style, refresh, element('strong', 'FJSON Inspector'), this.ast, this.runtime);
    app.shell.currentChanged?.connect(this.bind, this);
    books.activeCellChanged.connect(this.watchSource, this);
  }

  protected onAfterShow() { this.bind(); }
  protected onAfterAttach() { if (this.isVisible) this.bind(); }
  protected onBeforeHide() { this.disconnectSignals(); }

  private disconnectSignals() {
    ++this.sequence;
    window.clearTimeout(this.timer);
    this.source?.sharedModel.changed.disconnect(this.schedule, this);
    this.source = undefined;
    const context = this.notebook?.sessionContext;
    context?.kernelChanged.disconnect(this.bind, this);
    context?.iopubMessage.disconnect(this.receive, this);
    this.notebook = null;
    this.runtime.replaceChildren();
    this.rows.replaceChildren();
    this.ast.replaceChildren();
  }

  private bind() {
    this.disconnectSignals();
    if (!this.isVisible) return;
    this.watchSource();
    const book = this.books.currentWidget;
    if (!book || book !== this.app.shell.currentWidget) {
      this.runtime.textContent = 'Open a notebook to inspect its session.';
      return;
    }
    this.notebook = book;
    book.sessionContext.kernelChanged.connect(this.bind, this);
    book.sessionContext.iopubMessage.connect(this.receive, this);
    void this.refresh();
  }

  private receive(_sender: unknown, msg: {header: {msg_type: string}; parent_header: unknown; content: unknown}) {
    const parent = msg.parent_header as {msg_type?: string};
    const state = (msg.content as {execution_state?: string}).execution_state;
    if (msg.header.msg_type !== 'status') return;
    if (state === 'starting') {
      ++this.sequence;
      this.runtime.textContent = 'Kernel starting…';
    }
    if (state === 'idle' && (parent?.msg_type === 'execute_request' ||
                             parent?.msg_type === 'kernel_info_request')) void this.refresh();
  }

  private watchSource() {
    if (!this.isVisible) return;
    this.source?.sharedModel.changed.disconnect(this.schedule, this);
    this.source = this.target()?.editor.model ?? this.notebook?.content.activeCell?.model;
    this.source?.sharedModel.changed.connect(this.schedule, this);
    this.schedule();
  }

  private schedule() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.ast.replaceChildren(element('h3', 'Current source'));
      const active = this.target();
      if (!active) {
        this.ast.append('Select FJSON, FJ@nice or a magic cell.');
        return;
      }
      const code = active.editor.model.sharedModel.getSource().slice(active.header.length);
      try {
        if (code.length > 200000) throw new Error('Preview limited to 200,000 characters.');
        this.ast.append(tree('FJSON AST', syntaxTree(code, active.nice)));
      } catch (error) {
        this.ast.append(element('code', String(error)));
      }
    }, 180);
  }

  private async refresh() {
    const kernel = this.notebook?.sessionContext.session?.kernel;
    const ticket = ++this.sequence;
    if (!kernel) {
      this.runtime.textContent = 'No kernel connected.';
      return;
    }
    try {
      const reply = await kernel.requestInspect({code: '%fjvars', cursor_pos: 7, detail_level: 0});
      if (ticket !== this.sequence) return;
      const snap = (reply.content.status === 'ok' ? reply.content.data[mime] : null) as unknown as Snapshot;
      if (snap?.version !== 1 || !Array.isArray(snap.bindings)) {
        this.runtime.textContent = 'Use an FJSON kernel or run %load_ext fjson_jupyter in Python.';
        return;
      }
      this.renderSnapshot(snap);
    } catch (error) {
      if (ticket === this.sequence) this.runtime.textContent = String(error);
    }
  }

  private renderSnapshot(snap: Snapshot) {
    const {last, bindings, total} = snap;
    const section = element('section');
    section.append(element('h3', 'Last FJSON evaluation'));
    if (last) {
      section.append(element('div', last.language + ' · ' + last.ms + ' ms · ' + last.steps + ' steps'));
      section.append(last.error ? element('code', last.error) : tree('Result', last.result));
    } else section.append('No evaluation yet.');
    const open = new Set(Array.from(this.rows.querySelectorAll(':scope > details[open]'),
      el => el.querySelector('summary')?.textContent));
    this.rows.replaceChildren();
    for (const binding of bindings.slice(0, 64)) {
      const row = tree(binding.name + ' · ' + binding.type, binding.value);
      row.dataset.name = binding.name + ' ' + binding.type;
      if (row instanceof HTMLDetailsElement && open.has(row.querySelector('summary')?.textContent))
        row.open = true;
      this.rows.append(row);
    }
    this.applyFilter();
    this.runtime.replaceChildren(section, element('h3', 'Bindings · ' + total), this.filter, this.rows,
      element('small', 'Previews only · up to 64 bindings. Long values are truncated.'));
  }

  private applyFilter() {
    for (const row of Array.from(this.rows.children) as HTMLElement[]) {
      row.hidden = !row.dataset.name?.toLowerCase().includes(this.filter.value.toLowerCase());
    }
  }
}
