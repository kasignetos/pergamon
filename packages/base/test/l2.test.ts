import assert from 'node:assert/strict';
import test from 'node:test';
import { buildL2Site, EMPTY_L2_CONTENT } from '../../../apps/l2/src/site.ts';
import { createL2Providers } from '../../../apps/l2/src/providers.ts';
import {
  Environment,
  SceneInspector,
  createScene,
  machineFor,
  validateIR,
  type Content,
  type Control,
} from '../src/index.ts';
import { renderStaticPage } from '../src/render/static.ts';
import { encodeIRBinary } from '../src/node/binary.ts';

test('L2 site has all five controls and providers', () => {
  const site = buildL2Site(EMPTY_L2_CONTENT);
  const result = validateIR(site);
  assert.equal(result.ok, true, result.errors.map((error) => `${error.path}: ${error.message}`).join('; '));
  const scene = createScene(site, site.routes[0], { providers: createL2Providers() });
  const types = new Set([...scene.nodes.values()].filter((node) => node.kind === 'control').map((node) => (node.ir as { type: string }).type));
  for (const type of ['link', 'button', 'switch', 'checkbox', 'slider', 'hamburger']) assert.equal(types.has(type), true, type);
  const providers = new Set([...scene.nodes.values()].filter((node) => node.kind === 'content').map((node) => (node.ir as { provider: string }).provider));
  assert.equal(providers.has('markdown'), true);
  assert.equal(providers.has('typst'), true);
  scene.dispose();
});

test('state machines transition on activities', () => {
  const machine = machineFor('switch');
  assert.equal(machine.state, 'off');
  assert.equal(machine.transition('change'), 'on');
  assert.equal(machine.transition('change'), 'off');
  const checkbox = machineFor('checkbox');
  assert.equal(checkbox.transition('change'), 'checked');
  const hamburger = machineFor('hamburger');
  assert.equal(hamburger.transition('toggle'), 'open');
});

test('inactive visual scope suppresses messages; keepAlive survives', () => {
  const site = buildL2Site(EMPTY_L2_CONTENT);
  const environment = new Environment(site.routes[0].path);
  const scene = createScene(site, site.routes[0], { environment, providers: createL2Providers() });
  const content = [...scene.nodes.values()].find((node) => node.kind === 'content') as Content;
  assert.ok(content);
  let received = 0;
  content.onMessage(() => { received += 1; });
  environment.dispatch({ type: 'ping', scope: site.routes[0].path });
  assert.equal(received, 1);
  content.scope.deactivate();
  environment.dispatch({ type: 'ping', scope: site.routes[0].path });
  assert.equal(received, 1, 'inactive content scope should not receive');
  content.scope.activate();
  environment.dispatch({ type: 'ping', scope: site.routes[0].path });
  assert.equal(received, 2);

  const keepAlive = scene.pageScope.child('keep-alive', 'functional', true);
  keepAlive.deactivate();
  assert.equal(keepAlive.isActive(), true, 'keepAlive controls survive offscreen deactivation');
  scene.dispose();
});

test('inspector reports controls, scopes, warnings and messages', () => {
  const site = buildL2Site(EMPTY_L2_CONTENT);
  const scene = createScene(site, site.routes[0], { providers: createL2Providers() });
  const inspector = new SceneInspector(scene);
  const snapshot = inspector.snapshot();
  assert.ok(snapshot.nodes > 10);
  assert.ok(snapshot.controls.some((control) => control.type === 'slider'));
  assert.ok(snapshot.scopes.length >= 5);
  assert.ok(Array.isArray(snapshot.warnings));
  const control = [...scene.nodes.values()].find((node) => node.kind === 'control' && (node.ir as { type: string }).type === 'button') as Control;
  control.send('test-message', { ok: true });
  assert.ok(inspector.recorder.all.some((message) => message.type === 'test-message'));
  inspector.dispose();
  scene.dispose();
});

test('L2 static export includes markdown and typst providers', () => {
  const site = buildL2Site(EMPTY_L2_CONTENT);
  const route = site.routes[0];
  const scene = createScene(site, route, { providers: createL2Providers() });
  const html = renderStaticPage(scene, {
    site,
    route,
    stylesheet: '/assets/l2/style.css',
    script: '/assets/l2/app.js',
  });
  assert.match(html, /p-content-block--markdown/);
  assert.match(html, /p-content-block--typst/);
  assert.match(html, /data-p-scope/);
  scene.dispose();
});

test('L2 binary stays compact', () => {
  const site = buildL2Site(EMPTY_L2_CONTENT);
  const binary = encodeIRBinary(site);
  assert.ok(binary.byteLength > 100);
  assert.ok(binary.byteLength < 40_000);
});
