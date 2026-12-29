import {
  SceneInspector,
  type InspectNode,
  type InspectSnapshot,
  type MotionTrace,
  type Scene,
} from '../../base/src/index.ts';
export interface DevToolsEvent {
  type: 'navigation' | 'page-transition';
  at: number;
  from?: string;
  to?: string;
  direction?: 'forward' | 'back';
  phase?: 'start' | 'end' | 'cancel';
  token?: string;
}

export interface DebugWindowOptions {
  autoOpen?: boolean;
  showLauncher?: boolean;
  preferDialog?: boolean;
}

type DebugTab = 'page' | 'activity' | 'debug';
type LogKind = 'action' | 'message' | 'motion' | 'page' | 'navigation' | 'scene';

interface DebugLog {
  at: number;
  kind: LogKind;
  text: string;
}

const DEBUG_CSS = `
.p-debug-dialog { border: 1px solid #d4d46a; padding: 0; width: min(980px, 94vw); max-height: 90vh; background: #10110f; color: #e8e8e0; font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; }
.p-debug-dialog::backdrop { background: rgba(0,0,0,.45); }
.p-debug-shell { display: grid; grid-template-rows: auto auto 1fr; height: min(760px, 90vh); }
.p-debug-head { display: flex; align-items: center; gap: 12px; padding: 9px 12px; border-bottom: 1px solid #47483c; background: #24251f; }
.p-debug-head strong { color: #d4d46a; font-size: 11px; letter-spacing: .08em; }
.p-debug-head .route { flex: 1; color: #aeb09b; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.p-debug-head button { border: 1px solid #6a6b58; background: transparent; color: inherit; padding: 5px 9px; cursor: pointer; }
.p-debug-tabs { display: flex; gap: 2px; padding: 0 10px; background: #181913; border-bottom: 1px solid #34362b; }
.p-debug-tabs button { border: 0; border-bottom: 2px solid transparent; background: transparent; color: #999b88; padding: 9px 14px; cursor: pointer; font: inherit; }
.p-debug-tabs button[aria-selected="true"] { color: #f1f1e6; border-bottom-color: #d4d46a; }
.p-debug-panels { overflow: hidden; min-height: 0; }
.p-debug-panel { display: none; height: 100%; min-height: 0; overflow: auto; padding: 12px; }
.p-debug-panel[data-active="true"] { display: block; }
.p-debug-page-layout { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(220px, .65fr); gap: 16px; height: 100%; }
.p-debug-tree { min-height: 0; overflow: auto; border-right: 1px solid #34362b; padding-right: 12px; }
.p-debug-node { display: grid; grid-template-columns: 48px minmax(0, 1fr) auto; gap: 6px; width: 100%; border: 0; background: transparent; color: inherit; text-align: left; padding: 3px 0; cursor: pointer; font: inherit; }
.p-debug-node:hover, .p-debug-node[aria-selected="true"] { background: #2a2c21; }
.p-debug-node code { overflow-wrap: anywhere; }
.p-debug-node .kind { color: #d4d46a; }
.p-debug-node .scope.active { color: #9ccf9c; }
.p-debug-node .scope.off { color: #d28c6d; }
.p-debug-node .opaque { color: #e2b56a; font-size: 10px; }
.p-debug-meta { color: #9fa18c; font-size: 10px; padding-bottom: 4px; }
.p-debug-detail { min-width: 0; overflow: auto; }
.p-debug-detail h3, .p-debug-section h3 { margin: 0 0 6px; color: #d4d46a; font: 700 10px/1.2 ui-monospace, monospace; letter-spacing: .1em; text-transform: uppercase; }
.p-debug-detail dt { color: #9fa18c; font-size: 10px; margin-top: 6px; }
.p-debug-detail dd { margin: 1px 0 0; overflow-wrap: anywhere; }
.p-debug-section { margin-bottom: 14px; }
.p-debug-section ul { margin: 0; padding-left: 16px; }
.p-debug-section li { margin: 3px 0; overflow-wrap: anywhere; }
.p-debug-panel .is-ok { color: #9ccf9c; }
.p-debug-panel .is-off { color: #d28c6d; }
.p-debug-activity-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
.p-debug-filters { display: flex; gap: 8px; align-items: center; margin-bottom: 10px; }
.p-debug-filters select, .p-debug-filters input, .p-debug-filters button { background: #24251f; color: #e8e8e0; border: 1px solid #4b4d3f; padding: 5px 7px; font: inherit; }
.p-debug-filters input { flex: 1; min-width: 0; }
.p-debug-log { max-height: 360px; overflow: auto; border-top: 1px solid #34362b; }
.p-debug-log li { font-size: 11px; }
.p-debug-log time { color: #7f816f; margin-right: 6px; }
.p-debug-highlight { outline: 2px solid #d4d46a !important; outline-offset: 3px !important; }
.p-debug-launcher { position: fixed; right: 16px; bottom: 16px; z-index: 300; border: 1px solid #d4d46a; background: #1c1c1c; color: #d4d46a; padding: 7px 10px; font: 10px/1 ui-monospace, monospace; letter-spacing: .08em; cursor: pointer; }
.p-debug-launcher[hidden] { display: none; }
@media (max-width: 820px) {
  .p-debug-page-layout, .p-debug-activity-grid { grid-template-columns: 1fr; }
  .p-debug-tree { border-right: 0; }
}
`;

const SHELL = `
<header class="p-debug-head">
  <strong>PERGAMON DEBUG</strong>
  <span class="route"></span>
  <button type="button" data-action="close" aria-label="关闭调试窗口">×</button>
</header>
<nav class="p-debug-tabs" role="tablist">
  <button type="button" role="tab" data-tab="page">页面</button>
  <button type="button" role="tab" data-tab="activity">活动</button>
  <button type="button" role="tab" data-tab="debug">调试</button>
</nav>
<div class="p-debug-panels">
  <section class="p-debug-panel" data-panel="page">
    <div class="p-debug-page-layout">
      <div class="p-debug-tree"></div>
      <div class="p-debug-detail"></div>
    </div>
  </section>
  <section class="p-debug-panel" data-panel="activity"><div class="p-debug-activity"></div></section>
  <section class="p-debug-panel" data-panel="debug">
    <div class="p-debug-filters">
      <select data-filter-kind aria-label="日志类型">
        <option value="all">all</option>
        <option value="action">action</option>
        <option value="message">message</option>
        <option value="motion">motion</option>
        <option value="page">page</option>
        <option value="navigation">navigation</option>
        <option value="scene">scene</option>
      </select>
      <input data-filter-text type="search" placeholder="filter text" aria-label="日志过滤">
      <button type="button" data-action="clear">clear</button>
      <button type="button" data-action="reset">reset</button>
    </div>
    <div class="p-debug-debug"><div class="p-debug-section p-debug-logs"></div><div class="p-debug-section p-debug-diagnostics"></div></div>
  </section>
</div>
`;

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char] ?? char));
}

/**
 * 原生 DOM 调试窗口：优先 window.open 独立窗口，弹窗被拦截时回退到 <dialog>。
 * 不使用 canvas/自绘画布；所有控件都是浏览器原生 button/select/input。
 */
export class DebugWindow {
  private readonly host: HTMLElement;
  private readonly options: DebugWindowOptions;
  private readonly launcher: HTMLButtonElement;
  private popup: Window | null = null;
  private dialog: HTMLDialogElement | null = null;
  private container: HTMLElement | null = null;
  private inspector: SceneInspector | null = null;
  private scene: Scene | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private offMotion: (() => void) | null = null;
  private offActions: (() => void) | null = null;
  private offMessages: (() => void) | null = null;
  private readonly logs: DebugLog[] = [];
  private tab: DebugTab = 'page';
  private selectedId: string | null = null;
  private filterKind = 'all';
  private filterText = '';
  private highlighted: HTMLElement | null = null;
  private readonly onKey: (event: KeyboardEvent) => void;

  constructor(host: HTMLElement = document.body, options: DebugWindowOptions = {}) {
    this.host = host;
    this.options = options;
    this.ensureStyle(document);
    this.launcher = document.createElement('button');
    this.launcher.type = 'button';
    this.launcher.className = 'p-debug-launcher';
    this.launcher.textContent = 'DEBUG';
    this.launcher.hidden = options.showLauncher !== true;
    this.launcher.addEventListener('click', () => this.open());
    document.body.append(this.launcher);
    this.onKey = (event: KeyboardEvent): void => {
      if (event.shiftKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        this.toggle();
      }
    };
    document.addEventListener('keydown', this.onKey);
    if (options.autoOpen) this.open();
  }

  private ensureStyle(doc: Document): void {
    if (doc.querySelector('style[data-pergamon-debug]')) return;
    const style = doc.createElement('style');
    style.dataset.pergamonDebug = 'true';
    style.textContent = DEBUG_CSS;
    doc.head.append(style);
  }

  open(): void {
    if (this.dialog?.open) return;
    if (this.popup && !this.popup.closed) {
      this.popup.focus();
      return;
    }
    if (this.options.preferDialog !== true) {
      try {
        const popup = window.open('', 'pergamon-debug', 'popup=yes,width=1000,height=780');
        if (popup && popup.document) {
          this.popup = popup;
          this.attachDocument(popup.document, popup);
          return;
        }
      } catch {
        // fall through to dialog
      }
    }
    this.openDialog();
  }

  close(): void {
    if (this.popup && !this.popup.closed) this.popup.close();
    this.popup = null;
    if (this.dialog?.open) this.dialog.close();
    this.container = null;
    this.clearHighlight();
  }

  toggle(): void {
    if (this.dialog?.open || (this.popup && !this.popup.closed)) this.close();
    else this.open();
  }

  bind(scene: Scene | null): void {
    this.teardownScene();
    this.scene = scene;
    if (!scene) return;
    this.inspector = new SceneInspector(scene);
    this.offActions = scene.actions.onRun((trace) => this.log('action', `${trace.action}${trace.sourceId ? ` · ${trace.sourceId}` : ''}`));
    this.offMessages = scene.environment.subscribe((message) => this.log('message', `${message.type}${message.sourceId ? ` · ${message.sourceId}` : ''}`), scene.pageScope).dispose;
    this.offMotion = scene.motion.onTrace((trace) => this.motion(trace));
    this.log('scene', scene.route.path);
    this.timer = setInterval(() => this.render(), 500);
    this.render();
  }

  event(event: DevToolsEvent): void {
    if (event.type === 'navigation') this.log('navigation', `${event.from ?? '?'} → ${event.to ?? '?'}${event.direction ? ` · ${event.direction}` : ''}`);
    else this.log('page', `${event.phase ?? '?'} ${event.token ?? ''}${event.from ? ` · ${event.from} → ${event.to}` : ''}`);
  }

  dispose(): void {
    this.teardownScene();
    document.removeEventListener('keydown', this.onKey);
    this.launcher.remove();
    this.clearHighlight();
    this.close();
  }

  private attachDocument(doc: Document, popup: Window | null): void {
    doc.title = 'Pergamon Debug';
    doc.head.replaceChildren();
    const style = doc.createElement('style');
    style.textContent = DEBUG_CSS;
    doc.head.append(style);
    doc.body.replaceChildren();
    const shell = doc.createElement('div');
    shell.className = 'p-debug-shell';
    shell.innerHTML = SHELL;
    doc.body.append(shell);
    doc.body.style.margin = '0';
    this.container = shell;
    this.bindUi();
    if (popup) popup.addEventListener('beforeunload', () => {
      if (this.popup === popup) {
        this.popup = null;
        this.container = null;
      }
    });
    this.render();
  }

  private openDialog(): void {
    if (!this.dialog) {
      this.dialog = document.createElement('dialog');
      this.dialog.className = 'p-debug-dialog';
      this.dialog.addEventListener('close', () => {
        this.container = null;
        this.clearHighlight();
      });
      document.body.append(this.dialog);
    }
    this.ensureStyle(document);
    this.dialog.replaceChildren();
    const shell = document.createElement('div');
    shell.className = 'p-debug-shell';
    shell.innerHTML = SHELL;
    this.dialog.append(shell);
    this.container = shell;
    this.bindUi();
    this.dialog.showModal();
    this.render();
  }

  private bindUi(): void {
    if (!this.container || this.container.dataset.bound === 'true') return;
    this.container.dataset.bound = 'true';
    this.container.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action === 'close') return this.close();
      if (action === 'clear') {
        this.logs.length = 0;
        return this.render();
      }
      if (action === 'reset') {
        this.filterKind = 'all';
        this.filterText = '';
        return this.render();
      }
      const tab = target.closest<HTMLElement>('[data-tab]')?.dataset.tab as DebugTab | undefined;
      if (tab) {
        this.tab = tab;
        return this.render();
      }
      const node = target.closest<HTMLElement>('[data-node]')?.dataset.node;
      if (node) {
        this.selectedId = node;
        this.highlight(node);
        return this.render();
      }
    });
    this.container.addEventListener('change', (event) => {
      const target = event.target as HTMLSelectElement;
      if (target.matches('[data-filter-kind]')) {
        this.filterKind = target.value;
        this.render();
      }
    });
    this.container.addEventListener('input', (event) => {
      const target = event.target as HTMLInputElement;
      if (target.matches('[data-filter-text]')) {
        this.filterText = target.value;
        this.render();
      }
    });
  }

  private log(kind: LogKind, text: string): void {
    this.logs.push({ at: Date.now(), kind, text });
    if (this.logs.length > 200) this.logs.shift();
    if (this.container) this.render();
  }

  private motion(trace: MotionTrace): void {
    this.log('motion', `${trace.phase} ${trace.token}${trace.targetId ? ` · ${trace.targetId}` : ''}`);
  }

  private render(): void {
    if (!this.container || !this.inspector || !this.scene) return;
    const snapshot = this.inspector.snapshot();
    this.container.querySelectorAll<HTMLElement>('[data-tab]').forEach((button) => {
      button.setAttribute('aria-selected', String(button.dataset.tab === this.tab));
    });
    this.container.querySelectorAll<HTMLElement>('[data-panel]').forEach((panel) => {
      panel.dataset.active = String(panel.dataset.panel === this.tab);
    });
    const route = this.container.querySelector('.route');
    if (route) route.textContent = `${snapshot.route} · ${snapshot.nodes} nodes`;
    const tree = this.container.querySelector('.p-debug-tree');
    if (tree) tree.innerHTML = this.treeRows(snapshot.tree);
    const detail = this.container.querySelector('.p-debug-detail');
    if (detail) detail.innerHTML = this.detail(snapshot);
    const activity = this.container.querySelector('.p-debug-activity');
    if (activity) activity.innerHTML = this.activity(snapshot);
    const logs = this.container.querySelector('.p-debug-logs');
    if (logs) logs.innerHTML = this.logRows();
    const diagnostics = this.container.querySelector('.p-debug-diagnostics');
    if (diagnostics) diagnostics.innerHTML = this.diagnostics(snapshot);
    const filterKind = this.container.querySelector<HTMLSelectElement>('[data-filter-kind]');
    if (filterKind) filterKind.value = this.filterKind;
    const filterText = this.container.querySelector<HTMLInputElement>('[data-filter-text]');
    if (filterText && filterText.value !== this.filterText) filterText.value = this.filterText;
  }

  private treeRows(node: InspectNode): string {
    const scope = node.scopeId
      ? `<span class="scope ${node.scopeActive ? 'active' : 'off'}">${node.scopeActive ? 'active' : 'off'}</span>`
      : '';
    const selected = this.selectedId === node.id ? 'true' : 'false';
    const indent = node.depth * 12;
    return `<button type="button" class="p-debug-node" data-node="${escapeHtml(node.id)}" aria-selected="${selected}" style="padding-left:${indent}px"><span class="kind">${escapeHtml(node.kind)}</span><code>${escapeHtml(node.id)}</code>${scope}</button><div class="p-debug-meta" style="padding-left:${indent + 54}px">${escapeHtml(node.type)}${node.resources ? ` · ${node.resources} resources` : ''}${node.opaque ? ' · <span class="opaque">opaque boundary</span>' : ''}</div>${node.children.map((child) => this.treeRows(child)).join('')}`;
  }

  private detail(snapshot: InspectSnapshot): string {
    const node = this.findNode(snapshot.tree, this.selectedId);
    if (!node) return '<section class="p-debug-section"><h3>Node</h3><p class="is-ok">select a node in the tree</p></section>';
    return `<section class="p-debug-section"><h3>Node</h3><dl><dt>ID</dt><dd><code>${escapeHtml(node.id)}</code></dd><dt>Kind</dt><dd>${escapeHtml(node.kind)}</dd><dt>Type</dt><dd>${escapeHtml(node.type)}</dd><dt>Scope</dt><dd><code>${escapeHtml(node.scopeId ?? '—')}</code> ${node.scopeActive ? '<span class="is-ok">active</span>' : '<span class="is-off">inactive</span>'}</dd><dt>Resources</dt><dd>${node.resources ?? 0}</dd><dt>Opaque</dt><dd>${node.opaque ? 'tracked root; private subtree is not tracked' : 'no'}</dd></dl></section>`;
  }

  private activity(snapshot: InspectSnapshot): string {
    const controls = snapshot.controls.map((control) => `<li><code>${escapeHtml(control.id)}</code> ${escapeHtml(control.type)} · ${escapeHtml(control.status)}${control.actions.length ? `<br><small>${escapeHtml(control.actions.join(', '))}</small>` : ''}</li>`).join('');
    const scopes = snapshot.scopes.map((scope) => `<li><code>${escapeHtml(scope.id)}</code> <span class="${scope.active ? 'is-ok' : 'is-off'}">${scope.active ? 'active' : 'inactive'}</span> · ${scope.resources?.length ?? 0} resources</li>`).join('');
    const opaque = this.opaqueRows(snapshot.tree);
    return `<div class="p-debug-activity-grid"><div class="p-debug-section"><h3>Active controls</h3><ul>${controls || '<li class="is-ok">none</li>'}</ul></div><div class="p-debug-section"><h3>Scopes / resources</h3><ul>${scopes || '<li class="is-ok">none</li>'}</ul></div><div class="p-debug-section"><h3>Opaque boundaries</h3><ul>${opaque || '<li class="is-ok">none</li>'}</ul></div></div>`;
  }

  private opaqueRows(node: InspectNode): string {
    const own = node.opaque ? `<li><code>${escapeHtml(node.id)}</code> · ${escapeHtml(node.type)} · root tracked, internal subtree untracked</li>` : '';
    return own + node.children.map((child) => this.opaqueRows(child)).join('');
  }

  private logRows(): string {
    const filtered = this.logs.filter((entry) => {
      const kind = this.filterKind === 'all' || entry.kind === this.filterKind;
      const text = !this.filterText || `${entry.kind} ${entry.text}`.toLowerCase().includes(this.filterText.toLowerCase());
      return kind && text;
    });
    return `<h3>Logs · ${filtered.length}/${this.logs.length}</h3><ul class="p-debug-log">${filtered.length ? filtered.slice().reverse().map((entry) => `<li><time>${new Date(entry.at).toLocaleTimeString()}</time><code>${escapeHtml(entry.kind)}</code> ${escapeHtml(entry.text)}</li>`).join('') : '<li class="is-ok">no matching events</li>'}</ul>`;
  }

  private diagnostics(snapshot: InspectSnapshot): string {
    const warnings = snapshot.warnings.length
      ? snapshot.warnings.map((warning) => `<li><code>${escapeHtml(warning.code)}</code> ${escapeHtml(warning.message)}</li>`).join('')
      : '<li class="is-ok">no diagnostics</li>';
    return `<h3>Diagnostics</h3><ul>${warnings}</ul>`;
  }

  private findNode(node: InspectNode, id: string | null): InspectNode | null {
    if (!id) return null;
    if (node.id === id) return node;
    for (const child of node.children) {
      const found = this.findNode(child, id);
      if (found) return found;
    }
    return null;
  }

  private highlight(id: string): void {
    this.clearHighlight();
    const target = this.host.ownerDocument.querySelector<HTMLElement>(`[data-p-id="${CSS.escape(id)}"]`);
    if (!target) return;
    target.classList.add('p-debug-highlight');
    this.highlighted = target;
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  private clearHighlight(): void {
    this.highlighted?.classList.remove('p-debug-highlight');
    this.highlighted = null;
  }

  private teardownScene(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.offMotion?.();
    this.offMotion = null;
    this.offActions?.();
    this.offActions = null;
    this.offMessages?.();
    this.offMessages = null;
    this.inspector?.dispose();
    this.inspector = null;
    this.scene = null;
  }
}
