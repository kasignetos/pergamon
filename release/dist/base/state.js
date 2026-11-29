/** L2 的最小状态机：事件名对应 Control activity。 */
export class StateMachine {
    definition;
    current;
    constructor(definition) {
        this.definition = definition;
        this.current = definition.initial;
    }
    get state() {
        return this.current;
    }
    transition(event) {
        const map = this.definition.transitions[event];
        const next = map?.[this.current];
        if (next)
            this.current = next;
        return this.current;
    }
    reset() {
        this.current = this.definition.initial;
    }
}
export const CONTROL_MACHINES = {
    link: {
        initial: 'idle',
        transitions: {
            activate: { idle: 'active', hover: 'active', active: 'idle' },
        },
    },
    button: {
        initial: 'idle',
        transitions: {
            activate: { idle: 'active', active: 'active' },
        },
    },
    switch: {
        initial: 'off',
        transitions: {
            change: { off: 'on', on: 'off' },
        },
    },
    checkbox: {
        initial: 'unchecked',
        transitions: {
            change: { unchecked: 'checked', checked: 'unchecked' },
        },
    },
    slider: {
        initial: 'idle',
        transitions: {
            input: { idle: 'active', active: 'active' },
            change: { active: 'idle', idle: 'idle' },
        },
    },
    hamburger: {
        initial: 'closed',
        transitions: {
            toggle: { closed: 'open', open: 'closed' },
        },
    },
};
export function machineFor(type) {
    return new StateMachine(CONTROL_MACHINES[type] ?? { initial: 'idle', transitions: {} });
}
