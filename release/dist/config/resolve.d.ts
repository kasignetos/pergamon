export interface PergamonResolveOptions {
    rootDir?: string;
    maxDepth?: number;
    /** 默认禁止引用到入口所在项目目录之外。 */
    allowOutsideRoot?: boolean;
}
export interface PergamonFileRecord {
    file: string;
    order: number;
}
export interface ResolvedPergamon {
    entryFile: string;
    rootDir: string;
    config: unknown;
    files: PergamonFileRecord[];
}
export declare class PergamonReferenceError extends Error {
    readonly code: string;
    readonly file: string;
    constructor(code: string, message: string, file: string);
}
export declare function resolvePergamon(entryFile: string, options?: PergamonResolveOptions): Promise<ResolvedPergamon>;
/** 明确的 $file 节点优先；裸字符串以 .jsonc 结尾也被视为配置引用。 */
export declare function isConfigReferenceString(value: string): boolean;
