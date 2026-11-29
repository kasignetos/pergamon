import { ContentProviderRegistry, type ContentProvider } from './scene-node.js';
/**
 * Content host 的默认实现只认识 text/heading/html。
 * Markdown、Typst、Astro 等都是同一接口的 provider，由具体框架注册；base 不依赖它们。
 */
export declare const textProvider: ContentProvider;
export declare const headingProvider: ContentProvider;
export declare const htmlProvider: ContentProvider;
export declare function createDefaultProviders(): ContentProviderRegistry;
