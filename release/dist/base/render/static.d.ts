import type { IRSite, IRRoute } from '../ir.js';
import type { Scene } from '../scene-node.js';
export interface StaticPageOptions {
    site: IRSite;
    route: IRRoute;
    stylesheet: string;
    script: string;
    initialState?: Record<string, unknown>;
    lang?: string;
    head?: string;
}
export declare function renderStaticPage(scene: Scene, options: StaticPageOptions): string;
export declare function renderStaticFragment(scene: Scene): string;
export declare function jsonForScript(value: unknown): string;
