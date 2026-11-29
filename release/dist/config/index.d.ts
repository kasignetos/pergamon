export * from './jsonc.js';
export * from './resolve.js';
export * from './validate.js';
export * from './types.js';
import { type PergamonResolveOptions, type ResolvedPergamon } from './resolve.js';
import type { PergamonIssue, PergamonValidationOptions } from './types.js';
/** 解析并校验后的入口；issues 不会自动抛出，由构建器决定策略。 */
export interface LoadedPergamon extends ResolvedPergamon {
    issues: PergamonIssue[];
}
/** 解析引用树后立即校验；调用者可据 issues 决定是否继续。 */
export declare function loadPergamon(entryFile: string, options?: PergamonResolveOptions & PergamonValidationOptions): Promise<LoadedPergamon>;
