/**
 * 路由端口：基础框架不知道页面如何产生，只定义“控件动作可以请求导航，宿主负责桥接”。
 * Astro/History/Memory 都实现这个接口即可。
 */
export interface RouterPort {
  current(): string;
  navigate(path: string, options?: { replace?: boolean }): void;
  subscribe(listener: (path: string) => void): () => void;
}

/** 无 DOM 的内存路由；单元测试或预览宿主可用。 */
export class MemoryRouter implements RouterPort {
  private path: string;
  private readonly listeners = new Set<(path: string) => void>();

  constructor(initial = '/') {
    this.path = initial;
  }

  current(): string {
    return this.path;
  }

  navigate(path: string): void {
    if (path === this.path) return;
    this.path = path;
    for (const listener of [...this.listeners]) listener(path);
  }

  subscribe(listener: (path: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

/** 浏览器 History 路由端口；不负责页面渲染。 */
export class HistoryRouter implements RouterPort {
  private readonly listeners = new Set<(path: string) => void>();
  private readonly onPopState: () => void;

  constructor() {
    this.onPopState = () => {
      for (const listener of [...this.listeners]) listener(location.pathname);
    };
    window.addEventListener('popstate', this.onPopState);
  }

  current(): string {
    return location.pathname;
  }

  navigate(path: string, options: { replace?: boolean } = {}): void {
    if (options.replace) history.replaceState({ ...history.state, path }, '', path);
    else history.pushState({ ...history.state, path }, '', path);
    for (const listener of [...this.listeners]) listener(path);
  }

  subscribe(listener: (path: string) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) window.removeEventListener('popstate', this.onPopState);
    };
  }
}
