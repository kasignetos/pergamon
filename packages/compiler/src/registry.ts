import { actionsFrom, resolveMotionSpec, type IRAppearance, type IRLayout, type IRNode, type IRPosition } from '../../base/src/index.ts';
import type { ElementBuildContext, ElementBuilder, ElementRegistryLike } from './types.ts';

/** 内置与开发者自定义元素的类型注册表；只负责 JSONC → IR。 */
export class ElementRegistry implements ElementRegistryLike {
  private readonly builders = new Map<string, ElementBuilder>();

  register(type: string, builder: ElementBuilder): this {
    if (!type) throw new Error('ElementRegistry: type is required');
    this.builders.set(type, builder);
    return this;
  }

  has(type: string): boolean {
    return this.builders.has(type);
  }

  build(node: unknown, context: ElementBuildContext): IRNode[] {
    if (!isRecord(node)) throw new Error(`${context.path}: element must be an object`);
    const type = node.type;
    if (typeof type !== 'string' || !type) throw new Error(`${context.path}.type: element type is required`);
    const builder = this.builders.get(type);
    if (!builder) throw new Error(`${context.path}.type: unknown element type "${type}"`);
    const result = builder(node, { ...context, path: context.path });
    const nodes = Array.isArray(result) ? result : [result];
    return nodes.map((item) => applyCommon(item, node, context));
  }

  buildAll(nodes: unknown, context: ElementBuildContext): IRNode[] {
    if (!Array.isArray(nodes)) throw new Error(`${context.path}: expected an array of elements`);
    return nodes.flatMap((node, index) => this.build(node, { ...context, path: `${context.path}[${index}]` }));
  }
}

export function applyCommon(node: IRNode, source: Record<string, unknown>, context: ElementBuildContext): IRNode {
  if (source.scope !== undefined) node.scope = normalizeScope(source.scope);
  if (isRecord(source.motion)) node.motion = resolveMotionSpec(source.motion as IRNode['motion']);
  if (source.lifecycle !== undefined) node.lifecycle = normalizeLifecycle(source.lifecycle);
  if (source.appearance !== undefined && isRecord(source.appearance)) {
    node.appearance = { ...(node.appearance ?? {}), ...(source.appearance as IRAppearance) };
  }
  if (source.layout !== undefined && node.kind !== 'canvas') {
    node.position = mergePosition(node.position, layoutToPosition(source.layout));
  }
  if (source.meta !== undefined && isRecord(source.meta)) {
    node.meta = { ...(node.meta ?? {}), ...source.meta, configPath: context.path };
  } else {
    node.meta = { ...(node.meta ?? {}), configPath: context.path };
  }
  return node;
}

export function normalizeScope(value: unknown): IRScopeSpec {
  if (typeof value === 'string') return { visibility: value as IRScopeSpec['visibility'] };
  if (isRecord(value)) return {
    visibility: typeof value.visibility === 'string' ? value.visibility as IRScopeSpec['visibility'] : undefined,
    keepAlive: typeof value.keepAlive === 'boolean' ? value.keepAlive : undefined,
    parent: typeof value.parent === 'string' ? value.parent : undefined,
  };
  throw new Error('scope must be a string or object');
}

export function normalizeLifecycle(value: unknown): IRLifecycleSpec {
  if (!isRecord(value)) throw new Error('lifecycle must be an object');
  return {
    mount: value.mount as IRLifecycleSpec['mount'],
    unmount: value.unmount as IRLifecycleSpec['unmount'],
    resources: Array.isArray(value.resources) ? value.resources.filter((item): item is string => typeof item === 'string') : undefined,
  };
}

export function layoutToIRLayout(value: unknown): IRLayout | undefined {
  if (!isRecord(value)) return undefined;
  const mode = value.mode;
  if (mode !== 'row' && mode !== 'column' && mode !== 'grid') return undefined;
  const layout: IRLayout = { type: mode };
  if (value.gap !== undefined) layout.gap = value.gap as string | number;
  if (value.align !== undefined) layout.align = String(value.align);
  if (value.justify !== undefined) layout.justify = String(value.justify);
  if (typeof value.wrap === 'boolean') layout.wrap = value.wrap;
  if (value.columns !== undefined) layout.columns = value.columns as number | string;
  if (value.rows !== undefined) layout.rows = value.rows as number | string;
  return layout;
}

export function layoutToPosition(value: unknown): IRPosition {
  if (!isRecord(value)) return {};
  const position: IRPosition = {};
  if (typeof value.anchor === 'string') position.anchor = value.anchor as IRPosition['anchor'];
  if (isRecord(value.offset)) position.offset = {
    x: (value.offset.x as string | number | undefined),
    y: (value.offset.y as string | number | undefined),
  };
  const size = isRecord(value.size) ? value.size : {};
  position.size = {
    width: (value.width ?? size.width) as string | number | undefined,
    height: size.height as string | number | undefined,
    minWidth: size.minWidth as string | number | undefined,
    maxWidth: (value.maxWidth ?? size.maxWidth) as string | number | undefined,
    minHeight: size.minHeight as string | number | undefined,
    maxHeight: size.maxHeight as string | number | undefined,
  };
  if (typeof value.overflow === 'string') position.overflow = value.overflow as IRPosition['overflow'];
  return position;
}

export function mergePosition(base: IRPosition | undefined, extra: IRPosition): IRPosition {
  return {
    ...(base ?? {}),
    ...extra,
    offset: { ...(base?.offset ?? {}), ...(extra.offset ?? {}) },
    size: { ...(base?.size ?? {}), ...(extra.size ?? {}) },
  };
}

export { actionsFrom };

export function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

import type { IRLifecycleSpec, IRScopeSpec } from '../../base/src/index.ts';


export interface ElementRegistration {
  type: string;
  build: ElementBuilder;
}

/** 声明一个可注册的自定义元素类型。 */
export function defineElement(type: string, build: ElementBuilder): ElementRegistration {
  if (!type) throw new Error('defineElement: type is required');
  return { type, build };
}

export function createElementRegistry(...definitions: ElementRegistration[]): ElementRegistry {
  const registry = new ElementRegistry();
  for (const definition of definitions) registry.register(definition.type, definition.build);
  return registry;
}
