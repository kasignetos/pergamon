import {
  DomRenderer,
  createScene,
  type IRSite,
} from '../../../../packages/base/src/index.ts';
import { createAstroProviders } from '../lib/astro-page.ts';

declare global {
  interface Window { __ASTRO_IR__?: IRSite }
}

export function hydrate(): void {
const host = document.querySelector<HTMLElement>('#app');
const site = window.__ASTRO_IR__;
if (host && site?.routes[0]) {
  const scene = createScene(site, site.routes[0], { providers: createAstroProviders() });
  const renderer = new DomRenderer();
  const root = renderer.hydrate(scene, host);
  renderer.observeVisibility(scene, root);
  root.dataset.astroHydrated = 'true';
  window.__ASTRO__ = { scene, site };
}
}

declare global {
  interface Window { __ASTRO__?: unknown }
}
