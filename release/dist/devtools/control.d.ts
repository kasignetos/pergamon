import type { OpaqueControlDefinition } from '../base/index.js';
import type { ElementBuilder } from '../compiler/types.js';
import { DebugWindow, type DebugWindowOptions } from './debug.js';
/** 安装/获取一个 dev window；opaque launcher 与 runtime 共享同一实例。 */
export declare function installDevTools(host?: HTMLElement, options?: DebugWindowOptions): DebugWindow;
export declare function getInstalledDevTools(): DebugWindow | null;
/** JSONC 元素 builder：只产生 IR，不直接打开调试器。 */
export declare const devtoolsElement: ElementBuilder;
/** Opaque launcher：private surface 里是一个原生 button。 */
export declare const devtoolsOpaque: OpaqueControlDefinition;
