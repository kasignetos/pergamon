export class ControlRendererRegistry {
    renderers = new Map();
    register(renderer) {
        this.renderers.set(renderer.type, renderer);
        return () => {
            if (this.renderers.get(renderer.type) === renderer)
                this.renderers.delete(renderer.type);
        };
    }
    get(type) {
        return this.renderers.get(type);
    }
    has(type) {
        return this.renderers.has(type);
    }
}
