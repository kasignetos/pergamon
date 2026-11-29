import type { Control, Scene } from '../scene-node.ts';

export interface OpaqueStaticContext {
  scene: Scene;
  control: Control;
}

export interface OpaqueMountContext {
  scene: Scene;
  control: Control;
  /** Pergamon 包装结点；root 属于对象树，内部 DOM 不属于。 */
  root: HTMLElement;
  /** 私有 surface；opaque 内部对象全部挂在它下面。 */
  surface: HTMLElement;
  /** 当前分配边界；opaque 只能在边界内绘制。 */
  bounds(): DOMRect;
  /** 场景销毁时 abort；opaque 可用它释放内部资源。 */
  signal: AbortSignal;
}

export interface OpaqueInstance {
  /** 宿主状态更新；可选的增量刷新入口。 */
  update?(state: Record<string, unknown>): void;
  /** 边界/DPR 变化。 */
  resize?(bounds: DOMRect, dpr: number): void;
  /** 视觉 scope 失活；不要释放可恢复的状态。 */
  suspend?(): void;
  /** 视觉 scope 恢复。 */
  resume?(): void;
  /** 必须幂等；Pergamon 只调用根实例一次。 */
  dispose(): void;
}

/**
 * 完全自绘控件的边界定义。
 * - staticMarkup 用于静态 HTML/无 JS 的占位；
 * - mount 只创建私有子树，不注册 Pergamon 子结点；
 * - 根 Control 仍由 Scene 跟踪，内部对象不跟踪。
 */
export interface OpaqueControlDefinition {
  type: string;
  staticMarkup?(context: OpaqueStaticContext): string;
  mount(context: OpaqueMountContext): OpaqueInstance;
}

export class OpaqueControlRegistry {
  private readonly definitions = new Map<string, OpaqueControlDefinition>();

  register(definition: OpaqueControlDefinition): () => void {
    this.definitions.set(definition.type, definition);
    return () => {
      if (this.definitions.get(definition.type) === definition) this.definitions.delete(definition.type);
    };
  }

  get(type: string): OpaqueControlDefinition | undefined {
    return this.definitions.get(type);
  }

  has(type: string): boolean {
    return this.definitions.has(type);
  }
}

export function defineOpaqueControl(definition: OpaqueControlDefinition): OpaqueControlDefinition {
  if (!definition || typeof definition.type !== 'string' || !definition.type) {
    throw new Error('defineOpaqueControl: type is required');
  }
  if (typeof definition.mount !== 'function') {
    throw new Error(`defineOpaqueControl: mount is required for "${definition.type}"`);
  }
  return definition;
}
