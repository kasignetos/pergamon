import type { ContentProvider } from '../../../packages/base/src/index.ts';

/**
 * Astro / 外部 content host 的桥接草案。
 * 真正接入时不把 Astro 放进 base：宿主负责把内容解析成 HTML，注册成 provider。
 * 如果宿主需要异步加载，应在 build/route 阶段解析完，再写入 IR 的 body.html。
 */
export interface AstroContentPort {
  id: string;
  render(routePath: string, props: Record<string, unknown>): Promise<string>;
}

export interface AstroBridgeOptions {
  id?: string;
  routePath: string;
  props?: Record<string, unknown>;
}

export function createAstroBridgeProvider(port: AstroContentPort, options: AstroBridgeOptions): ContentProvider {
  const provider: ContentProvider = {
    id: options.id ?? `astro:${port.id}`,
    render() {
      // Astro 适配器应在构建期把 HTML 放进 ContentNode.body.html；
      // 运行时不依赖 Astro，也不在这里发网络请求。
      return `<div class="p-content-block p-content-block--astro" data-astro-port="${port.id}" data-astro-route="${options.routePath}"></div>`;
    },
  };
  return provider;
}
