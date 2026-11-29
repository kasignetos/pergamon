import type { IRActionBinding } from './ir.ts';

/**
 * 把 JSONC 的 actions 数组规整成 IR action binding。
 * 无效项被丢弃；保留 activity/action/params/scope 四个公共字段。
 */
export function actionsFrom(value: unknown): IRActionBinding[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((item) => ({
    activity: String(item.activity ?? ''),
    action: String(item.action ?? ''),
    params: isRecord(item.params) ? item.params : undefined,
    scope: typeof item.scope === 'string' ? item.scope as IRActionBinding['scope'] : undefined,
  })).filter((item) => item.activity && item.action);
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
