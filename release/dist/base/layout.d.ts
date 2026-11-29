import type { IRLayout, IRPosition, IRSize } from './ir.js';
export type StyleMap = Record<string, string | number | undefined>;
export declare function length(value: number | string | undefined): string | undefined;
export declare function sizeStyle(size: IRSize | undefined): StyleMap;
/** 核心只有锚点；row/column/grid 是 layout 扩展，不进入原语类。 */
export declare function anchorStyle(position: IRPosition | undefined): StyleMap;
export declare function overflowStyle(position: IRPosition | undefined): StyleMap;
export declare function row(options?: Omit<IRLayout, 'type'>): IRLayout;
export declare function column(options?: Omit<IRLayout, 'type'>): IRLayout;
export declare function grid(columns: number | string, options?: Omit<IRLayout, 'type' | 'columns'>): IRLayout;
export declare function layoutStyle(layout: IRLayout | undefined): StyleMap;
export declare function isFlowLayout(layout: IRLayout | undefined): boolean;
