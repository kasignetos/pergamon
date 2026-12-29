import type { Scene } from './scene-node.js';
import type { ActionTrace, Message } from './message.js';
import type { ScopeSnapshot } from './scope.js';
export interface InspectWarning {
    code: string;
    message: string;
    id?: string;
}
export interface InspectNode {
    id: string;
    kind: string;
    type: string;
    depth: number;
    children: InspectNode[];
    detail?: string;
    scopeId?: string;
    scopeActive?: boolean;
    resources?: number;
    opaque?: boolean;
}
export interface InspectControl {
    id: string;
    type: string;
    status: string;
    actions: string[];
}
export interface InspectSnapshot {
    route: string;
    nodes: number;
    scopes: ScopeSnapshot[];
    warnings: InspectWarning[];
    tree: InspectNode;
    controls: InspectControl[];
    messages: Message[];
    actions: ActionTrace[];
}
export declare class MessageRecorder {
    private readonly messages;
    private readonly limit;
    private unsubscribe;
    constructor(scene: Scene, limit?: number);
    get all(): Message[];
    clear(): void;
    dispose(): void;
}
export declare class SceneInspector {
    readonly scene: Scene;
    readonly recorder: MessageRecorder;
    private readonly actions;
    private readonly offActions;
    constructor(scene: Scene);
    snapshot(): InspectSnapshot;
    dispose(): void;
    private tree;
    private diagnostics;
}
