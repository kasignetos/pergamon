import fs from 'node:fs';
import path from 'node:path';
import { stripTypeScriptTypes } from 'node:module';

/** 递归收集需要发布到浏览器的 TS 模块，排除 Node-only 目录与测试。 */
export function walkTypeScript(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node') continue;
      files.push(...walkTypeScript(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
      files.push(full);
    }
  }
  return files;
}

/** 用 Node 26 的类型剥离生成浏览器 ESM，并把 .ts specifier 改为 .js。 */
export function buildBrowserModules({ modulesDist, roots }) {
  for (const { source, target } of roots) {
    for (const file of walkTypeScript(source)) {
      const relative = path.relative(source, file);
      const out = path.join(target, relative).replace(/\.ts$/, '.js');
      let code = stripTypeScriptTypes(fs.readFileSync(file, 'utf8'));
      code = code
        .replace(/(\bfrom\s*['"][^'"]+)\.ts(['"])/g, '$1.js$2')
        .replace(/(\bimport\s*\(\s*['"][^'"]+)\.ts(['"])/g, '$1.js$2');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, code);
    }
  }
}
