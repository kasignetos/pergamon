import { ActionRegistry, Environment } from "./message.js";
import { Scene } from "./scene-node.js";
import { createDefaultProviders } from "./providers.js";
export function createScene(site, route, options = {}) {
    return new Scene({
        site,
        route,
        actions: options.actions ?? new ActionRegistry(),
        environment: options.environment ?? new Environment(route.path),
        providers: options.providers ?? createDefaultProviders(),
        controlRenderers: options.controlRenderers,
        opaqueControls: options.opaqueControls,
        motion: options.motion,
    });
}
