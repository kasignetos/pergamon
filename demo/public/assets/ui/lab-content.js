import { ContentCanvas } from './root-canvas.js';

const host = document.querySelector('#content-lab');

if (host) {
  const blocks = Array.from(host.querySelectorAll('[data-content-block]'));
  host.classList.add('content-lab');
  host.replaceChildren();

  const canvas = new ContentCanvas({
    id: 'content-lab-canvas',
    spec: {
      layout: {
        display: 'grid',
        gap: 'clamp(26px, 4vw, 44px)',
        width: '100%',
      },
      layers: [
        { name: 'canvas-base', zIndex: 0, background: 'color-mix(in srgb, var(--paper) 76%, transparent)' },
        {
          name: 'canvas-grid',
          zIndex: 1,
          backgroundImage: 'linear-gradient(to right, color-mix(in srgb, var(--line) 8%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--line) 6%, transparent) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          opacity: .2,
        },
        { name: 'canvas-texture', zIndex: 2, texture: '/assets/lyre.svg', color: 'var(--accent)', textureOpacity: .028, textureSize: '110px 110px' },
      ],
    },
  });
  canvas.mount(host);

  for (const block of blocks) {
    canvas.add(block, { mode: 'flow', width: '100%' });
  }

  // 让内容块在画布里保持可读宽度。
  for (const slot of canvas.slots) {
    slot.slot.style.width = '100%';
    slot.slot.style.maxWidth = '100%';
  }
}
