/** 供外部控件包声明自身，后续由注册器统一装配。 */
export function defineControlPlugin(plugin) {
    if (!plugin || typeof plugin.type !== 'string' || !plugin.type) {
        throw new Error('defineControlPlugin: type is required');
    }
    if (!plugin.renderer || plugin.renderer.type !== plugin.type) {
        throw new Error(`defineControlPlugin: renderer.type must equal "${plugin.type}"`);
    }
    return plugin;
}
export { OpaqueControlRegistry, defineOpaqueControl } from "./render/opaque.js";
export { ControlRendererRegistry } from "./render/custom.js";
