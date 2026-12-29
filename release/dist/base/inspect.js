export class MessageRecorder {
    messages = [];
    limit;
    unsubscribe = null;
    constructor(scene, limit = 30) {
        this.limit = limit;
        const subscription = scene.environment.subscribe((message) => {
            this.messages.push(message);
            if (this.messages.length > this.limit)
                this.messages.shift();
        }, scene.pageScope);
        this.unsubscribe = () => subscription.dispose();
    }
    get all() {
        return [...this.messages];
    }
    clear() {
        this.messages.length = 0;
    }
    dispose() {
        this.unsubscribe?.();
        this.unsubscribe = null;
    }
}
export class SceneInspector {
    scene;
    recorder;
    actions = [];
    offActions;
    constructor(scene) {
        this.scene = scene;
        this.recorder = new MessageRecorder(scene);
        this.offActions = scene.actions.onRun((trace) => {
            this.actions.push(trace);
            if (this.actions.length > 40)
                this.actions.shift();
        });
    }
    snapshot() {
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
                const ir = node.ir;
                return {
                    id: node.id,
                    type: ir.type,
                    status: String(node.state?.status ?? ''),
                    actions: (ir.actions ?? []).map((action) => `${action.activity}→${action.action}`),
                };
            }),
            messages: this.recorder.all,
            actions: [...this.actions],
        };
    }
    dispose() {
        this.offActions();
        this.recorder.dispose();
    }
    tree(node, depth) {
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
            opaque: node.kind === 'control' && this.scene.opaqueControls?.has(ir.type) === true,
            children: node.children().map((child) => this.tree(child, depth + 1)),
        };
    }
    diagnostics() {
        const warnings = [];
        for (const node of this.scene.nodes.values()) {
            if (node.kind === 'content') {
                const provider = node.ir.provider;
                if (!this.scene.providers.get(provider)) {
                    warnings.push({ code: 'missing-provider', id: node.id, message: `content provider "${provider}" is not registered` });
                }
            }
            if (node.kind === 'control') {
                const ir = node.ir;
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
