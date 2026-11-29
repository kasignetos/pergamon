import assert from 'node:assert/strict';
import test from 'node:test';
import { validateIR, type IRContentNode } from '../../base/src/index.ts';
import { compilePergamonSite, createDefaultRegistry, defineElement } from '../src/index.ts';
import { text } from '../../base/src/index.ts';
import type { PergamonConfig } from '../../config/src/types.ts';

const sources = {
  home: { provider: 'markdown', html: '<p>Home</p>' },
};

function config(): PergamonConfig {
  return {
    pergamon: 1,
    site: { title: 'Compiler Test' },
    sources: {
      home: { provider: 'markdown', path: 'home.md' },
    },
    pages: {
      blocks: {
        title: 'Blocks',
        description: 'Preset',
        blocks: [{
          content: 'home',
          scope: 'viewport',
          lifecycle: { mount: 'lazy', unmount: 'dispose', resources: ['font'] },
          layout: { width: '68ch' },
        }],
      },
      elements: {
        title: 'Elements',
        elements: [
          { type: 'heading', text: 'Element Registry' },
          {
            type: 'canvas',
            role: 'container',
            children: [{
              type: 'layer',
              layout: { mode: 'row', gap: 12, wrap: true },
              children: [
                { type: 'link', href: '/elements', label: 'A link' },
                { type: 'button', label: 'A button' },
                { type: 'switch', label: 'A switch', checked: true },
              ],
            }],
          },
          { type: 'content', source: 'home', scope: 'viewport', layout: { width: '50ch' } },
        ],
      },
    },
    routes: {
      '/blocks': 'blocks',
      '/elements': 'elements',
    },
  };
}

test('compiler builds blocks and elements pages', () => {
  const result = compilePergamonSite(config(), { sources });
  assert.equal(result.site.routes.length, 2);
  const validation = validateIR(result.site);
  assert.equal(validation.ok, true, validation.errors.map((e) => `${e.path}: ${e.message}`).join('; '));

  const blockNodes = (result.site.routes[0].root.canvas.layers[0] as any).children[0].layers[0].children;
  const contentNode = blockNodes.find((node: any) => node.kind === 'content' && node.provider === 'markdown') as IRContentNode;
  assert.equal(contentNode.scope?.visibility, 'viewport');
  assert.equal(contentNode.lifecycle?.resources?.includes('font'), true);

  const elementPage = result.site.routes[1];
  const text = JSON.stringify(elementPage);
  assert.match(text, /Element Registry/);
  assert.match(text, /"type":"link"/);
  assert.match(text, /"type":"button"/);
  assert.match(text, /"type":"switch"/);
  assert.match(text, /"scope":\{"visibility":"viewport"\}/);
  const controls = JSON.stringify(elementPage).match(/"type":"(link|button|switch)"/g) ?? [];
  assert.ok(controls.length >= 3);
});

test('unknown element type fails with path', () => {
  const bad = config();
  (bad.pages.elements as any).elements = [{ type: 'unknown-thing' }];
  assert.throws(
    () => compilePergamonSite(bad, { sources }),
    /unknown element type/,
  );
});

test('missing compiled source fails', () => {
  const bad = config();
  const page = bad.pages.blocks;
  page.blocks[0].content = 'missing';
  assert.throws(
    () => compilePergamonSite(bad, { sources }),
    /compiled source "missing" not found/,
  );
});

test('registry rejects layer directly inside layer', () => {
  const registry = createDefaultRegistry();
  const bad = config();
  (bad.pages.elements as any).elements = [{
    type: 'layer',
    children: [{ type: 'layer', children: [] }],
  }];
  assert.throws(
    () => compilePergamonSite(bad, { sources, registry }),
    /layer cannot contain another layer/,
  );
});


test('developer can register a custom element', () => {
  const registry = createDefaultRegistry();
  registry.register('badge', defineElement('badge', (node, context) => text({
    id: `badge-${context.path}`,
    text: `BADGE:${String(node.text ?? '')}`,
  })).build);
  const custom = config();
  (custom.pages.elements as any).elements = [{
    type: 'badge',
    text: 'custom',
  }];
  const result = compilePergamonSite(custom, { sources, registry });
  assert.match(JSON.stringify(result.site.routes[1]), /BADGE:custom/);
});
