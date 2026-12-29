import type { IRRoute, IRSite } from './ir.js';
import { ActionRegistry, Environment } from './message.js';
import { Scene } from './scene-node.js';
import type { ContentProviderRegistry } from './scene-node.js';
import type { ControlRendererRegistry } from './render/custom.js';
import type { OpaqueControlRegistry } from './render/opaque.js';
import type { MotionController } from './motion.js';
export interface CreateSceneOptions {
    actions?: ActionRegistry;
    environment?: Environment;
    providers?: ContentProviderRegistry;
    controlRenderers?: ControlRendererRegistry;
    opaqueControls?: OpaqueControlRegistry;
    motion?: MotionController;
}
export declare function createScene(site: IRSite, route: IRRoute, options?: CreateSceneOptions): Scene;
