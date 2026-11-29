import type { Control, Scene } from '../scene-node.ts';

export interface ControlRenderContext {
  scene: Scene;
  control: Control;
}

export interface ControlHydrateContext extends ControlRenderContext {
  element: HTMLElement;
}

/**
 * 自定义控件渲染器：render 返回控件内部 HTML；外层由 base 包一层
 * .p-control / data-p-id / data-p-type，保证 slot、定位、作用域元数据一致。
 * hydrate 只负责内部 DOM 与事件；通过 control.setState / control.invoke 交互。
 */
export interface ControlRenderer {
  type: string;
  render(context: ControlRenderContext): string;
  hydrate?(context: ControlHydrateContext): void | (() => void);
}

export class ControlRendererRegistry {
  private readonly renderers = new Map<string, ControlRenderer>();

  register(renderer: ControlRenderer): () => void {
    this.renderers.set(renderer.type, renderer);
    return () => {
      if (this.renderers.get(renderer.type) === renderer) this.renderers.delete(renderer.type);
    };
  }

  get(type: string): ControlRenderer | undefined {
    return this.renderers.get(type);
  }

  has(type: string): boolean {
    return this.renderers.has(type);
  }
}
