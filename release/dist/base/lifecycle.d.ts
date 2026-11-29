export type Dispose = () => void;
/** 轻量资源作用域：控件/内容/画布卸载时统一释放订阅、timer、observer。 */
export declare class ResourceScope {
    private readonly disposers;
    private disposed;
    get isDisposed(): boolean;
    use(dispose: Dispose): Dispose;
    dispose(): void;
}
export declare class DisposableOwner extends ResourceScope {
}
export type ResourceKind = 'timer' | 'font' | 'image' | 'subscription' | 'observer' | 'network' | 'custom';
export interface ResourceHandle<T = unknown> {
    id: string;
    kind: ResourceKind;
    value: T;
    release: () => void;
}
export interface ResourceSnapshot {
    id: string;
    kind: ResourceKind;
    acquiredAt: number;
}
/**
 * 资源注册表：scope 释放时统一释放 timer/font/image/subscription/observer。
 * 与 DisposableOwner 的区别是可以查询、按 id 释放、做 Inspector 快照。
 */
export declare class ResourceRegistry {
    private readonly records;
    private disposed;
    acquire<T>(kind: ResourceKind, id: string, value: T, release: () => void): ResourceHandle<T>;
    release(id: string): void;
    snapshot(): ResourceSnapshot[];
    dispose(): void;
}
/** 在 scope 中注册 interval；scope dispose 时清理。 */
export declare function useTimer(scope: {
    resources: DisposableOwner;
    registry?: ResourceRegistry;
}, id: string, callback: () => void, intervalMs: number): ResourceHandle<number>;
