import {
  ActionRegistry,
  ControlRendererRegistry,
  OpaqueControlRegistry,
  createDefaultProviders,
  type ContentProviderRegistry,
  type IRSite,
} from '../../../packages/base/src/index.ts';
import { startPergamonRuntime } from '../../../packages/runtime/src/index.ts';
import { DebugWindow, devtoolsOpaque, installDevTools } from '../../../packages/devtools/src/index.ts';
import { mediaRenderer } from '../custom/media.ts';
import { opaqueMediaDefinition } from '../custom/opaque-media.ts';

declare global {
  interface Window {
    __SITE_IR__?: IRSite;
    __PERGAMON__?: {
      site: IRSite;
      runtime: ReturnType<typeof startPergamonRuntime>;
    };
    __PERGAMON_DEBUG__?: DebugWindow;
  }
}

function createProviders(): ContentProviderRegistry {
  const providers = createDefaultProviders();
  providers.register({
    id: 'markdown',
    render: ({ node }) => `<section class="p-content-block p-content-block--markdown"><div class="p-content-block-body">${String((node.body as { html?: string })?.html ?? '')}</div></section>`,
  });
  providers.register({
    id: 'typst',
    render: ({ node }) => `<section class="p-content-block p-content-block--typst"><div class="p-content-block-body">${String((node.body as { html?: string })?.html ?? '')}</div></section>`,
  });
  return providers;
}

function createActions(host: HTMLElement): ActionRegistry {
  const actions = new ActionRegistry();
  actions.register('toggleTheme', (context) => {
    const checked = context.params?.checked;
    const next = typeof checked === 'boolean'
      ? (checked ? 'dark' : 'light')
      : (document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    document.documentElement.dataset.theme = next;
  });
  actions.register('toggleCompact', (context) => {
    const root = host.querySelector<HTMLElement>('.p-root');
    if (root) root.dataset.compact = String(context.params?.checked === true);
  });
  actions.register('setTypeScale', (context) => {
    const value = Number(context.params?.value ?? 100);
    document.documentElement.style.setProperty('--p-scale', String(Math.max(0.9, Math.min(1.2, value / 100))));
  });
  actions.register('toggleMenu', (context) => {
    const root = host.querySelector<HTMLElement>('.p-root');
    if (root) root.dataset.menuOpen = String(context.params?.open === true);
  });
  actions.register('scrollTop', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  actions.register('mediaSeek', (context) => {
    const root = host.querySelector<HTMLElement>('.p-root');
    if (root) root.dataset.mediaSeek = String(context.params?.progress ?? '');
  });
  actions.register('mediaPlay', (context) => {
    const root = host.querySelector<HTMLElement>('.p-root');
    if (root) root.dataset.mediaPlaying = String(context.params?.playing === true);
  });
  actions.register('opaqueSeek', (context) => {
    const root = host.querySelector<HTMLElement>('.p-root');
    if (root) root.dataset.opaqueSeek = String(context.params?.progress ?? '');
  });
  actions.register('opaquePlay', (context) => {
    const root = host.querySelector<HTMLElement>('.p-root');
    if (root) root.dataset.opaquePlaying = String(context.params?.playing === true);
  });
  return actions;
}

const host = document.querySelector<HTMLElement>('#app');
const site = window.__SITE_IR__;
if (host && site) {
  const debugParam = new URLSearchParams(location.search).get('debug');
  const debug = installDevTools(document.body, {
    autoOpen: debugParam !== null,
    preferDialog: debugParam === 'dialog',
    showLauncher: debugParam !== null,
  });
  window.__PERGAMON_DEBUG__ = debug;
  const controlRenderers = new ControlRendererRegistry();
  controlRenderers.register(mediaRenderer);
  const opaqueControls = new OpaqueControlRegistry();
  opaqueControls.register(opaqueMediaDefinition);
  opaqueControls.register(devtoolsOpaque);
  const runtime = startPergamonRuntime({
    site,
    host,
    providers: createProviders(),
    actions: createActions(host),
    controlRenderers,
    opaqueControls,
    onScene: (scene) => debug.bind(scene),
    onEvent: (event) => debug.event(event),
  });
  window.__PERGAMON__ = { site, runtime };
}
