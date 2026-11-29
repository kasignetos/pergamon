import type { IRControlNode } from '../../../packages/base/src/ir.ts';
import { actionsFrom } from '../../../packages/base/src/actions.ts';
import { esc } from '../../../packages/base/src/render/markup.ts';
import type { OpaqueControlDefinition } from '../../../packages/base/src/render/opaque.ts';
import type { ElementBuilder, ElementBuildContext } from '../../../packages/compiler/src/types.ts';

/** 只产生 IR 元素；surface 和内部子树不进入 Pergamon 对象树。 */
export const opaqueMediaElement: ElementBuilder = (node, context: ElementBuildContext): IRControlNode => ({
  kind: 'control',
  type: 'opaque-media',
  id: typeof node.id === 'string' && node.id ? node.id : context.nextId('opaque-media'),
  state: {
    title: typeof node.title === 'string' ? node.title : 'Opaque media',
    progress: typeof node.progress === 'number' ? Math.max(0, Math.min(1, node.progress)) : 0.55,
    playing: false,
    status: 'idle',
  },
  actions: actionsFrom(node.actions),
  aria: { label: typeof node.title === 'string' ? node.title : 'Opaque media control', role: 'group' },
});

export const opaqueMediaDefinition: OpaqueControlDefinition = defineOpaqueMedia();

function defineOpaqueMedia(): OpaqueControlDefinition {
  return {
    type: 'opaque-media',
    staticMarkup({ control }) {
      return `<div class="opaque-media-poster"><strong>${esc(String(control.state.title ?? 'Opaque media'))}</strong><span>opaque surface · requires client</span></div>`;
    },
    mount({ surface, control, signal }) {
      surface.innerHTML = `
        <div class="opaque-media">
          <div class="opaque-media-head"><span>${esc(String(control.state.title ?? 'Opaque media'))}</span><span>opaque surface</span></div>
          <canvas class="opaque-media-visual" width="640" height="220"></canvas>
          <canvas class="opaque-media-progress" width="640" height="24" role="slider" tabindex="0" aria-label="Opaque progress" aria-valuemin="0" aria-valuemax="100"></canvas>
          <div class="opaque-media-foot"><button type="button" class="opaque-media-play">Play</button><span class="opaque-media-value"></span></div>
        </div>`;
      const visual = surface.querySelector<HTMLCanvasElement>('.opaque-media-visual');
      const progress = surface.querySelector<HTMLCanvasElement>('.opaque-media-progress');
      const play = surface.querySelector<HTMLButtonElement>('.opaque-media-play');
      const value = surface.querySelector<HTMLElement>('.opaque-media-value');
      let disposed = false;

      const draw = (): void => {
        if (disposed || !visual || !progress) return;
        const ratio = Math.max(0, Math.min(1, Number(control.state.progress ?? 0)));
        const visualContext = visual.getContext('2d');
        if (visualContext) {
          visualContext.fillStyle = '#1c1c1c';
          visualContext.fillRect(0, 0, visual.width, visual.height);
          visualContext.fillStyle = '#555500';
          visualContext.fillRect(0, visual.height - 24, visual.width * ratio, 24);
          visualContext.fillStyle = '#d4d46a';
          visualContext.font = '600 18px Georgia, serif';
          visualContext.fillText(String(control.state.title ?? 'Opaque media'), 24, 46);
          visualContext.fillStyle = '#f1f1e6';
          visualContext.font = '12px ui-monospace, monospace';
          visualContext.fillText('canvas inside opaque surface', 24, 70);
        }
        const progressContext = progress.getContext('2d');
        if (progressContext) {
          progressContext.clearRect(0, 0, progress.width, progress.height);
          progressContext.fillStyle = '#2a2a24';
          progressContext.fillRect(0, progress.height / 2 - 3, progress.width, 6);
          progressContext.fillStyle = '#d4d46a';
          progressContext.fillRect(0, progress.height / 2 - 3, progress.width * ratio, 6);
          progressContext.fillStyle = '#f1f1e6';
          progressContext.beginPath();
          progressContext.arc(progress.width * ratio, progress.height / 2, 8, 0, Math.PI * 2);
          progressContext.fill();
        }
        progress.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
        if (value) value.textContent = `${Math.round(ratio * 100)}%`;
        if (play) play.textContent = control.state.playing === true ? 'Pause' : 'Play';
      };

      const seek = (event: PointerEvent): void => {
        if (!progress) return;
        const rect = progress.getBoundingClientRect();
        const next = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
        control.setState({ progress: next });
        draw();
        control.invoke('seek', { progress: next });
      };
      const onPlay = (): void => {
        const playing = !(control.state.playing === true);
        control.setState({ playing });
        draw();
        control.invoke('togglePlay', { playing });
      };
      let dragging = false;
      const onDown = (event: PointerEvent): void => { dragging = true; seek(event); };
      const onMove = (event: PointerEvent): void => { if (dragging) seek(event); };
      const onUp = (): void => { dragging = false; };
      progress?.addEventListener('pointerdown', onDown);
      progress?.addEventListener('pointermove', onMove);
      progress?.addEventListener('pointerup', onUp);
      play?.addEventListener('click', onPlay);
      draw();
      surface.dataset.opaqueMounted = 'true';
      surface.dataset.opaqueResize = '0';
      const cleanup = (): void => {
        if (disposed) return;
        disposed = true;
        progress?.removeEventListener('pointerdown', onDown);
        progress?.removeEventListener('pointermove', onMove);
        progress?.removeEventListener('pointerup', onUp);
        play?.removeEventListener('click', onPlay);
        surface.dataset.opaqueDisposed = 'true';
        (globalThis as any).__OPAQUE_DISPOSED__ = Number((globalThis as any).__OPAQUE_DISPOSED__ ?? 0) + 1;
      };
      signal.addEventListener('abort', cleanup, { once: true });
      return {
        update: draw,
        resize: (bounds, dpr) => {
          if (visual) {
            visual.width = Math.max(320, Math.round(bounds.width * dpr));
            visual.height = Math.max(140, Math.round(bounds.width * dpr * 0.34));
          }
          surface.dataset.opaqueResize = String(Number(surface.dataset.opaqueResize ?? 0) + 1);
          draw();
        },
        suspend: () => { surface.dataset.opaqueSuspended = 'true'; },
        resume: () => { surface.dataset.opaqueSuspended = 'false'; },
        dispose: cleanup,
      };
    },
  };
}

