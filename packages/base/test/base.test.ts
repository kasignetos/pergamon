import assert from 'node:assert/strict';
import test from 'node:test';
import { buildL1Site } from '../../../apps/l1/src/site.ts';
import {
  ActionRegistry,
  ContentProviderRegistry,
  Environment,
  createScene,
  createDefaultProviders,
  validateIR,
  stringifyIR,
  type Content,
  type Control,
} from '../src/index.ts';
import { encodeIRBinary, decodeIRBinary } from '../src/node/binary.ts';
import { renderStaticPage } from '../src/render/static.ts';
import { renderSceneMarkup } from '../src/render/markup.ts';
import { anchorStyle, grid, row, column, layoutStyle } from '../src/layout.ts';
import { buildTinySite } from './fixtures.ts';

test('L1 site validates', () => {
  const site = buildL1Site();
  const result = validateIR(site);
  assert.equal(result.ok, true, result.errors.map((error) => `${error.path}: ${error.message}`).join('; '));
  assert.equal(site.routes.length, 4);
  assert.deepEqual(site.routes.map((route) => route.path), [
    '/l1/index', '/l1/menu', '/l1/about', '/l1/index/hello',
  ]);
});

test('IR binary round-trips and compresses', () => {
  const site = buildL1Site();
  const json = stringifyIR(site);
  const binary = encodeIRBinary(site);
  const decoded = decodeIRBinary(binary);
  assert.deepEqual(decoded, JSON.parse(JSON.stringify(site)));
  assert.ok(binary.byteLength < Buffer.byteLength(json) / 4, `${binary.byteLength} should be much smaller than ${Buffer.byteLength(json)}`);
});

test('invalid IR is rejected with a path', () => {
  const site = buildTinySite({ duplicateId: true });
  const result = validateIR(site);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.message.includes('duplicate id')));
});

test('anchor and layout extensions', () => {
  const center = anchorStyle({ anchor: 'center', offset: { x: 10, y: -4 }, size: { width: 200 } });
  assert.equal(center.left, '50%');
  assert.equal(center.top, '50%');
  assert.match(String(center.transform), /50%/);
  assert.equal(center.width, '200px');

  const rowStyle = layoutStyle(row({ gap: 12, wrap: true }));
  assert.equal(rowStyle.display, 'flex');
  assert.equal(rowStyle.flexDirection, 'row');
  assert.equal(rowStyle.flexWrap, 'wrap');
  assert.equal(rowStyle.gap, '12px');

  const columnStyle = layoutStyle(column({ gap: 8 }));
  assert.equal(columnStyle.flexDirection, 'column');

  const gridStyle = layoutStyle(grid(3, { gap: 10 }));
  assert.equal(gridStyle.display, 'grid');
  assert.equal(gridStyle.gridTemplateColumns, 'repeat(3, minmax(0, 1fr))');
});

test('scene exposes parent/container/layer queries and messages', () => {
  const site = buildTinySite();
  const route = site.routes[0];
  const environment = new Environment(route.path);
  const actions = new ActionRegistry();
  const scene = createScene(site, route, { environment, actions });
  const entry = [...scene.nodes.values()].find((node) => node.kind === 'control' && (node as Control).state.href === '/child') as Control;
  assert.ok(entry, 'entry control exists');
  assert.ok(entry.queryParentElement()?.id.startsWith('layer'));
  assert.ok(entry.queryContainerElement().size >= 1);
  assert.ok(entry.queryLayerElement().size >= 1);

  let received = 0;
  environment.subscribe((message) => {
    if (message.type === 'ping') received += 1;
  }, route.path);
  entry.send('ping', { ok: true });
  assert.equal(received, 1);

  let navigated = '';
  actions.register('navigate', (context) => {
    navigated = String(context.params?.href ?? '');
  });
  entry.invoke('activate', { href: '/child' });
  assert.equal(navigated, '/child');
  scene.dispose();
});

test('markup keeps layer order and does not add peer z-index', () => {
  const site = buildTinySite();
  const scene = createScene(site, site.routes[0]);
  const html = renderSceneMarkup(scene);
  assert.match(html, /data-p-root/);
  assert.match(html, /class="p-canvas p-layer/);
  assert.match(html, /data-p-id="tile-a"/);
  assert.ok(html.indexOf('data-p-id="tile-a"') < html.indexOf('data-p-id="tile-b"'), 'same-layer order follows insertion');
  const slot = html.match(/<div class="p-slot"[^>]*data-p-slot-for="tile-a"[^>]*>/)?.[0] ?? '';
  assert.equal(/z-index/.test(slot), false, 'same-layer slots have no z-index');
  scene.dispose();
});

test('static page contains initial content and manifest', () => {
  const site = buildL1Site();
  const route = site.routes[0];
  const scene = createScene(site, route);
  const html = renderStaticPage(scene, {
    site,
    route,
    stylesheet: '/assets/l1/style.css',
    script: '/assets/l1/app.js',
  });
  assert.match(html, /data-p-root/);
  assert.match(html, /window\.__SITE_IR__/);
  assert.match(html, /Index/);
  scene.dispose();
});

test('content bridge can register a custom provider', () => {
  const site = buildTinySite();
  const providers = createDefaultProviders();
  providers.register({
    id: 'bridge',
    render({ node }) {
      return `<div class="bridge" data-p-id="${node.id}">bridged:${String(node.body)}</div>`;
    },
  });
  const scene = createScene(site, site.routes[0], { providers });
  const bridge = scene.find('bridge-content');
  assert.ok(bridge);
  assert.match(providers.render(bridge as Content), /bridged:/);
  scene.dispose();
});
