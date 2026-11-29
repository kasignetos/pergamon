import { actionsFrom, type IRLayout, type IRNode, type IRPosition } from '../base/index.js';
import type { ElementBuildContext, ElementBuilder, ElementRegistryLike } from './types.js';
/** 内置与开发者自定义元素的类型注册表；只负责 JSONC → IR。 */
export declare class ElementRegistry implements ElementRegistryLike {
    private readonly builders;
    register(type: string, builder: ElementBuilder): this;
    has(type: string): boolean;
    build(node: unknown, context: ElementBuildContext): IRNode[];
    buildAll(nodes: unknown, context: ElementBuildContext): IRNode[];
}
export declare function applyCommon(node: IRNode, source: Record<string, unknown>, context: ElementBuildContext): IRNode;
export declare function normalizeScope(value: unknown): IRScopeSpec;
export declare function normalizeLifecycle(value: unknown): IRLifecycleSpec;
export declare function layoutToIRLayout(value: unknown): IRLayout | undefined;
export declare function layoutToPosition(value: unknown): IRPosition;
export declare function mergePosition(base: IRPosition | undefined, extra: IRPosition): IRPosition;
export { actionsFrom };
export declare function isRecord(value: unknown): value is Record<string, any>;
import type { IRLifecycleSpec, IRScopeSpec } from '../base/index.js';
export interface ElementRegistration {
    type: string;
    build: ElementBuilder;
}
/** 声明一个可注册的自定义元素类型。 */
export declare function defineElement(type: string, build: ElementBuilder): ElementRegistration;
export declare function createElementRegistry(...definitions: ElementRegistration[]): ElementRegistry;
