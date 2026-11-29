export class OpaqueControlRegistry {
    definitions = new Map();
    register(definition) {
        this.definitions.set(definition.type, definition);
        return () => {
            if (this.definitions.get(definition.type) === definition)
                this.definitions.delete(definition.type);
        };
    }
    get(type) {
        return this.definitions.get(type);
    }
    has(type) {
        return this.definitions.has(type);
    }
}
export function defineOpaqueControl(definition) {
    if (!definition || typeof definition.type !== 'string' || !definition.type) {
        throw new Error('defineOpaqueControl: type is required');
    }
    if (typeof definition.mount !== 'function') {
        throw new Error(`defineOpaqueControl: mount is required for "${definition.type}"`);
    }
    return definition;
}
