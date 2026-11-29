import type { Control, Scene } from '../scene-node.js';
export interface ControlRenderContext {
    scene: Scene;
    control: Control;
}
export interface ControlHydrateContext extends ControlRenderContext {
    element: HTMLElement;
}
/**
 * 自定义控件渲染器：render 返回控件内部 HTML；外层由 base 包一层
 * .p-control / data-p-id / data-p-type，保证 slot、定位、作用域元数据一致。
 * hydrate 只负责内部 DOM 与事件；通过 control.setState / control.invoke 交互。
 */
export interface ControlRenderer {
    type: string;
    render(context: ControlRenderContext): string;
    hydrate?(context: ControlHydrateContext): void | (() => void);
}
export declare class ControlRendererRegistry {
    private readonly renderers;
    register(renderer: ControlRenderer): () => void;
    get(type: string): ControlRenderer | undefined;
    has(type: string): boolean;
}
