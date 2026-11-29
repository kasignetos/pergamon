/**
 * 最小 JSONC 解析器：注释、尾逗号、BOM。
 * 只用于配置；IR 永远输出严格 JSON。
 */
export class JSONCParseError extends Error {
    file;
    line;
    column;
    constructor(message, file, line, column) {
        super(`${file}:${line}:${column}: ${message}`);
        this.name = 'JSONCParseError';
        this.file = file;
        this.line = line;
        this.column = column;
    }
}
export function parseJSONC(text, file = '<jsonc>') {
    const source = String(text).replace(/^\uFEFF/, '');
    const withoutComments = stripComments(source);
    const normalized = stripTrailingCommas(withoutComments);
    try {
        return JSON.parse(normalized);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const position = jsonErrorPosition(normalized, message);
        throw new JSONCParseError(message, file, position.line, position.column);
    }
}
function stripComments(source) {
    let output = '';
    let inString = false;
    let escaped = false;
    for (let index = 0; index < source.length; index += 1) {
        const char = source[index];
        const next = source[index + 1];
        if (inString) {
            output += char;
            if (escaped)
                escaped = false;
            else if (char === '\\')
                escaped = true;
            else if (char === '"')
                inString = false;
            continue;
        }
        if (char === '"') {
            inString = true;
            output += char;
            continue;
        }
        if (char === '/' && next === '/') {
            while (index < source.length && source[index] !== '\n') {
                output += ' ';
                index += 1;
            }
            if (index < source.length)
                output += '\n';
            continue;
        }
        if (char === '/' && next === '*') {
            output += ' ';
            index += 2;
            while (index < source.length && !(source[index] === '*' && source[index + 1] === '/')) {
                output += source[index] === '\n' ? '\n' : ' ';
                index += 1;
            }
            if (index < source.length) {
                output += '  ';
                index += 1;
            }
            continue;
        }
        output += char;
    }
    return output;
}
function stripTrailingCommas(source) {
    let output = '';
    let inString = false;
    let escaped = false;
    for (let index = 0; index < source.length; index += 1) {
        const char = source[index];
        if (inString) {
            output += char;
            if (escaped)
                escaped = false;
            else if (char === '\\')
                escaped = true;
            else if (char === '"')
                inString = false;
            continue;
        }
        if (char === '"') {
            inString = true;
            output += char;
            continue;
        }
        if (char === ',') {
            let cursor = index + 1;
            while (cursor < source.length && /\s/.test(source[cursor]))
                cursor += 1;
            if (source[cursor] === '}' || source[cursor] === ']')
                continue;
        }
        output += char;
    }
    return output;
}
function jsonErrorPosition(source, message) {
    const match = message.match(/position\s+(\d+)/i);
    const offset = match ? Number(match[1]) : 0;
    const before = source.slice(0, Math.max(0, offset));
    const line = before.split('\n').length;
    const column = before.length - before.lastIndexOf('\n');
    return { line, column };
}
