import type { IRContentNode, IRControlNode, IRNode, IRRootControl, IRRoute, IRActionBinding, IRSite } from './ir.js';
import { DisposableOwner, type Dispose } from './lifecycle.js';
import { type StateMachine } from './state.js';
import { Scope } from './scope.js';
import type { ActionRegistry, Environment, Message } from './message.js';
import type { ControlRendererRegistry } from './render/custom.js';
import type { OpaqueControlRegistry } from './render/opaque.js';
import { MotionController } from './motion.js';
export declare class SceneNode {
    readonly ir: IRNode;
    readonly id: string;
    readonly kind: IRNode['kind'];
    readonly scene: Scene;
    readonly resources: DisposableOwner;
    readonly scope: Scope;
    parent: SceneNode | null;
    container: SceneNode | null;
    layer: SceneNode | null;
    private readonly messageHandlers;
    constructor(ir: IRNode, scene: Scene, scope?: Scope);
    queryParentElement(): SceneNode | null;
    queryContainerElement(): Set<SceneNode>;
    queryLayerElement(): Set<SceneNode>;
    children(): SceneNode[];
    receive(message: Message): void;
    onMessage(handler: (message: Message) => void): Dispose;
    dispose(): void;
}
export declare class CanvasNode extends SceneNode {
    protected readonly childList: SceneNode[];
    children(): SceneNode[];
    addChild(child: SceneNode): void;
}
export declare class ContainerCanvas extends CanvasNode {
    readonly layers: LayerCanvas[];
    addLayer(layer: LayerCanvas): void;
}
export declare class LayerCanvas extends CanvasNode {
}
export interface ControlTransition {
    from: string;
    to: string;
    activity: string;
}
export declare class Control extends SceneNode {
    state: Record<string, unknown>;
    readonly machine: StateMachine;
    private readonly activityHandlers;
    private readonly stateHandlers;
    private readonly transitionHandlers;
    constructor(ir: IRControlNode, scene: Scene, scope?: Scope);
    get appearance(): import("./ir.js").IRAppearance | undefined;
    get actions(): IRActionBinding[];
    on(activity: string, handler: (detail?: unknown) => void): Dispose;
    onTransition(handler: (transition: ControlTransition) => void): Dispose;
    onStateChange(handler: (state: Record<string, unknown>) => void): Dispose;
    setState(patch: Record<string, unknown>): void;
    invoke(activity: string, detail?: unknown): void;
    send(type: string, payload?: unknown, scope?: string): void;
}
export declare class RootControl extends Control {
    readonly canvas: ContainerCanvas;
    constructor(ir: IRRootControl, scene: Scene);
    children(): SceneNode[];
}
export declare class Content extends SceneNode {
    readonly provider: string;
    readonly body: unknown;
    constructor(ir: IRContentNode, scene: Scene, scope?: Scope);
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
export declare class Scene {
    readonly site: IRSite;
    readonly route: IRRoute;
    readonly environment: Environment;
    readonly actions: ActionRegistry;
    readonly providers: ContentProviderRegistry;
    readonly controlRenderers?: ControlRendererRegistry;
    readonly opaqueControls?: OpaqueControlRegistry;
    readonly motion: MotionController;
    private readonly cleanups;
    readonly nodes: Map<string, SceneNode>;
    readonly scopes: Map<string, Scope>;
    readonly pageScope: Scope;
    readonly root: RootControl;
    constructor(options: SceneOptions);
    private register;
    private registerTree;
    find(id: string): SceneNode | undefined;
    runAction(name: string, control: Control, activity: string, params?: Record<string, unknown>): void;
    addCleanup(cleanup: () => void): void;
    dispose(): void;
}
export interface ContentRendererContext {
    scene: Scene;
    node: Content;
}
export interface ContentProvider {
    id: string;
    render(context: ContentRendererContext): string;
}
export declare class ContentProviderRegistry {
    private readonly providers;
    register(provider: ContentProvider): () => void;
    get(id: string): ContentProvider | undefined;
    render(content: Content): string;
}
