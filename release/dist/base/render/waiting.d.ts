import type { Scene } from '../scene-node.js';
/** 宿主/action 可用它切换某元素的 waiting 状态。 */
export declare function setWaiting(target: HTMLElement, active: boolean): void;
/**
 * 将元素的 data-p-waiting 状态映射到 motion.loop。
 * Waiting 不是新对象：它是既有 target 上的状态；aria-busy 也在这里同步。
 */
export declare class WaitingIndicator {
    private readonly target;
    private readonly scene;
    private readonly token;
    private readonly observer?;
    private active;
    constructor(scene: Scene, target: HTMLElement, token: string);
    private sync;
    dispose(): void;
}
