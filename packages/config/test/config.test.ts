import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  loadPergamon,
  parseJSONC,
  resolvePergamon,
  validatePergamon,
  formatPergamonIssues,
} from '../src/index.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

async function fixture() {
  return fs.mkdtemp(path.join(root, 'demo', '.tmp-config-'));
}

async function write(file: string, text: string): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, text, 'utf8');
}

test('JSONC supports comments, trailing commas and URL strings', () => {
  const value = parseJSONC(`{
    // a comment
    "url": "https://example.com/a//b",
    "items": [1, 2, 3,],
    /* block */
    "nested": { "ok": true, },
  }`, 'test.jsonc') as Record<string, unknown>;
  assert.equal(value.url, 'https://example.com/a//b');
  assert.deepEqual(value.items, [1, 2, 3]);
  assert.deepEqual(value.nested, { ok: true });
});

test('reference tree resolves $file and bare .jsonc paths', async () => {
  const dir = await fixture();
  try {
    await write(path.join(dir, 'pergamon.jsonc'), `{
      "pergamon": 1,
      "site": { "title": "Test" },
      "sources": { "home": { "provider": "markdown", "path": "words/home.md" } },
      "pages": {
        "home": { "$file": "./pages/home.jsonc" },
        "menu": "./pages/menu.jsonc"
      },
      "routes": { "/": "home", "/menu": "menu" }
    }`);
    await write(path.join(dir, 'pages/home.jsonc'), `{
      "title": "Home",
      "layout": "panorama",
      "blocks": [{ "content": "home", "layout": { "width": "68ch" } }]
    }`);
    await write(path.join(dir, 'pages/menu.jsonc'), `{
      "title": "Menu",
      "layout": "panorama",
      "blocks": [{ "content": "home" }]
    }`);
    const resolved = await resolvePergamon(path.join(dir, 'pergamon.jsonc'));
    const config = resolved.config as Record<string, any>;
    assert.equal(config.pages.home.title, 'Home');
    assert.equal(config.pages.menu.title, 'Menu');
    assert.ok(resolved.files.length >= 3);
    const loaded = await loadPergamon(path.join(dir, 'pergamon.jsonc'), { providerIds: ['markdown'] });
    assert.deepEqual(loaded.issues, []);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('cycle and outside-root references are rejected', async () => {
  const dir = await fixture();
  const outside = path.join(root, 'demo', `.tmp-outside-${Date.now()}.jsonc`);
  try {
    await write(path.join(dir, 'pergamon.jsonc'), `{
      "pergamon": 1,
      "site": { "title": "Cycle" },
      "sources": {},
      "pages": { "home": { "$file": "./a.jsonc" } },
      "routes": { "/": "home" }
    }`);
    await write(path.join(dir, 'a.jsonc'), `{ "$file": "./b.jsonc" }`);
    await write(path.join(dir, 'b.jsonc'), `{ "$file": "./a.jsonc" }`);
    await assert.rejects(
      () => resolvePergamon(path.join(dir, 'pergamon.jsonc')),
      (error: any) => error.code === 'REF_CYCLE',
    );

    await write(path.join(dir, 'pergamon.jsonc'), `{
      "pergamon": 1,
      "site": { "title": "Outside" },
      "sources": {},
      "pages": { "home": { "$file": "../outside.jsonc" } },
      "routes": { "/": "home" }
    }`);
    await write(outside, '{ "title": "outside" }');
    await assert.rejects(
      () => resolvePergamon(path.join(dir, 'pergamon.jsonc')),
      (error: any) => error.code === 'REF_OUTSIDE_ROOT',
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
    await fs.rm(outside, { force: true });
  }
});

test('config validation reports missing source, provider and route target', () => {
  const issues = validatePergamon({
    pergamon: 1,
    site: { title: 'Bad' },
    sources: { home: { provider: 'unknown', path: 'home.md' } },
    pages: { home: { title: 'Home', blocks: [{ content: 'missing' }] } },
    routes: { '/': 'nope' },
  }, { providerIds: ['markdown'] });
  assert.ok(issues.some((issue) => issue.code === 'PROVIDER_UNKNOWN'));
  assert.ok(issues.some((issue) => issue.code === 'BLOCK_MISSING_SOURCE'));
  assert.ok(issues.some((issue) => issue.code === 'ROUTE_MISSING_PAGE'));
});

test('$file nodes cannot have sibling keys', async () => {
  const dir = await fixture();
  try {
    await write(path.join(dir, 'pergamon.jsonc'), `{
      "pergamon": 1,
      "site": { "title": "Bad ref" },
      "sources": {},
      "pages": { "home": { "$file": "./home.jsonc", "title": "nope" } },
      "routes": { "/": "home" }
    }`);
    await write(path.join(dir, 'home.jsonc'), '{ "title": "Home", "blocks": [] }');
    await assert.rejects(
      () => resolvePergamon(path.join(dir, 'pergamon.jsonc')),
      (error: any) => error.code === 'REF_INVALID',
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('element diagnostics cover required fields, actions and unknown keys', () => {
  const issues = validatePergamon({
    pergamon: 1,
    site: { title: 'Elements' },
    sources: { home: { provider: 'markdown', path: 'home.md' } },
    pages: {
      lab: {
        title: 'Lab',
        elements: [
          { type: 'heading' },
          { type: 'content', source: 'missing' },
          { type: 'button', label: 'Go', actions: [{ activity: 'activate', action: 'go', typo: true }] },
          { type: 'switch', label: 'Mode', actions: [{ activity: 'activate', action: 'go' }] },
          { type: 'layer', children: [] },
          { type: 'heading', text: 'Hi', unknownKey: true },
        ],
      },
    },
    routes: { '/lab': 'lab' },
  }, { providerIds: ['markdown'], strict: true });
  assert.ok(issues.some((issue) => issue.code === 'ELEMENT_REQUIRED'));
  assert.ok(issues.some((issue) => issue.code === 'ELEMENT_SOURCE'));
  assert.ok(issues.some((issue) => issue.code === 'ELEMENT_KEY'));
  assert.ok(issues.some((issue) => issue.code === 'ACTION_ACTIVITY'));
  assert.ok(issues.some((issue) => issue.code === 'ACTION_KEY'));
  assert.ok(issues.some((issue) => issue.code === 'ELEMENT_TOP_LAYER'));
});

test('schema has recursive element definitions', async () => {
  const schema = JSON.parse(await fs.readFile(path.join(root, 'packages/config/schema/pergamon.schema.json'), 'utf8'));
  assert.equal(schema.$defs.element.allOf.length, 2);
  assert.ok(schema.$defs.elementVariantHeading);
  assert.ok(schema.$defs.elementVariantContainer);
  assert.ok(schema.$defs.elementVariantCustom);
});


test('formatPergamonIssues includes severity, code and JSONC path', () => {
  const issues = validatePergamon({
    pergamon: 1,
    site: { title: '' },
    sources: {},
    pages: { home: { title: 'Home', blocks: [{ content: 'missing' }] } },
    routes: { '/': 'home' },
  });
  const text = formatPergamonIssues(issues);
  assert.match(text, /ERROR SITE_TITLE site\.title/);
  assert.match(text, /ERROR BLOCK_MISSING_SOURCE pages\.home\.blocks\[0\]\.content/);
});

test('motion tokens are validated as config objects', () => {
  const base = {
    pergamon: 1,
    site: { title: 'Motion' },
    sources: {},
    pages: {
      home: {
        title: 'Home',
        elements: [
          { type: 'button', label: 'Go', motion: { transition: 'motion.press' } },
        ],
      },
    },
    routes: { '/': 'home' },
  };
  const valid = validatePergamon(base, { strict: true });
  assert.equal(valid.filter((issue) => issue.severity === 'error').length, 0);
  const invalid = validatePergamon({
    ...base,
    pages: { home: { title: 'Home', elements: [{ type: 'button', label: 'Go', motion: 'nope' }] } },
  }, { strict: true });
  assert.ok(invalid.some((issue) => issue.code === 'MOTION_OBJECT'));
});

test('motion token and profile diagnostics use registered lists', () => {
  const config = {
    pergamon: 1,
    site: { title: 'Motion registry' },
    sources: {},
    pages: {
      home: {
        title: 'Home',
        elements: [{ type: 'button', label: 'Go', motion: { transition: 'custom.press' } }],
      },
    },
    routes: { '/': 'home' },
  };
  const valid = validatePergamon(config as any, { motionTokens: ['custom.press'] });
  assert.equal(valid.some((issue) => issue.code === 'MOTION_UNKNOWN'), false);
  const invalid = validatePergamon(config as any, { motionTokens: ['motion.press'] });
  assert.ok(invalid.some((issue) => issue.code === 'MOTION_UNKNOWN'));
});
