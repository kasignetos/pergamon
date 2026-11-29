/**
 * 路由端口：基础框架不知道页面如何产生，只定义“控件动作可以请求导航，宿主负责桥接”。
 * Astro/History/Memory 都实现这个接口即可。
 */
export interface RouterPort {
    current(): string;
    navigate(path: string, options?: {
        replace?: boolean;
    }): void;
    subscribe(listener: (path: string) => void): () => void;
}
/** 无 DOM 的内存路由；单元测试或预览宿主可用。 */
export declare class MemoryRouter implements RouterPort {
    private path;
    private readonly listeners;
    constructor(initial?: string);
    current(): string;
    navigate(path: string): void;
    subscribe(listener: (path: string) => void): () => void;
}
/** 浏览器 History 路由端口；不负责页面渲染。 */
export declare class HistoryRouter implements RouterPort {
    private readonly listeners;
    private readonly onPopState;
    constructor();
    current(): string;
    navigate(path: string, options?: {
        replace?: boolean;
    }): void;
    subscribe(listener: (path: string) => void): () => void;
}
