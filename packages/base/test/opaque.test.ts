import assert from 'node:assert/strict';
import test from 'node:test';
import { OpaqueControlRegistry, defineOpaqueControl } from '../src/index.ts';
import { Scope } from '../src/scope.ts';

test('opaque registry registers and unregisters definitions', () => {
  const registry = new OpaqueControlRegistry();
  const definition = defineOpaqueControl({
    type: 'test-opaque',
    mount: () => ({ dispose() {} }),
  });
  const dispose = registry.register(definition);
  assert.equal(registry.has('test-opaque'), true);
  assert.equal(registry.get('test-opaque'), definition);
  dispose();
  assert.equal(registry.has('test-opaque'), false);
});

test('defineOpaqueControl rejects invalid definitions', () => {
  assert.throws(() => defineOpaqueControl({} as any), /type is required/);
  assert.throws(() => defineOpaqueControl({ type: 'x' } as any), /mount is required/);
});

test('scope active subscription emits suspend/resume state', () => {
  const scope = new Scope('scope:test', 'functional');
  const states: boolean[] = [];
  const off = scope.onActiveChange((active) => states.push(active));
  scope.deactivate();
  scope.activate();
  scope.deactivate();
  off();
  scope.activate();
  assert.deepEqual(states, [false, true, false]);
  scope.dispose();
});
