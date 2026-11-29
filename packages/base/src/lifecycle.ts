export type Dispose = () => void;

/** 轻量资源作用域：控件/内容/画布卸载时统一释放订阅、timer、observer。 */
export class ResourceScope {
  private readonly disposers: Dispose[] = [];
  private disposed = false;

  get isDisposed(): boolean {
    return this.disposed;
  }

  use(dispose: Dispose): Dispose {
    if (this.disposed) {
      dispose();
      return dispose;
    }
    this.disposers.push(dispose);
    return dispose;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    while (this.disposers.length > 0) {
      const dispose = this.disposers.pop();
      try {
        dispose?.();
      } catch {
        // 资源释放不应打断其他资源的释放。
      }
    }
  }
}

export class DisposableOwner extends ResourceScope {}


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

interface ResourceRecord {
  kind: ResourceKind;
  value: unknown;
  release: () => void;
  acquiredAt: number;
}

/**
 * 资源注册表：scope 释放时统一释放 timer/font/image/subscription/observer。
 * 与 DisposableOwner 的区别是可以查询、按 id 释放、做 Inspector 快照。
 */
export class ResourceRegistry {
  private readonly records = new Map<string, ResourceRecord>();
  private disposed = false;

  acquire<T>(kind: ResourceKind, id: string, value: T, release: () => void): ResourceHandle<T> {
    if (this.disposed) {
      release();
      return { id, kind, value, release };
    }
    this.records.get(id)?.release();
    this.records.set(id, { kind, value, release, acquiredAt: Date.now() });
    return { id, kind, value, release: () => this.release(id) };
  }

  release(id: string): void {
    const record = this.records.get(id);
    if (!record) return;
    this.records.delete(id);
    try { record.release(); } catch { /* 不打断其他资源 */ }
  }

  snapshot(): ResourceSnapshot[] {
    return [...this.records.entries()].map(([id, record]) => ({ id, kind: record.kind, acquiredAt: record.acquiredAt }));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const id of [...this.records.keys()]) this.release(id);
  }
}

/** 在 scope 中注册 interval；scope dispose 时清理。 */
export function useTimer(
  scope: { resources: DisposableOwner; registry?: ResourceRegistry },
  id: string,
  callback: () => void,
  intervalMs: number,
): ResourceHandle<number> {
  const registry = scope.registry ?? new ResourceRegistry();
  if (!scope.registry) {
    // 老 scope 只有 DisposableOwner：仍然通过它保证释放。
    const handle = setInterval(callback, intervalMs) as unknown as number;
    scope.resources.use(() => clearInterval(handle));
    return { id, kind: 'timer', value: handle, release: () => clearInterval(handle) };
  }
  const handle = setInterval(callback, intervalMs) as unknown as number;
  const acquired = registry.acquire('timer', id, handle, () => clearInterval(handle));
  scope.resources.use(() => acquired.release());
  return acquired;
}
