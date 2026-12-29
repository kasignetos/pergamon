export * from './jsonc.ts';
export * from './resolve.ts';
export * from './validate.ts';
export * from './types.ts';

import { resolvePergamon, type PergamonResolveOptions, type ResolvedPergamon } from './resolve.ts';
import { validatePergamon } from './validate.ts';
import type { PergamonIssue, PergamonValidationOptions } from './types.ts';

/** 解析并校验后的入口；issues 不会自动抛出，由构建器决定策略。 */
export interface LoadedPergamon extends ResolvedPergamon {
  issues: PergamonIssue[];
}

/** 解析引用树后立即校验；调用者可据 issues 决定是否继续。 */
export async function loadPergamon(
  entryFile: string,
  options: PergamonResolveOptions & PergamonValidationOptions = {},
): Promise<LoadedPergamon> {
  const resolved = await resolvePergamon(entryFile, options);
  const issues = validatePergamon(resolved.config, {
    providerIds: options.providerIds,
    elementTypes: options.elementTypes,
    motionTokens: options.motionTokens,
    motionProfiles: options.motionProfiles,
    strict: options.strict,
  });
  return { ...resolved, issues };
}
