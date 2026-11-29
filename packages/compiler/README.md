# @pergamon/compiler

JSONC → ElementRegistry → IR。它不生成 HTML；HTML 由 `@pergamon/base` 的 renderer 生成。

## 内置元素

`container`、`layer`、`canvas`、`content`、`heading`、`text`、`link`、`button`、`switch`、`checkbox`、`slider`、`hamburger`。

## 自定义元素

```ts
import { createDefaultRegistry, compilePergamonSite, defineElement } from '@pergamon/compiler';
import { text } from '@pergamon/base';

const registry = createDefaultRegistry();
registry.register('badge', defineElement('badge', (node, context) => text({
  id: `badge-${context.path}`,
  text: `BADGE:${String(node.text ?? '')}`,
})).build);

const { site } = compilePergamonSite(config, { sources, registry });
```

约束：

- builder 返回 IR，不返回 DOM/HTML；
- 自定义元素仍服从三原语与 IR 校验；
- `scope` / `lifecycle` / `layout` 由 registry 统一附加；
- 未注册的 `type` 会以 JSONC 路径报错。

## 页面

- `blocks`：标题 + content 块的快捷路径；
- `elements`：完整元素树。

## 边界

- 自定义元素目前是构建期开发者 API，不执行用户配置里的代码；
- `elements` 的完整 JSON Schema 与可视化编辑仍未完成；
- 静态/客户端 runtime 在 `@pergamon/runtime`。
