export * from "./jsonc.js";
export * from "./resolve.js";
export * from "./validate.js";
export * from "./types.js";
import { resolvePergamon } from "./resolve.js";
import { validatePergamon } from "./validate.js";
/** 解析引用树后立即校验；调用者可据 issues 决定是否继续。 */
export async function loadPergamon(entryFile, options = {}) {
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
