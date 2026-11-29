/** 无 DOM 的内存路由；单元测试或预览宿主可用。 */
export class MemoryRouter {
    path;
    listeners = new Set();
    constructor(initial = '/') {
        this.path = initial;
    }
    current() {
        return this.path;
    }
    navigate(path) {
        if (path === this.path)
            return;
        this.path = path;
        for (const listener of [...this.listeners])
            listener(path);
    }
    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }
}
/** 浏览器 History 路由端口；不负责页面渲染。 */
export class HistoryRouter {
    listeners = new Set();
    onPopState;
    constructor() {
        this.onPopState = () => {
            for (const listener of [...this.listeners])
                listener(location.pathname);
        };
        window.addEventListener('popstate', this.onPopState);
    }
    current() {
        return location.pathname;
    }
    navigate(path, options = {}) {
        if (options.replace)
            history.replaceState({ ...history.state, path }, '', path);
        else
            history.pushState({ ...history.state, path }, '', path);
        for (const listener of [...this.listeners])
            listener(path);
    }
    subscribe(listener) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
            if (this.listeners.size === 0)
                window.removeEventListener('popstate', this.onPopState);
        };
    }
}
