/**
 * L1 的最小消息总线。scope 为空表示页面级广播；后续可替换为带路径索引的调度器。
 */
export class Environment {
    pageScope;
    subscriptions = new Set();
    constructor(pageScope) {
        this.pageScope = pageScope;
    }
    subscribe(handler, scope = this.pageScope) {
        const subscription = {
            scope,
            handler,
            dispose: () => {
                this.subscriptions.delete(subscription);
            },
        };
        this.subscriptions.add(subscription);
        return subscription;
    }
    dispatch(message) {
        const scope = message.scope ?? this.pageScope;
        for (const subscription of [...this.subscriptions]) {
            if (subscription.scope === undefined) {
                subscription.handler(message);
            }
            else if (typeof subscription.scope === 'string') {
                if (subscription.scope === scope || subscription.scope === this.pageScope)
                    subscription.handler(message);
            }
            else if (subscription.scope.isActive()) {
                subscription.handler(message);
            }
        }
    }
    dispose() {
        for (const subscription of [...this.subscriptions])
            subscription.dispose();
    }
}
export class ActionRegistry {
    handlers = new Map();
    traceHandlers = new Set();
    register(name, handler) {
        this.handlers.set(name, handler);
        return () => {
            if (this.handlers.get(name) === handler)
                this.handlers.delete(name);
        };
    }
    run(name, context) {
        this.trace(name, context);
        const handler = this.handlers.get(name);
        if (!handler)
            return undefined;
        return handler({ action: name, ...context });
    }
    has(name) {
        return this.handlers.has(name);
    }
    onRun(handler) {
        this.traceHandlers.add(handler);
        return () => this.traceHandlers.delete(handler);
    }
    trace(name, context) {
        const trace = {
            action: name,
            sourceId: context.sourceId,
            controlType: context.controlType,
            params: context.params,
            at: Date.now(),
        };
        for (const handler of [...this.traceHandlers])
            handler(trace);
    }
}
