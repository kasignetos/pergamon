import type {
  IRChildNode,
  IRContainerCanvas,
  IRContentNode,
  IRControlNode,
  IRLayerCanvas,
  IRNode,
  IRRootControl,
  IRRoute,
  IRActionBinding,
  IRSite,
} from './ir.ts';
import { DisposableOwner, type Dispose } from './lifecycle.ts';
import { machineFor, type StateMachine } from './state.ts';
import { Scope } from './scope.ts';
import type { ActionRegistry, Environment, Message } from './message.ts';
import type { ControlRendererRegistry } from './render/custom.ts';
import type { OpaqueControlRegistry } from './render/opaque.ts';
import { MotionController } from './motion.ts';

export class SceneNode {
  readonly ir: IRNode;
  readonly id: string;
  readonly kind: IRNode['kind'];
  readonly scene: Scene;
  readonly resources = new DisposableOwner();
  readonly scope: Scope;
  parent: SceneNode | null = null;
  container: SceneNode | null = null;
  layer: SceneNode | null = null;
  private readonly messageHandlers = new Set<(message: Message) => void>();

  constructor(ir: IRNode, scene: Scene, scope: Scope = scene.pageScope) {
    this.ir = ir;
    this.scope = scope;
    this.id = ir.id;
    this.kind = ir.kind;
    this.scene = scene;
  }

  queryParentElement(): SceneNode | null {
    return this.parent;
  }

  queryContainerElement(): Set<SceneNode> {
    if (!this.container) return new Set();
    return new Set(this.container.children());
  }

  queryLayerElement(): Set<SceneNode> {
    if (!this.layer) return new Set();
    return new Set(this.layer.children());
  }

  children(): SceneNode[] {
    return [];
  }

  receive(message: Message): void {
    for (const handler of [...this.messageHandlers]) handler(message);
  }

  onMessage(handler: (message: Message) => void): Dispose {
    this.messageHandlers.add(handler);
    const subscription = this.scene.environment.subscribe((message) => this.receive(message), this.scope);
    const unsubscribe = () => {
      this.messageHandlers.delete(handler);
      subscription.dispose();
    };
    return this.resources.use(unsubscribe);
  }

  dispose(): void {
    for (const child of this.children()) child.dispose();
    this.messageHandlers.clear();
    this.resources.dispose();
  }
}

export class CanvasNode extends SceneNode {
  protected readonly childList: SceneNode[] = [];

  override children(): SceneNode[] {
    return this.childList;
  }

  addChild(child: SceneNode): void {
    this.childList.push(child);
  }
}

export class ContainerCanvas extends CanvasNode {
  readonly layers: LayerCanvas[] = [];

  addLayer(layer: LayerCanvas): void {
    this.layers.push(layer);
    this.addChild(layer);
  }
}

export class LayerCanvas extends CanvasNode {
}

export interface ControlTransition {
  from: string;
  to: string;
  activity: string;
}

export class Control extends SceneNode {
  state: Record<string, unknown>;
  readonly machine: StateMachine;
  private readonly activityHandlers = new Map<string, Set<(detail?: unknown) => void>>();
  private readonly stateHandlers = new Set<(state: Record<string, unknown>) => void>();
  private readonly transitionHandlers = new Set<(transition: ControlTransition) => void>();

  constructor(ir: IRControlNode, scene: Scene, scope?: Scope) {
    super(ir, scene, scope);
    this.state = { ...(ir.state ?? {}) };
    this.machine = machineFor(ir.type);
    if (this.state.status === undefined) this.state.status = this.machine.state;
    (this.ir as IRControlNode).state = { ...this.state };
  }

  get appearance() {
    return (this.ir as IRControlNode).appearance;
  }

  get actions(): IRActionBinding[] {
    return (this.ir as IRControlNode).actions ?? [];
  }

  on(activity: string, handler: (detail?: unknown) => void): Dispose {
    if (!this.activityHandlers.has(activity)) this.activityHandlers.set(activity, new Set());
    this.activityHandlers.get(activity)?.add(handler);
    const off = () => this.activityHandlers.get(activity)?.delete(handler);
    return this.resources.use(off);
  }

  onTransition(handler: (transition: ControlTransition) => void): Dispose {
    this.transitionHandlers.add(handler);
    return this.resources.use(() => this.transitionHandlers.delete(handler));
  }

  onStateChange(handler: (state: Record<string, unknown>) => void): Dispose {
    this.stateHandlers.add(handler);
    return this.resources.use(() => this.stateHandlers.delete(handler));
  }

  setState(patch: Record<string, unknown>): void {
    this.state = { ...this.state, ...patch };
    (this.ir as IRControlNode).state = { ...this.state };
    for (const handler of [...this.stateHandlers]) handler(this.state);
  }

  invoke(activity: string, detail?: unknown): void {
    const from = this.machine.state;
    const to = this.machine.transition(activity);
    if (to !== this.state.status) this.setState({ status: to });
    for (const handler of [...this.transitionHandlers]) handler({ from, to, activity });
    for (const handler of [...(this.activityHandlers.get(activity) ?? [])]) handler(detail);
    for (const binding of this.actions) {
      if (binding.activity !== activity) continue;
      this.scene.runAction(binding.action, this, activity, {
        ...(binding.params ?? {}),
        ...(isRecord(detail) ? detail : {}),
      });
    }
  }

  send(type: string, payload?: unknown, scope?: string): void {
    this.scene.environment.dispatch({
      type,
      sourceId: this.id,
      scope,
      payload,
    });
  }
}

export class RootControl extends Control {
  readonly canvas: ContainerCanvas;

  constructor(ir: IRRootControl, scene: Scene) {
    super(ir, scene);
    this.canvas = buildContainer((ir as IRRootControl).canvas, scene, this, null);
  }

  override children(): SceneNode[] {
    return [this.canvas];
  }
}

export class Content extends SceneNode {
  readonly provider: string;
  readonly body: unknown;

  constructor(ir: IRContentNode, scene: Scene, scope?: Scope) {
    super(ir, scene, scope);
    this.provider = ir.provider;
    this.body = (ir as IRContentNode).body;
  }
}

export interface SceneOptions {
  site: IRSite;
  route: IRRoute;
  environment: Environment;
  actions: ActionRegistry;
  providers: ContentProviderRegistry;
  controlRenderers?: ControlRendererRegistry;
  opaqueControls?: OpaqueControlRegistry;
  motion?: MotionController;
}

export class Scene {
  readonly site: IRSite;
  readonly route: IRRoute;
  readonly environment: Environment;
  readonly actions: ActionRegistry;
  readonly providers: ContentProviderRegistry;
  readonly controlRenderers?: ControlRendererRegistry;
  readonly opaqueControls?: OpaqueControlRegistry;
  readonly motion: MotionController;
  private readonly cleanups = new Set<() => void>();
  readonly nodes = new Map<string, SceneNode>();
  readonly scopes = new Map<string, Scope>();
  readonly pageScope: Scope;
  readonly root: RootControl;

  constructor(options: SceneOptions) {
    this.site = options.site;
    this.route = options.route;
    this.environment = options.environment;
    this.actions = options.actions;
    this.providers = options.providers;
    this.controlRenderers = options.controlRenderers;
    this.opaqueControls = options.opaqueControls;
    this.motion = options.motion ?? new MotionController();
    this.pageScope = new Scope(`scope:${options.route.path}`, 'page');
    this.scopes.set(this.pageScope.id, this.pageScope);
    this.root = new RootControl(options.route.root, this);
    this.register(this.root);
    this.registerTree(this.root);
  }

  private register(node: SceneNode): void {
    this.nodes.set(node.id, node);
  }

  private registerTree(node: SceneNode): void {
    for (const child of node.children()) {
      this.nodes.set(child.id, child);
      this.registerTree(child);
    }
  }

  find(id: string): SceneNode | undefined {
    return this.nodes.get(id);
  }

  runAction(
    name: string,
    control: Control,
    activity: string,
    params?: Record<string, unknown>,
  ): void {
    const message = this.actions.run(name, {
      sourceId: control.id,
      controlType: (control.ir as IRControlNode).type,
      payload: { activity, ...(params ?? {}) },
      params,
    });
    if (message) this.environment.dispatch(message);
  }

  addCleanup(cleanup: () => void): void {
    this.cleanups.add(cleanup);
  }

  dispose(): void {
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups.clear();
    this.motion.dispose();
    this.root.dispose();
    this.pageScope.dispose();
    this.environment.dispose();
  }
}

export interface ContentRendererContext {
  scene: Scene;
  node: Content;
}

export interface ContentProvider {
  id: string;
  render(context: ContentRendererContext): string;
}

export class ContentProviderRegistry {
  private readonly providers = new Map<string, ContentProvider>();

  register(provider: ContentProvider): () => void {
    this.providers.set(provider.id, provider);
    return () => {
      if (this.providers.get(provider.id) === provider) this.providers.delete(provider.id);
    };
  }

  get(id: string): ContentProvider | undefined {
    return this.providers.get(id);
  }

  render(content: Content): string {
    const provider = this.providers.get(content.provider);
    if (!provider) {
      return `<div class="p-content p-content-missing" data-p-provider="${escapeHtml(content.provider)}">Missing content provider: ${escapeHtml(content.provider)}</div>`;
    }
    return provider.render({ scene: content.scene, node: content });
  }
}

function buildContainer(
  ir: IRContainerCanvas,
  scene: Scene,
  parent: SceneNode,
  parentContainer: ContainerCanvas | null,
): ContainerCanvas {
  const container = new ContainerCanvas(ir, scene);
  container.parent = parent;
  container.container = parentContainer ?? container;
  container.layer = null;
  for (const layerIR of ir.layers) {
    const layer = buildLayer(layerIR, scene, container, container);
    container.addLayer(layer);
  }
  return container;
}

function buildLayer(
  ir: IRLayerCanvas,
  scene: Scene,
  parent: ContainerCanvas,
  container: ContainerCanvas,
): LayerCanvas {
  const layer = new LayerCanvas(ir, scene);
  layer.parent = parent;
  layer.container = container;
  layer.layer = layer;
  for (const childIR of ir.children) {
    layer.addChild(buildChild(childIR, scene, layer, container, layer));
  }
  return layer;
}

function buildChild(
  ir: IRChildNode,
  scene: Scene,
  parent: SceneNode,
  container: ContainerCanvas,
  layer: LayerCanvas,
): SceneNode {
  if (ir.kind === 'canvas') {
    return buildContainer(ir, scene, parent, container);
  }
  if (ir.kind === 'control') {
    const opaque = scene.opaqueControls?.has(ir.type) === true;
    let controlScope: Scope | undefined;
    if (opaque) {
      controlScope = scene.pageScope.child(
        `scope:${ir.id}`,
        'functional',
        ir.scope?.keepAlive === true,
      );
      scene.scopes.set(controlScope.id, controlScope);
    }
    const control = new Control(ir, scene, controlScope);
    control.parent = parent;
    control.container = container;
    control.layer = layer;
    return control;
  }
  const scope = scene.pageScope.child(`scope:${ir.id}`, 'visual');
  scene.scopes.set(scope.id, scope);
  const content = new Content(ir, scene, scope);
  content.parent = parent;
  content.container = container;
  content.layer = layer;
  return content;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char));
}
