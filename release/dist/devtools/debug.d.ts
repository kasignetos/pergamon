import { type Scene } from '../base/index.js';
export interface DevToolsEvent {
    type: 'navigation' | 'page-transition';
    at: number;
    from?: string;
    to?: string;
    direction?: 'forward' | 'back';
    phase?: 'start' | 'end' | 'cancel';
    token?: string;
}
export interface DebugWindowOptions {
    autoOpen?: boolean;
    showLauncher?: boolean;
    preferDialog?: boolean;
}
/**
 * 原生 DOM 调试窗口：优先 window.open 独立窗口，弹窗被拦截时回退到 <dialog>。
 * 不使用 canvas/自绘画布；所有控件都是浏览器原生 button/select/input。
 */
export declare class DebugWindow {
    private readonly host;
    private readonly options;
    private readonly launcher;
    private popup;
    private dialog;
    private container;
    private inspector;
    private scene;
    private timer;
    private offMotion;
    private offActions;
    private offMessages;
    private readonly logs;
    private tab;
    private selectedId;
    private filterKind;
    private filterText;
    private highlighted;
    private readonly onKey;
    constructor(host?: HTMLElement, options?: DebugWindowOptions);
    private ensureStyle;
    open(): void;
    close(): void;
    toggle(): void;
    bind(scene: Scene | null): void;
    event(event: DevToolsEvent): void;
    dispose(): void;
    private attachDocument;
    private openDialog;
    private bindUi;
    private log;
    private motion;
    private render;
    private treeRows;
    private detail;
    private activity;
    private opaqueRows;
    private logRows;
    private diagnostics;
    private findNode;
    private highlight;
    private clearHighlight;
    private teardownScene;
}
