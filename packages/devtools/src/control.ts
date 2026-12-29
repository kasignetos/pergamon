import type { IRControlNode, OpaqueControlDefinition, OpaqueInstance } from '../../base/src/index.ts';
import type { ElementBuilder } from '../../compiler/src/types.ts';
import { DebugWindow, type DebugWindowOptions } from './debug.ts';

let installed: DebugWindow | null = null;

/** 安装/获取一个 dev window；opaque launcher 与 runtime 共享同一实例。 */
export function installDevTools(host: HTMLElement = document.body, options: DebugWindowOptions = {}): DebugWindow {
  if (!installed) installed = new DebugWindow(host, options);
  return installed;
}

export function getInstalledDevTools(): DebugWindow | null {
  return installed;
}

/** JSONC 元素 builder：只产生 IR，不直接打开调试器。 */
export const devtoolsElement: ElementBuilder = (node, context): IRControlNode => ({
  kind: 'control',
  type: 'devtools',
  id: typeof node.id === 'string' && node.id ? node.id : context.nextId('devtools'),
  state: { label: typeof node.label === 'string' ? node.label : 'Open debug', status: 'idle' },
  actions: [],
  aria: { label: 'Open Pergamon debug window', role: 'button' },
});

/** Opaque launcher：private surface 里是一个原生 button。 */
export const devtoolsOpaque: OpaqueControlDefinition = {
  type: 'devtools',
  staticMarkup({ control }) {
    const label = String(control.state.label ?? 'Open debug');
    return `<button type="button" class="p-devtools-trigger" aria-label="${escapeAttr(label)}">${escapeHtml(label)}</button>`;
  },
  mount({ surface, scene, control }): OpaqueInstance {
    let button = surface.querySelector<HTMLButtonElement>('.p-devtools-trigger');
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'p-devtools-trigger';
      button.textContent = String(control.state.label ?? 'Open debug');
      surface.append(button);
    }
    const open = (): void => {
      const tools = getInstalledDevTools() ?? installDevTools(surface.ownerDocument.body);
      tools.bind(scene);
      tools.open();
    };
    button.addEventListener('click', open);
    return {
      dispose() {
        button?.removeEventListener('click', open);
      },
    };
  },
};

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char] ?? char));
}

function escapeAttr(value: unknown): string {
  return escapeHtml(value).replace(/`/g, '&#96;');
}
