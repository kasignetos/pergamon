import assert from 'node:assert/strict';
import test from 'node:test';
import { buildL3Site, EMPTY_L3_CONTENT } from '../../../apps/l3/src/site.ts';
import { createL3Providers } from '../../../apps/l3/src/providers.ts';
import {
  Environment,
  ResourceRegistry,
  Scope,
  ScopeUnion,
  createScene,
  useTimer,
  validateIR,
} from '../src/index.ts';
import { renderStaticPage } from '../src/render/static.ts';
import { encodeIRBinary } from '../src/node/binary.ts';

test('L3 site has gallery, five controls and providers', () => {
  const site = buildL3Site(EMPTY_L3_CONTENT);
  const result = validateIR(site);
  assert.equal(result.ok, true, result.errors.map((e) => `${e.path}: ${e.message}`).join('; '));
  assert.equal(site.routes.length, 5);
  assert.ok(site.routes.some((route) => route.path === '/l3/gallery'));
  const scene = createScene(site, site.routes[0], { providers: createL3Providers() });
  const types = new Set([...scene.nodes.values()].filter((n) => n.kind === 'control').map((n) => (n.ir as { type: string }).type));
  for (const type of ['link', 'button', 'switch', 'checkbox', 'slider', 'hamburger']) assert.equal(types.has(type), true, type);
  scene.dispose();
});

test('resource registry tracks and releases resources', () => {
  const registry = new ResourceRegistry();
  let released = 0;
  const handle = registry.acquire('timer', 't1', 1, () => { released += 1; });
  assert.equal(registry.snapshot().length, 1);
  assert.equal(handle.id, 't1');
  registry.release('t1');
  assert.equal(released, 1);
  assert.equal(registry.snapshot().length, 0);
  registry.acquire('font', 'f1', 'font', () => {});
  registry.dispose();
  assert.equal(registry.snapshot().length, 0);
});

test('scope timer is released with scope', async () => {
  const scope = new Scope('timer-scope', 'page');
  let ticks = 0;
  useTimer(scope, 'clock', () => { ticks += 1; }, 5);
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.ok(ticks >= 1);
  assert.ok(scope.registry.snapshot().some((resource) => resource.kind === 'timer'));
  scope.dispose();
  assert.equal(scope.registry.snapshot().length, 0);
});

test('scope union filters active visual/functional scopes', () => {
  const page = new Scope('page', 'page');
  const visual = page.child('visual', 'visual');
  const functional = page.child('functional', 'functional', true);
  const union = new ScopeUnion().add(visual).add(functional);
  assert.equal(union.active.length, 2);
  visual.deactivate();
  functional.deactivate();
  assert.equal(union.active.length, 1);
  assert.equal(union.active[0].id, 'functional');
});

test('L3 static export includes gallery and scoped content', () => {
  const site = buildL3Site(EMPTY_L3_CONTENT);
  const gallery = site.routes.find((route) => route.path === '/l3/gallery');
  assert.ok(gallery);
  const scene = createScene(site, gallery!, { providers: createL3Providers() });
  const html = renderStaticPage(scene, {
    site,
    route: gallery!,
    stylesheet: '/assets/l3/style.css',
    script: '/assets/l3/app.js',
  });
  assert.match(html, /Gallery/);
  assert.match(html, /data-p-scope/);
  scene.dispose();
});

test('L3 IR binary remains compact enough for static transfer', () => {
  const binary = encodeIRBinary(buildL3Site(EMPTY_L3_CONTENT));
  assert.ok(binary.byteLength > 100);
  assert.ok(binary.byteLength < 40_000);
});
