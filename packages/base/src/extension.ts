import type { ControlRenderer } from './render/custom.ts';

/**
 * 外部控件的第一版扩展描述。
 * 当前只用于类型/注册约定；插件加载与 schema 合并属于后续兼容性工作。
 */
export interface ControlPlugin {
  /** 与 JSONC element.type 一致的唯一名称。 */
  type: string;
  /** 完全自绘控件的 render/hydrate 实现。 */
  renderer: ControlRenderer;
  /** 预留：元素 builder / schema 等构建期信息。 */
  element?: unknown;
  /** 预留：该控件的 JSON Schema 片段。 */
  schema?: Record<string, unknown>;
}

/** 供外部控件包声明自身，后续由注册器统一装配。 */
export function defineControlPlugin(plugin: ControlPlugin): ControlPlugin {
  if (!plugin || typeof plugin.type !== 'string' || !plugin.type) {
    throw new Error('defineControlPlugin: type is required');
  }
  if (!plugin.renderer || plugin.renderer.type !== plugin.type) {
    throw new Error(`defineControlPlugin: renderer.type must equal "${plugin.type}"`);
  }
  return plugin;
}

export type { ControlRenderer, ControlRenderContext, ControlHydrateContext } from './render/custom.ts';
export type {
  OpaqueControlDefinition,
  OpaqueInstance,
  OpaqueMountContext,
  OpaqueStaticContext,
} from './render/opaque.ts';
export { OpaqueControlRegistry, defineOpaqueControl } from './render/opaque.ts';
export { ControlRendererRegistry } from './render/custom.ts';
