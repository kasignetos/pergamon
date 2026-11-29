// 第一版发布包 + 最小样例验证。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const release = path.join(root, 'release');
const example = path.join(root, 'examples/minimal');
const checks = [];
function check(name, condition) {
  checks.push({ name, ok: Boolean(condition) });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`);
}
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(release, 'package.json'), 'utf8'));
  check('release name', pkg.name === 'pergamon');
  check('release version 0.1.0', pkg.version === '0.1.0');
  check('release base entry', fs.existsSync(path.join(release, 'dist/base/index.js')) && fs.existsSync(path.join(release, 'dist/base/index.d.ts')));
  check('release extensions entry', fs.existsSync(path.join(release, 'dist/base/extension.js')) && fs.existsSync(path.join(release, 'dist/base/extension.d.ts')));
  check('release schema', fs.existsSync(path.join(release, 'schema/pergamon.schema.json')));

  if (!fs.existsSync(path.join(example, 'node_modules/pergamon'))) {
    execFileSync('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], { cwd: example, stdio: 'ignore' });
  }
  execFileSync(process.execPath, ['build.mjs'], { cwd: example, stdio: 'pipe' });
  const html = fs.readFileSync(path.join(example, 'dist/index.html'), 'utf8');
  check('minimal heading', html.includes('Hello Pergamon'));
  check('minimal content', html.includes('This page is a JSONC entry'));
  check('minimal stylesheet', html.includes('/style.css'));
  check('minimal IR', fs.existsSync(path.join(example, 'dist/ir.json')));
  const failed = checks.filter((item) => !item.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} release checks passed`);
  process.exit(failed.length ? 1 : 0);
} catch (error) {
  console.error(error.stack || error.message);
  process.exit(1);
}
