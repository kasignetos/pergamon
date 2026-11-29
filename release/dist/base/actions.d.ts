import type { IRActionBinding } from './ir.js';
/**
 * 把 JSONC 的 actions 数组规整成 IR action binding。
 * 无效项被丢弃；保留 activity/action/params/scope 四个公共字段。
 */
export declare function actionsFrom(value: unknown): IRActionBinding[];
