import { DisposableOwner, ResourceRegistry, type Dispose, type ResourceSnapshot } from './lifecycle.ts';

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
export class Scope {
  readonly id: string;
  readonly kind: ScopeKind;
  readonly parent: Scope | null;
  readonly keepAlive: boolean;
  readonly resources = new DisposableOwner();
  readonly registry = new ResourceRegistry();
  private readonly childrenSet = new Set<Scope>();
  private readonly activeListeners = new Set<(active: boolean) => void>();
  private activeFlag = true;

  constructor(id: string, kind: ScopeKind, parent: Scope | null = null, keepAlive = false) {
    this.id = id;
    this.kind = kind;
    this.parent = parent;
    this.keepAlive = keepAlive;
    parent?.childrenSet.add(this);
  }

  get active(): boolean {
    return this.activeFlag;
  }

  get children(): Scope[] {
    return [...this.childrenSet];
  }

  isActive(): boolean {
    if (!this.activeFlag) return false;
    return this.parent ? this.parent.isActive() : true;
  }

  /** 订阅自身激活状态变化；父级失活不会自动广播，opaque 根通常直接挂在 page scope 下。 */
  onActiveChange(listener: (active: boolean) => void): Dispose {
    this.activeListeners.add(listener);
    return () => this.activeListeners.delete(listener);
  }

  activate(): void {
    if (this.activeFlag) return;
    this.activeFlag = true;
    for (const listener of [...this.activeListeners]) listener(true);
  }

  deactivate(): void {
    if (this.keepAlive || !this.activeFlag) return;
    this.activeFlag = false;
    for (const listener of [...this.activeListeners]) listener(false);
  }

  child(id: string, kind: ScopeKind, keepAlive = false): Scope {
    return new Scope(id, kind, this, keepAlive);
  }

  snapshot(): ScopeSnapshot {
    return {
      id: this.id,
      kind: this.kind,
      active: this.isActive(),
      keepAlive: this.keepAlive,
      children: this.children.map((child) => child.id),
      resources: this.registry.snapshot(),
    };
  }

  dispose(): void {
    for (const child of [...this.childrenSet]) child.dispose();
    this.childrenSet.clear();
    this.activeListeners.clear();
    this.resources.dispose();
    this.registry.dispose();
  }
}


/** 作用域并集：视觉 scope 与功能 scope 可以合并为一次消息投递范围。 */
export class ScopeUnion {
  private readonly scopes = new Set<Scope>();

  add(scope: Scope): this {
    this.scopes.add(scope);
    return this;
  }

  get active(): Scope[] {
    return [...this.scopes].filter((scope) => scope.isActive());
  }

  get all(): Scope[] {
    return [...this.scopes];
  }

  snapshot(): ScopeSnapshot[] {
    return this.all.map((scope) => scope.snapshot());
  }
}

export function unionScopes(...scopes: Scope[]): ScopeUnion {
  const union = new ScopeUnion();
  for (const scope of scopes) union.add(scope);
  return union;
}
