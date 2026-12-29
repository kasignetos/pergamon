/** 宿主/action 可用它切换某元素的 waiting 状态。 */
export function setWaiting(target, active) {
    target.dataset.pWaiting = String(active);
}
/**
 * 将元素的 data-p-waiting 状态映射到 motion.loop。
 * Waiting 不是新对象：它是既有 target 上的状态；aria-busy 也在这里同步。
 */
export class WaitingIndicator {
    target;
    scene;
    token;
    observer;
    active = false;
    constructor(scene, target, token) {
        this.scene = scene;
        this.target = target;
        this.token = token;
        this.sync();
        if (typeof MutationObserver !== 'undefined') {
            this.observer = new MutationObserver(() => this.sync());
            this.observer.observe(target, { attributes: true, attributeFilter: ['data-p-waiting'] });
        }
    }
    sync() {
        const active = this.target.dataset.pWaiting === 'true';
        if (active === this.active)
            return;
        this.active = active;
        this.target.setAttribute('aria-busy', String(active));
        this.scene.motion.loop(this.target, active, this.token);
    }
    dispose() {
        this.observer?.disconnect();
        if (this.active)
            this.scene.motion.loop(this.target, false, this.token);
        this.target.removeAttribute('aria-busy');
    }
}
