import type { IRControlNode } from './ir.ts';
import type { SceneNode, Scene } from './scene-node.ts';
import type { ActionTrace, Message } from './message.ts';
import type { Dispose } from './lifecycle.ts';
import type { ScopeSnapshot } from './scope.ts';

export interface InspectWarning {
  code: string;
  message: string;
  id?: string;
}

export interface InspectNode {
  id: string;
  kind: string;
  type: string;
  depth: number;
  children: InspectNode[];
  detail?: string;
  scopeId?: string;
  scopeActive?: boolean;
  resources?: number;
  opaque?: boolean;
}

export interface InspectControl {
  id: string;
  type: string;
  status: string;
  actions: string[];
}

export interface InspectSnapshot {
  route: string;
  nodes: number;
  scopes: ScopeSnapshot[];
  warnings: InspectWarning[];
  tree: InspectNode;
  controls: InspectControl[];
  messages: Message[];
  actions: ActionTrace[];
}

export class MessageRecorder {
  private readonly messages: Message[] = [];
  private readonly limit: number;
  private unsubscribe: (() => void) | null = null;

  constructor(scene: Scene, limit = 30) {
    this.limit = limit;
    const subscription = scene.environment.subscribe((message) => {
      this.messages.push(message);
      if (this.messages.length > this.limit) this.messages.shift();
    }, scene.pageScope);
    this.unsubscribe = () => subscription.dispose();
  }

  get all(): Message[] {
    return [...this.messages];
  }

  clear(): void {
    this.messages.length = 0;
  }

  dispose(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }
}

export class SceneInspector {
  readonly scene: Scene;
  readonly recorder: MessageRecorder;
  private readonly actions: ActionTrace[] = [];
  private readonly offActions: Dispose;

  constructor(scene: Scene) {
    this.scene = scene;
    this.recorder = new MessageRecorder(scene);
    this.offActions = scene.actions.onRun((trace) => {
      this.actions.push(trace);
      if (this.actions.length > 40) this.actions.shift();
    });
  }

  snapshot(): InspectSnapshot {
    const warnings = this.diagnostics();
    return {
      route: this.scene.route.path,
      nodes: this.scene.nodes.size,
      scopes: [...this.scene.scopes.values()].map((scope) => scope.snapshot()),
      warnings,
      tree: this.tree(this.scene.root, 0),
      controls: [...this.scene.nodes.values()]
        .filter((node) => node.kind === 'control')
        .map((node) => {
          const ir = node.ir as IRControlNode;
          return {
            id: node.id,
            type: ir.type,
            status: String((node as unknown as { state: Record<string, unknown> }).state?.status ?? ''),
            actions: (ir.actions ?? []).map((action) => `${action.activity}→${action.action}`),
          };
        }),
      messages: this.recorder.all,
      actions: [...this.actions],
    };
  }

  dispose(): void {
    this.offActions();
    this.recorder.dispose();
  }

  private tree(node: SceneNode, depth: number): InspectNode {
    const ir = node.ir;
    const type = ir.kind === 'control' ? ir.type : ir.kind === 'content' ? ir.provider : ir.role;
    const detail = ir.kind === 'content' && !this.scene.providers.get(ir.provider)
      ? `missing provider: ${ir.provider}`
      : ir.kind === 'canvas' && ir.role === 'layer'
        ? `${ir.children.length} elements`
        : undefined;
    return {
      id: node.id,
      kind: ir.kind,
      type,
      depth,
      detail,
      scopeId: node.scope.id,
      scopeActive: node.scope.isActive(),
      resources: node.scope.registry.snapshot().length,
      opaque: node.kind === 'control' && this.scene.opaqueControls?.has((ir as IRControlNode).type) === true,
      children: node.children().map((child) => this.tree(child, depth + 1)),
    };
  }

  private diagnostics(): InspectWarning[] {
    const warnings: InspectWarning[] = [];
    for (const node of this.scene.nodes.values()) {
      if (node.kind === 'content') {
        const provider = (node.ir as import('./ir.ts').IRContentNode).provider;
        if (!this.scene.providers.get(provider)) {
          warnings.push({ code: 'missing-provider', id: node.id, message: `content provider "${provider}" is not registered` });
        }
      }
      if (node.kind === 'control') {
        const ir = node.ir as IRControlNode;
        if ((ir.actions ?? []).length === 0 && ir.type !== 'root' && ir.type !== 'slider' && ir.type !== 'checkbox') {
          warnings.push({ code: 'inert-control', id: node.id, message: `control "${ir.type}" has no action binding` });
        }
      }
      if (node.kind === 'canvas') {
        if (node.children().length === 0) {
          warnings.push({ code: 'empty-canvas', id: node.id, message: `canvas "${node.id}" has no children` });
        }
      }
    }
    return warnings;
  }
}
