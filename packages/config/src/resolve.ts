import fs from 'node:fs/promises';
import path from 'node:path';
import { parseJSONC } from './jsonc.ts';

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

export class PergamonReferenceError extends Error {
  readonly code: string;
  readonly file: string;

  constructor(code: string, message: string, file: string) {
    super(`${code}: ${message} (${file})`);
    this.name = 'PergamonReferenceError';
    this.code = code;
    this.file = file;
  }
}

export async function resolvePergamon(
  entryFile: string,
  options: PergamonResolveOptions = {},
): Promise<ResolvedPergamon> {
  const entry = path.resolve(entryFile);
  const rootDir = path.resolve(options.rootDir ?? path.dirname(entry));
  const resolver = new Resolver(rootDir, options.maxDepth ?? 64, Boolean(options.allowOutsideRoot));
  const config = await resolver.load(entry, []);
  return {
    entryFile: entry,
    rootDir,
    config,
    files: resolver.files,
  };
}

class Resolver {
  readonly rootDir: string;
  readonly maxDepth: number;
  readonly allowOutsideRoot: boolean;
  readonly cache = new Map<string, unknown>();
  readonly files: PergamonFileRecord[] = [];

  constructor(rootDir: string, maxDepth: number, allowOutsideRoot: boolean) {
    this.rootDir = rootDir;
    this.maxDepth = maxDepth;
    this.allowOutsideRoot = allowOutsideRoot;
  }

  async load(file: string, stack: string[]): Promise<unknown> {
    const absolute = path.resolve(file);
    this.assertInside(absolute);
    if (stack.includes(absolute)) {
      throw new PergamonReferenceError(
        'REF_CYCLE',
        `reference cycle: ${[...stack, absolute].map((item) => path.relative(this.rootDir, item)).join(' -> ')}`,
        absolute,
      );
    }
    if (this.cache.has(absolute)) return this.cache.get(absolute);
    if (stack.length >= this.maxDepth) {
      throw new PergamonReferenceError('REF_DEPTH', `reference depth exceeds ${this.maxDepth}`, absolute);
    }
    let text: string;
    try {
      text = await fs.readFile(absolute, 'utf8');
    } catch (error) {
      throw new PergamonReferenceError('REF_MISSING', error instanceof Error ? error.message : String(error), absolute);
    }
    const parsed = parseJSONC(text, absolute);
    const resolved = await this.resolveValue(parsed, absolute, [...stack, absolute]);
    this.cache.set(absolute, resolved);
    this.files.push({ file: absolute, order: this.files.length });
    return resolved;
  }

  private async resolveValue(value: unknown, currentFile: string, stack: string[]): Promise<unknown> {
    if (typeof value === 'string') {
      if (isConfigReferenceString(value)) return this.load(path.resolve(path.dirname(currentFile), value), stack);
      return value;
    }
    if (Array.isArray(value)) {
      const result = [];
      for (const item of value) result.push(await this.resolveValue(item, currentFile, stack));
      return result;
    }
    if (value && typeof value === 'object') {
      const object = value as Record<string, unknown>;
      if (typeof object.$file === 'string') {
        const extras = Object.keys(object).filter((key) => key !== '$file' && key !== '$comment');
        if (extras.length > 0) {
          throw new PergamonReferenceError('REF_INVALID', `$file node cannot have sibling keys: ${extras.join(', ')}`, currentFile);
        }
        return this.load(path.resolve(path.dirname(currentFile), object.$file), stack);
      }
      const result: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(object)) result[key] = await this.resolveValue(item, currentFile, stack);
      return result;
    }
    return value;
  }

  private assertInside(file: string): void {
    if (this.allowOutsideRoot) return;
    const relative = path.relative(this.rootDir, file);
    if (relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))) return;
    throw new PergamonReferenceError('REF_OUTSIDE_ROOT', `reference escapes project root: ${file}`, file);
  }
}

/** 明确的 $file 节点优先；裸字符串以 .jsonc 结尾也被视为配置引用。 */
export function isConfigReferenceString(value: string): boolean {
  const text = value.trim();
  if (!text || /^https?:\/\//i.test(text) || text.includes('\n')) return false;
  return /\.jsonc$/i.test(text);
}
