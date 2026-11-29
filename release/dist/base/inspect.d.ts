import type { Scene } from './scene-node.js';
import type { Message } from './message.js';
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
    constructor(scene: Scene);
    snapshot(): InspectSnapshot;
    dispose(): void;
    private tree;
    private diagnostics;
}
