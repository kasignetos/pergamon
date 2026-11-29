/**
 * 最小 JSONC 解析器：注释、尾逗号、BOM。
 * 只用于配置；IR 永远输出严格 JSON。
 */
export declare class JSONCParseError extends Error {
    readonly file: string;
    readonly line: number;
    readonly column: number;
    constructor(message: string, file: string, line: number, column: number);
}
export declare function parseJSONC(text: string, file?: string): unknown;
