// Build a single publishable `pergamon` 0.1.0 package from the monorepo sources.
// JS + .d.ts are emitted with the TypeScript compiler; no network.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const build = path.join(root, '.release-build');
const release = path.join(root, 'release');
const src = path.join(build, 'src');
const tscCandidates = [
  process.env.TSC,
  path.join(root, 'node_modules/typescript/lib/tsc.js'),
  '/home/tomato/.local/share/zed/extensions/work/html/node_modules/typescript/lib/tsc.js',
].filter(Boolean);
const tscFile = tscCandidates.find((candidate) => fs.existsSync(candidate));
const tsc = tscFile || 'tsc';
const typeRootCandidates = [
  process.env.TYPE_ROOTS,
  path.join(root, 'node_modules/@types'),
  '/home/tomato/.local/share/zed/extensions/work/html/node_modules/@types',
].filter(Boolean);
const typeRoots = typeRootCandidates.find((candidate) => fs.existsSync(candidate));

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(source, target);
    else fs.copyFileSync(source, target);
  }
}

function rewritePackageImports(file) {
  let code = fs.readFileSync(file, 'utf8');
  code = code.replace(/\.\.\/\.\.\/base\/src\/([^'"]+)\.ts/g, '../base/$1.ts');
  code = code.replace(/\.\.\/\.\.\/config\/src\/([^'"]+)\.ts/g, '../config/$1.ts');
  code = code.replace(/\.\.\/\.\.\/compiler\/src\/([^'"]+)\.ts/g, '../compiler/$1.ts');
  fs.writeFileSync(file, code);
}

fs.rmSync(build, { recursive: true, force: true });
fs.rmSync(release, { recursive: true, force: true });
fs.mkdirSync(src, { recursive: true });
fs.mkdirSync(release, { recursive: true });

copyDir(path.join(root, 'packages/base/src'), path.join(src, 'base'));
copyDir(path.join(root, 'packages/config/src'), path.join(src, 'config'));
copyDir(path.join(root, 'packages/compiler/src'), path.join(src, 'compiler'));
copyDir(path.join(root, 'packages/runtime/src'), path.join(src, 'runtime'));
copyDir(path.join(root, 'packages/devtools/src'), path.join(src, 'devtools'));
for (const packageName of ['compiler', 'runtime', 'devtools']) {
  for (const file of fs.readdirSync(path.join(src, packageName))) {
    if (file.endsWith('.ts')) rewritePackageImports(path.join(src, packageName, file));
  }
}
fs.writeFileSync(path.join(src, 'index.ts'), "export * from './base/index.ts';\n", 'utf8');

const tsconfig = {
  compilerOptions: {
    target: 'ES2022',
    module: 'NodeNext',
    moduleResolution: 'NodeNext',
    lib: ['ES2022', 'DOM', 'DOM.Iterable'],
    strict: true,
    declaration: true,
    declarationMap: false,
    sourceMap: false,
    outDir: path.join(release, 'dist'),
    rootDir: src,
    skipLibCheck: true,
    esModuleInterop: true,
    allowImportingTsExtensions: true,
    rewriteRelativeImportExtensions: true,
    ...(typeRoots ? { typeRoots: [typeRoots] } : {}),
    types: ['node'],
  },
  include: [path.join(src, '**/*.ts')],
};
fs.writeFileSync(path.join(build, 'tsconfig.json'), JSON.stringify(tsconfig, null, 2), 'utf8');
execFileSync(tscFile ? process.execPath : 'tsc', tscFile ? [tscFile, '-p', path.join(build, 'tsconfig.json')] : ['-p', path.join(build, 'tsconfig.json')], { stdio: 'inherit' });

// tsc's rewriteRelativeImportExtensions currently leaves .ts in .d.ts; publish .js specifiers.
function rewriteDeclarations(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) rewriteDeclarations(full);
    else if (entry.name.endsWith('.d.ts')) {
      let code = fs.readFileSync(full, 'utf8');
      code = code.replace(/(['"])(\.{1,2}\/[^'"]+?)\.ts\1/g, '$1$2.js$1');
      fs.writeFileSync(full, code);
    }
  }
}
rewriteDeclarations(path.join(release, 'dist'));

copyDir(path.join(root, 'packages/base/styles'), path.join(release, 'styles'));
copyDir(path.join(root, 'packages/config/schema'), path.join(release, 'schema'));
copyDir(path.join(root, 'packages/typst'), path.join(release, 'typst'));
fs.copyFileSync(path.join(root, 'tools/release-README.md'), path.join(release, 'README.md'));

const pkg = {
  name: 'pergamon',
  version: '0.1.0',
  type: 'module',
  description: 'Pergamon three-primitive static web framework',
  license: 'UNLICENSED',
  engines: { node: '>=20' },
  main: './dist/index.js',
  types: './dist/index.d.ts',
  exports: {
    '.': { types: './dist/index.d.ts', import: './dist/index.js' },
    './base': { types: './dist/base/index.d.ts', import: './dist/base/index.js' },
    './base/extensions': { types: './dist/base/extension.d.ts', import: './dist/base/extension.js' },
    './base/node': { types: './dist/base/node/index.d.ts', import: './dist/base/node/index.js' },
    './config': { types: './dist/config/index.d.ts', import: './dist/config/index.js' },
    './compiler': { types: './dist/compiler/index.d.ts', import: './dist/compiler/index.js' },
    './runtime': { types: './dist/runtime/index.d.ts', import: './dist/runtime/index.js' },
    './devtools': { types: './dist/devtools/index.d.ts', import: './dist/devtools/index.js' },
    './schema/pergamon.schema.json': './schema/pergamon.schema.json',
    './styles/base.css': './styles/base.css',
    './typst/pergamon.typ': './typst/pergamon.typ',
    './package.json': './package.json',
  },
  files: ['dist', 'styles', 'schema', 'typst', 'README.md'],
  sideEffects: ['*.css'],
};
fs.writeFileSync(path.join(release, 'package.json'), JSON.stringify(pkg, null, 2) + '\n', 'utf8');
console.log(`release built: ${release}`);
console.log(`  tsc: ${tsc}`);
console.log(`  files: ${fs.readdirSync(release).join(', ')}`);
