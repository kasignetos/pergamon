import type { IRControlNode } from '../../../packages/base/src/ir.ts';
import type { ControlRenderer } from '../../../packages/base/src/render/custom.ts';
import { actionsFrom } from '../../../packages/base/src/actions.ts';
import { esc } from '../../../packages/base/src/render/markup.ts';
import type { ElementBuilder, ElementBuildContext } from '../../../packages/compiler/src/types.ts';

export const mediaElement: ElementBuilder = (node, context: ElementBuildContext): IRControlNode => ({
  kind: 'control',
  type: 'media',
  id: typeof node.id === 'string' && node.id ? node.id : context.nextId('media'),
  state: {
    title: typeof node.title === 'string' ? node.title : 'Pergamon media',
    progress: typeof node.progress === 'number' ? Math.max(0, Math.min(1, node.progress)) : 0.36,
    playing: false,
    status: 'idle',
  },
  actions: actionsFrom(node.actions),
  aria: { label: typeof node.title === 'string' ? node.title : 'Media player', role: 'group' },
});

function drawVideo(canvas: HTMLCanvasElement, title: string, playing: boolean): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#1c1c1c');
  gradient.addColorStop(0.55, '#2f3a26');
  gradient.addColorStop(1, '#555500');
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.globalAlpha = 0.18;
  for (let x = 0; x < width; x += 28) context.fillRect(x, 0, 1, height);
  for (let y = 0; y < height; y += 28) context.fillRect(0, y, width, 1);
  context.globalAlpha = 1;
  context.fillStyle = '#f1f1e6';
  context.font = '600 22px Georgia, serif';
  context.fillText(title, 24, 42);
  context.font = '12px ui-monospace, monospace';
  context.fillStyle = '#d4d46a';
  context.fillText('self-painted canvas · Pergamon custom control', 24, 64);
  context.fillStyle = 'rgba(241,241,230,0.16)';
  context.beginPath();
  context.arc(width / 2, height / 2, 44, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#f1f1e6';
  context.beginPath();
  if (playing) {
    context.fillRect(width / 2 - 13, height / 2 - 20, 8, 40);
    context.fillRect(width / 2 + 5, height / 2 - 20, 8, 40);
  } else {
    context.moveTo(width / 2 - 10, height / 2 - 22);
    context.lineTo(width / 2 + 24, height / 2);
    context.lineTo(width / 2 - 10, height / 2 + 22);
    context.closePath();
    context.fill();
  }
}

function drawProgress(canvas: HTMLCanvasElement, progress: number): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  const ratio = Math.max(0, Math.min(1, progress));
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#2a2a24';
  context.fillRect(0, height / 2 - 3, width, 6);
  context.fillStyle = '#d4d46a';
  context.fillRect(0, height / 2 - 3, width * ratio, 6);
  context.fillStyle = '#f1f1e6';
  context.beginPath();
  context.arc(width * ratio, height / 2, 8, 0, Math.PI * 2);
  context.fill();
}

export const mediaRenderer: ControlRenderer = {
  type: 'media',
  render({ control }) {
    const title = String(control.state.title ?? 'Pergamon media');
    const progress = Number(control.state.progress ?? 0);
    return `<div class="demo-media">
      <div class="demo-media-head"><span>${esc(title)}</span><span>custom canvas</span></div>
      <canvas class="demo-media-video" width="640" height="360" aria-label="${esc(title)}"></canvas>
      <canvas class="demo-media-timeline" width="640" height="24" role="slider" tabindex="0" aria-label="播放进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress * 100)}"></canvas>
      <div class="demo-media-foot">
        <button type="button" class="demo-media-play">${control.state.playing === true ? 'Pause' : 'Play'}</button>
        <span class="demo-media-value">${Math.round(progress * 100)}%</span>
      </div>
    </div>`;
  },
  hydrate({ control, element }) {
    const video = element.querySelector<HTMLCanvasElement>('.demo-media-video');
    const timeline = element.querySelector<HTMLCanvasElement>('.demo-media-timeline');
    const play = element.querySelector<HTMLButtonElement>('.demo-media-play');
    const value = element.querySelector<HTMLElement>('.demo-media-value');
    if (!video || !timeline || !play) return;
    let frame = 0;
    let last = performance.now();
    const draw = (): void => {
      const title = String(control.state.title ?? 'Pergamon media');
      drawVideo(video, title, control.state.playing === true);
      drawProgress(timeline, Number(control.state.progress ?? 0));
      timeline.setAttribute('aria-valuenow', String(Math.round(Number(control.state.progress ?? 0) * 100)));
      if (value) value.textContent = `${Math.round(Number(control.state.progress ?? 0) * 100)}%`;
      play.textContent = control.state.playing === true ? 'Pause' : 'Play';
    };
    const tick = (now: number): void => {
      if (control.state.playing !== true) { frame = 0; return; }
      const delta = Math.min(64, now - last);
      last = now;
      const next = Math.max(0, Math.min(1, Number(control.state.progress ?? 0) + delta / 1000 * 0.035));
      control.setState({ progress: next, ...(next >= 1 ? { playing: false } : {}) });
      draw();
      frame = requestAnimationFrame(tick);
    };
    const seek = (event: PointerEvent): void => {
      const rect = timeline.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
      control.setState({ progress });
      draw();
      control.invoke('seek', { progress });
    };
    const onPlay = (): void => {
      const playing = !(control.state.playing === true);
      control.setState({ playing });
      control.invoke('togglePlay', { playing });
      draw();
      if (playing) {
        last = performance.now();
        if (!frame) frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    let dragging = false;
    const onDown = (event: PointerEvent): void => { dragging = true; timeline.setPointerCapture?.(event.pointerId); seek(event); };
    const onMove = (event: PointerEvent): void => { if (dragging) seek(event); };
    const onUp = (): void => { dragging = false; };
    timeline.addEventListener('pointerdown', onDown);
    timeline.addEventListener('pointermove', onMove);
    timeline.addEventListener('pointerup', onUp);
    play.addEventListener('click', onPlay);
    draw();
    return () => {
      cancelAnimationFrame(frame);
      timeline.removeEventListener('pointerdown', onDown);
      timeline.removeEventListener('pointermove', onMove);
      timeline.removeEventListener('pointerup', onUp);
      play.removeEventListener('click', onPlay);
    };
  },
};
