import assert from 'node:assert/strict';
import test from 'node:test';
import { ActionRegistry, Control, SceneInspector, createScene } from '../src/index.ts';
import { buildTinySite } from './fixtures.ts';

test('action registry emits trace for executed actions', () => {
  const actions = new ActionRegistry();
  const traces: string[] = [];
  actions.onRun((trace) => traces.push(trace.action));
  actions.run('demo', { sourceId: 'source-a', params: { value: 1 } });
  assert.deepEqual(traces, ['demo']);
});

test('scene inspector records actions and marks opaque boundary shape', () => {
  const site = buildTinySite();
  const scene = createScene(site, site.routes[0]);
  const inspector = new SceneInspector(scene);
  const control = scene.find('tile-a') as Control;
  control.invoke('activate', { href: '/child' });
  const snapshot = inspector.snapshot();
  assert.ok(snapshot.actions.some((action) => action.action === 'navigate'));
  assert.equal(snapshot.tree.opaque, false);
  assert.ok(snapshot.tree.children.length > 0);
  inspector.dispose();
  scene.dispose();
});
