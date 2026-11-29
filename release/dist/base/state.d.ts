export type StateMap = Record<string, string>;
export interface StateMachineDefinition {
    initial: string;
    /** event -> from -> to */
    transitions: Record<string, Record<string, string>>;
}
/** L2 的最小状态机：事件名对应 Control activity。 */
export declare class StateMachine {
    readonly definition: StateMachineDefinition;
    private current;
    constructor(definition: StateMachineDefinition);
    get state(): string;
    transition(event: string): string;
    reset(): void;
}
export declare const CONTROL_MACHINES: Record<string, StateMachineDefinition>;
export declare function machineFor(type: string): StateMachine;
