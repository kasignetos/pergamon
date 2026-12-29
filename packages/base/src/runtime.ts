import type { IRRoute, IRSite } from './ir.ts';
import { ActionRegistry, Environment } from './message.ts';
import { Scene } from './scene-node.ts';
import { createDefaultProviders } from './providers.ts';
import type { ContentProviderRegistry } from './scene-node.ts';
import type { ControlRendererRegistry } from './render/custom.ts';
import type { OpaqueControlRegistry } from './render/opaque.ts';
import type { MotionController } from './motion.ts';

export interface CreateSceneOptions {
  actions?: ActionRegistry;
  environment?: Environment;
  providers?: ContentProviderRegistry;
  controlRenderers?: ControlRendererRegistry;
  opaqueControls?: OpaqueControlRegistry;
  motion?: MotionController;
}

export function createScene(site: IRSite, route: IRRoute, options: CreateSceneOptions = {}): Scene {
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
