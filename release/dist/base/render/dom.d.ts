import type { Control, Scene } from '../scene-node.js';
export interface DomRenderOptions {
    document?: Document;
    onControl?: (control: Control, element: HTMLElement) => void;
}
export declare class DomRenderer {
    render(scene: Scene, host: HTMLElement, options?: DomRenderOptions): HTMLElement;
    /** 静态 HTML 已经是同一棵 IR 的渲染结果；只绑定事件，不替换 DOM。 */
    hydrate(scene: Scene, host: HTMLElement, options?: DomRenderOptions): HTMLElement;
    /** 内容离屏时失活视觉 scope；控制器的 keepAlive scope 不会被观察。 */
    observeVisibility(scene: Scene, root: HTMLElement, rootMargin?: string): () => void;
    private attach;
    private attachControls;
    private attachOpaque;
    private syncControl;
    private attachWaiting;
    private attachPresence;
    private attachContent;
}
