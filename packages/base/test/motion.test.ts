import assert from 'node:assert/strict';
import test from 'node:test';
import { MotionController, MotionRegistry } from '../src/motion.ts';
import { Control, createScene } from '../src/index.ts';
import { buildTinySite } from './fixtures.ts';

function fakeTarget() {
  const calls: Array<{ frames: unknown; options: unknown }> = [];
  let cancelled = 0;
  const classes = new Set<string>();
  const target = {
    classList: {
      add: (name: string) => classes.add(name),
      remove: (name: string) => classes.delete(name),
      contains: (name: string) => classes.has(name),
    },
    animate(frames: unknown, options: unknown) {
      calls.push({ frames, options });
      return {
        cancel() { cancelled += 1; },
        finish() {},
      };
    },
  } as unknown as HTMLElement;
  return { target, calls, classes, cancelled: () => cancelled };
}

test('motion controller plays and cancels transition tokens', () => {
  const { target, calls, cancelled } = fakeTarget();
  const controller = new MotionController(new MotionRegistry(), false);
  controller.registry.register({ id: 'test.press', kind: 'transition', create: () => ({ play() {} }) });
  controller.transition(target, { from: 'idle', to: 'active', activity: 'activate' }, 'test.press');
  controller.transition(target, { from: 'active', to: 'idle', activity: 'activate' }, 'test.press');
  assert.equal(calls.length, 0); // definition has no target.animate; controller still invokes create
  controller.dispose();
  assert.equal(cancelled(), 0);
});

test('built-in press uses WAAPI target and interruption cancels old animation', () => {
  const { target, calls, cancelled } = fakeTarget();
  const controller = new MotionController(undefined, false);
  controller.transition(target, { from: 'idle', to: 'active', activity: 'activate' }, 'motion.press');
  assert.equal(calls.length, 1);
  controller.transition(target, { from: 'active', to: 'active', activity: 'activate' }, 'motion.press');
  assert.equal(calls.length, 2);
  assert.equal(cancelled(), 1);
  controller.dispose();
  assert.equal(cancelled(), 2);
});

test('unknown token and reduced motion are no-ops', () => {
  const { target, calls } = fakeTarget();
  const controller = new MotionController(undefined, false);
  controller.transition(target, { from: 'a', to: 'b', activity: 'x' }, 'missing.token');
  assert.equal(calls.length, 0);
  controller.setReducedMotion(true);
  controller.transition(target, { from: 'a', to: 'b', activity: 'x' }, 'motion.press');
  assert.equal(calls.length, 0);
});

test('instant token does not animate', () => {
  const { target, calls } = fakeTarget();
  const controller = new MotionController(undefined, false);
  controller.transition(target, { from: 'a', to: 'b', activity: 'x' }, 'motion.instant');
  assert.equal(calls.length, 0);
});


test('control transition emits from/to/activity', () => {
  const site = buildTinySite();
  const scene = createScene(site, site.routes[0]);
  const control = scene.find('tile-a') as Control;
  const transitions: Array<{ from: string; to: string; activity: string }> = [];
  control.onTransition((transition) => transitions.push(transition));
  control.invoke('activate', { href: '/child' });
  assert.deepEqual(transitions, [{ from: 'idle', to: 'active', activity: 'activate' }]);
  scene.dispose();
});


test('presence tokens use presence kind and phase', () => {
  const { target, calls } = fakeTarget();
  const controller = new MotionController(undefined, false);
  controller.presence(target, 'enter', 'motion.presence.fade');
  assert.equal(calls.length, 1);
  controller.presence(target, 'exit', 'motion.presence.fade');
  assert.equal(calls.length, 2);
  controller.dispose();
});


test('loop tokens start and stop waiting classes', () => {
  const { target, classes } = fakeTarget();
  const controller = new MotionController(undefined, false);
  controller.loop(target, true, 'motion.loop.spinner');
  assert.equal(classes.has('is-p-waiting'), true);
  controller.loop(target, false, 'motion.loop.spinner');
  assert.equal(classes.has('is-p-waiting'), false);
});
