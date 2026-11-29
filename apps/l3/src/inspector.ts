import type { InspectSnapshot, SceneInspector } from '../../../packages/base/src/index.ts';

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char] ?? char));
}

function treeRows(node: InspectSnapshot['tree']): string {
  const row = `<div class="l3-inspector-row" style="padding-left:${node.depth * 12}px"><span class="l3-inspector-kind">${escapeHtml(node.kind)}</span><code>${escapeHtml(node.id)}</code><span class="l3-inspector-type">${escapeHtml(node.type)}</span>${node.detail ? `<em>${escapeHtml(node.detail)}</em>` : ''}</div>`;
  return row + node.children.map(treeRows).join('');
}

export class InspectorOverlay {
  readonly element: HTMLElement;
  private inspector: SceneInspector | null = null;
  private visible = false;

  constructor(host: HTMLElement) {
    this.element = document.createElement('aside');
    this.element.className = 'l3-inspector';
    this.element.setAttribute('aria-label', 'SceneNode inspector');
    this.element.hidden = true;
    this.element.innerHTML = `
      <header class="l3-inspector-head">
        <strong>INSPECTOR</strong>
        <button type="button" class="l3-inspector-close" aria-label="关闭 Inspector">×</button>
      </header>
      <div class="l3-inspector-body"></div>`;
    host.append(this.element);
    this.element.querySelector('.l3-inspector-close')?.addEventListener('click', () => this.setVisible(false));
  }

  bind(inspector: SceneInspector | null): void {
    this.inspector?.dispose();
    this.inspector = inspector;
    this.render();
  }

  toggle(): void {
    this.setVisible(!this.visible);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.element.hidden = !visible;
    this.element.classList.toggle('is-open', visible);
    if (visible) this.render();
  }

  refresh(): void {
    this.render();
  }

  render(): void {
    if (!this.visible || !this.inspector) return;
    const snapshot = this.inspector.snapshot();
    const body = this.element.querySelector('.l3-inspector-body');
    if (!body) return;
    const warnings = snapshot.warnings.length
      ? snapshot.warnings.map((warning) => `<li><code>${escapeHtml(warning.code)}</code> ${escapeHtml(warning.message)}</li>`).join('')
      : '<li class="is-ok">no diagnostics</li>';
    const scopes = snapshot.scopes.map((scope) => `<li><code>${escapeHtml(scope.id)}</code> <span class="${scope.active ? 'is-ok' : 'is-off'}">${scope.active ? 'active' : 'inactive'}</span> ${escapeHtml(scope.kind)} · ${scope.resources?.length ?? 0} resources</li>`).join('');
    const controls = snapshot.controls.map((control) => `<li><code>${escapeHtml(control.id)}</code> ${escapeHtml(control.type)} · ${escapeHtml(control.status)}${control.actions.length ? ` · ${escapeHtml(control.actions.join(', '))}` : ''}</li>`).join('');
    const messages = snapshot.messages.length
      ? snapshot.messages.slice().reverse().map((message) => `<li><code>${escapeHtml(message.type)}</code> ${escapeHtml(message.sourceId ?? '')} ${escapeHtml(JSON.stringify(message.payload ?? null))}</li>`).join('')
      : '<li class="is-ok">no messages</li>';
    body.innerHTML = `
      <section><h3>Route</h3><p><code>${escapeHtml(snapshot.route)}</code> · ${snapshot.nodes} nodes</p></section>
      <section><h3>Tree</h3><div class="l3-inspector-tree">${treeRows(snapshot.tree)}</div></section>
      <section><h3>Controls</h3><ul>${controls || '<li class="is-ok">none</li>'}</ul></section>
      <section><h3>Scopes</h3><ul>${scopes || '<li class="is-ok">none</li>'}</ul></section>
      <section><h3>Diagnostics</h3><ul>${warnings}</ul></section>
      <section><h3>Messages</h3><ul>${messages}</ul></section>`;
  }
}
