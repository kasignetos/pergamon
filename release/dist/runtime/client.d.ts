import { ActionRegistry, type ContentProviderRegistry, type ControlRendererRegistry, type OpaqueControlRegistry, type MotionController, type PageDirection, type PageTransitionRegistry, type IRRoute, type IRSite, type Scene } from '../base/index.js';
/** 宿主提供的内容/动作/自定义控件注册；runtime 不隐式读取全局配置。 */
export interface RuntimeEvent {
    type: 'navigation' | 'page-transition';
    at: number;
    from?: string;
    to?: string;
    direction?: PageDirection;
    phase?: 'start' | 'end' | 'cancel';
    token?: string;
}
export interface PergamonRuntimeOptions {
    site: IRSite;
    host: HTMLElement;
    providers?: ContentProviderRegistry;
    actions?: ActionRegistry;
    controlRenderers?: ControlRendererRegistry;
    opaqueControls?: OpaqueControlRegistry;
    motion?: MotionController;
    pageTransitions?: PageTransitionRegistry;
    onScene?: (scene: Scene) => void;
    onEvent?: (event: RuntimeEvent) => void;
    onRoute?: (route: IRRoute) => void;
}
export interface PergamonRuntime {
    navigate(path: string, options?: {
        push?: boolean;
        html?: string;
    }): Promise<void>;
    currentRoute(): IRRoute;
    currentScene(): Scene | null;
    dispose(): void;
}
/** 静态 HTML 为第一等产物；首屏和站内导航都先取 HTML，再 hydrate。 */
export declare function startPergamonRuntime(options: PergamonRuntimeOptions): PergamonRuntime;
