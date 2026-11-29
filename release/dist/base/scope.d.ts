import { DisposableOwner, ResourceRegistry, type Dispose, type ResourceSnapshot } from './lifecycle.js';
export type ScopeKind = 'page' | 'visual' | 'functional' | 'control';
export interface ScopeSnapshot {
    id: string;
    kind: ScopeKind;
    active: boolean;
    keepAlive: boolean;
    children: string[];
    resources: ResourceSnapshot[];
}
/**
 * 作用域树：消息/动作必须在 scope 内；离屏视觉 scope 可以失活，
 * 但 keepAlive 的控制功能 scope 继续存活。
 */
export declare class Scope {
    readonly id: string;
    readonly kind: ScopeKind;
    readonly parent: Scope | null;
    readonly keepAlive: boolean;
    readonly resources: DisposableOwner;
    readonly registry: ResourceRegistry;
    private readonly childrenSet;
    private readonly activeListeners;
    private activeFlag;
    constructor(id: string, kind: ScopeKind, parent?: Scope | null, keepAlive?: boolean);
    get active(): boolean;
    get children(): Scope[];
    isActive(): boolean;
    /** 订阅自身激活状态变化；父级失活不会自动广播，opaque 根通常直接挂在 page scope 下。 */
    onActiveChange(listener: (active: boolean) => void): Dispose;
    activate(): void;
    deactivate(): void;
    child(id: string, kind: ScopeKind, keepAlive?: boolean): Scope;
    snapshot(): ScopeSnapshot;
    dispose(): void;
}
/** 作用域并集：视觉 scope 与功能 scope 可以合并为一次消息投递范围。 */
export declare class ScopeUnion {
    private readonly scopes;
    add(scope: Scope): this;
    get active(): Scope[];
    get all(): Scope[];
    snapshot(): ScopeSnapshot[];
}
export declare function unionScopes(...scopes: Scope[]): ScopeUnion;
