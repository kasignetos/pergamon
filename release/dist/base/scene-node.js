import { DisposableOwner } from "./lifecycle.js";
import { machineFor } from "./state.js";
import { Scope } from "./scope.js";
import { MotionController } from "./motion.js";
export class SceneNode {
    ir;
    id;
    kind;
    scene;
    resources = new DisposableOwner();
    scope;
    parent = null;
    container = null;
    layer = null;
    messageHandlers = new Set();
    constructor(ir, scene, scope = scene.pageScope) {
        this.ir = ir;
        this.scope = scope;
        this.id = ir.id;
        this.kind = ir.kind;
        this.scene = scene;
    }
    queryParentElement() {
        return this.parent;
    }
    queryContainerElement() {
        if (!this.container)
            return new Set();
        return new Set(this.container.children());
    }
    queryLayerElement() {
        if (!this.layer)
            return new Set();
        return new Set(this.layer.children());
    }
    children() {
        return [];
    }
    receive(message) {
        for (const handler of [...this.messageHandlers])
            handler(message);
    }
    onMessage(handler) {
        this.messageHandlers.add(handler);
        const subscription = this.scene.environment.subscribe((message) => this.receive(message), this.scope);
        const unsubscribe = () => {
            this.messageHandlers.delete(handler);
            subscription.dispose();
        };
        return this.resources.use(unsubscribe);
    }
    dispose() {
        for (const child of this.children())
            child.dispose();
        this.messageHandlers.clear();
        this.resources.dispose();
    }
}
export class CanvasNode extends SceneNode {
    childList = [];
    children() {
        return this.childList;
    }
    addChild(child) {
        this.childList.push(child);
    }
}
export class ContainerCanvas extends CanvasNode {
    layers = [];
    addLayer(layer) {
        this.layers.push(layer);
        this.addChild(layer);
    }
}
export class LayerCanvas extends CanvasNode {
}
export class Control extends SceneNode {
    state;
    machine;
    activityHandlers = new Map();
    stateHandlers = new Set();
    transitionHandlers = new Set();
    constructor(ir, scene, scope) {
        super(ir, scene, scope);
        this.state = { ...(ir.state ?? {}) };
        this.machine = machineFor(ir.type);
        if (this.state.status === undefined)
            this.state.status = this.machine.state;
        this.ir.state = { ...this.state };
    }
    get appearance() {
        return this.ir.appearance;
    }
    get actions() {
        return this.ir.actions ?? [];
    }
    on(activity, handler) {
        if (!this.activityHandlers.has(activity))
            this.activityHandlers.set(activity, new Set());
        this.activityHandlers.get(activity)?.add(handler);
        const off = () => this.activityHandlers.get(activity)?.delete(handler);
        return this.resources.use(off);
    }
    onTransition(handler) {
        this.transitionHandlers.add(handler);
        return this.resources.use(() => this.transitionHandlers.delete(handler));
    }
    onStateChange(handler) {
        this.stateHandlers.add(handler);
        return this.resources.use(() => this.stateHandlers.delete(handler));
    }
    setState(patch) {
        this.state = { ...this.state, ...patch };
        this.ir.state = { ...this.state };
        for (const handler of [...this.stateHandlers])
            handler(this.state);
    }
    invoke(activity, detail) {
        const from = this.machine.state;
        const to = this.machine.transition(activity);
        if (to !== this.state.status)
            this.setState({ status: to });
        for (const handler of [...this.transitionHandlers])
            handler({ from, to, activity });
        for (const handler of [...(this.activityHandlers.get(activity) ?? [])])
            handler(detail);
        for (const binding of this.actions) {
            if (binding.activity !== activity)
                continue;
            this.scene.runAction(binding.action, this, activity, {
                ...(binding.params ?? {}),
                ...(isRecord(detail) ? detail : {}),
            });
        }
    }
    send(type, payload, scope) {
        this.scene.environment.dispatch({
            type,
            sourceId: this.id,
            scope,
            payload,
        });
    }
}
export class RootControl extends Control {
    canvas;
    constructor(ir, scene) {
        super(ir, scene);
        this.canvas = buildContainer(ir.canvas, scene, this, null);
    }
    children() {
        return [this.canvas];
    }
}
export class Content extends SceneNode {
    provider;
    body;
    constructor(ir, scene, scope) {
        super(ir, scene, scope);
        this.provider = ir.provider;
        this.body = ir.body;
    }
}
export class Scene {
    site;
    route;
    environment;
    actions;
    providers;
    controlRenderers;
    opaqueControls;
    motion;
    cleanups = new Set();
    nodes = new Map();
    scopes = new Map();
    pageScope;
    root;
    constructor(options) {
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
    register(node) {
        this.nodes.set(node.id, node);
    }
    registerTree(node) {
        for (const child of node.children()) {
            this.nodes.set(child.id, child);
            this.registerTree(child);
        }
    }
    find(id) {
        return this.nodes.get(id);
    }
    runAction(name, control, activity, params) {
        const message = this.actions.run(name, {
            sourceId: control.id,
            controlType: control.ir.type,
            payload: { activity, ...(params ?? {}) },
            params,
        });
        if (message)
            this.environment.dispatch(message);
    }
    addCleanup(cleanup) {
        this.cleanups.add(cleanup);
    }
    dispose() {
        for (const cleanup of this.cleanups)
            cleanup();
        this.cleanups.clear();
        this.motion.dispose();
        this.root.dispose();
        this.pageScope.dispose();
        this.environment.dispose();
    }
}
export class ContentProviderRegistry {
    providers = new Map();
    register(provider) {
        this.providers.set(provider.id, provider);
        return () => {
            if (this.providers.get(provider.id) === provider)
                this.providers.delete(provider.id);
        };
    }
    get(id) {
        return this.providers.get(id);
    }
    render(content) {
        const provider = this.providers.get(content.provider);
        if (!provider) {
            return `<div class="p-content p-content-missing" data-p-provider="${escapeHtml(content.provider)}">Missing content provider: ${escapeHtml(content.provider)}</div>`;
        }
        return provider.render({ scene: content.scene, node: content });
    }
}
function buildContainer(ir, scene, parent, parentContainer) {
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
function buildLayer(ir, scene, parent, container) {
    const layer = new LayerCanvas(ir, scene);
    layer.parent = parent;
    layer.container = container;
    layer.layer = layer;
    for (const childIR of ir.children) {
        layer.addChild(buildChild(childIR, scene, layer, container, layer));
    }
    return layer;
}
function buildChild(ir, scene, parent, container, layer) {
    if (ir.kind === 'canvas') {
        return buildContainer(ir, scene, parent, container);
    }
    if (ir.kind === 'control') {
        const opaque = scene.opaqueControls?.has(ir.type) === true;
        let controlScope;
        if (opaque) {
            controlScope = scene.pageScope.child(`scope:${ir.id}`, 'functional', ir.scope?.keepAlive === true);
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
function isRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char));
}
