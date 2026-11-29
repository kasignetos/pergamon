import { DisposableOwner, ResourceRegistry } from "./lifecycle.js";
/**
 * 作用域树：消息/动作必须在 scope 内；离屏视觉 scope 可以失活，
 * 但 keepAlive 的控制功能 scope 继续存活。
 */
export class Scope {
    id;
    kind;
    parent;
    keepAlive;
    resources = new DisposableOwner();
    registry = new ResourceRegistry();
    childrenSet = new Set();
    activeListeners = new Set();
    activeFlag = true;
    constructor(id, kind, parent = null, keepAlive = false) {
        this.id = id;
        this.kind = kind;
        this.parent = parent;
        this.keepAlive = keepAlive;
        parent?.childrenSet.add(this);
    }
    get active() {
        return this.activeFlag;
    }
    get children() {
        return [...this.childrenSet];
    }
    isActive() {
        if (!this.activeFlag)
            return false;
        return this.parent ? this.parent.isActive() : true;
    }
    /** 订阅自身激活状态变化；父级失活不会自动广播，opaque 根通常直接挂在 page scope 下。 */
    onActiveChange(listener) {
        this.activeListeners.add(listener);
        return () => this.activeListeners.delete(listener);
    }
    activate() {
        if (this.activeFlag)
            return;
        this.activeFlag = true;
        for (const listener of [...this.activeListeners])
            listener(true);
    }
    deactivate() {
        if (this.keepAlive || !this.activeFlag)
            return;
        this.activeFlag = false;
        for (const listener of [...this.activeListeners])
            listener(false);
    }
    child(id, kind, keepAlive = false) {
        return new Scope(id, kind, this, keepAlive);
    }
    snapshot() {
        return {
            id: this.id,
            kind: this.kind,
            active: this.isActive(),
            keepAlive: this.keepAlive,
            children: this.children.map((child) => child.id),
            resources: this.registry.snapshot(),
        };
    }
    dispose() {
        for (const child of [...this.childrenSet])
            child.dispose();
        this.childrenSet.clear();
        this.activeListeners.clear();
        this.resources.dispose();
        this.registry.dispose();
    }
}
/** 作用域并集：视觉 scope 与功能 scope 可以合并为一次消息投递范围。 */
export class ScopeUnion {
    scopes = new Set();
    add(scope) {
        this.scopes.add(scope);
        return this;
    }
    get active() {
        return [...this.scopes].filter((scope) => scope.isActive());
    }
    get all() {
        return [...this.scopes];
    }
    snapshot() {
        return this.all.map((scope) => scope.snapshot());
    }
}
export function unionScopes(...scopes) {
    const union = new ScopeUnion();
    for (const scope of scopes)
        union.add(scope);
    return union;
}
