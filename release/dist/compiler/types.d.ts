import type { IRNode, IRSite } from '../base/index.js';
import type { ElementRegistry } from './registry.js';
export interface CompiledContent {
    provider: string;
    html: string;
    css?: string;
}
export interface CompileSources {
    [sourceId: string]: CompiledContent;
}
export interface ElementBuildContext {
    routePath: string;
    pageId: string;
    sources: CompileSources;
    registry: ElementRegistry;
    nextId(prefix: string): string;
    path: string;
}
/** 将一个 JSONC 元素结点编译为 IR；实现不得创建 DOM 或返回 HTML。 */
export type ElementBuilder = (node: Record<string, unknown>, context: ElementBuildContext) => IRNode | IRNode[];
export interface ElementRegistryLike {
    register(type: string, builder: ElementBuilder): this;
    has(type: string): boolean;
    build(node: unknown, context: ElementBuildContext): IRNode[];
    buildAll(nodes: unknown, context: ElementBuildContext): IRNode[];
}
/** 编译期依赖：内容已由宿主 provider 编译，registry 可替换。 */
export interface CompilePergamonOptions {
    sources: CompileSources;
    registry?: ElementRegistryLike;
    meta?: Record<string, unknown>;
}
export interface CompiledPergamon {
    site: IRSite;
    nodes: IRNode[];
}
