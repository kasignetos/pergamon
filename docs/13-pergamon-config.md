# 13 · Pergamon JSONC 配置层

> 状态：配置解析、引用树、校验、ElementRegistry 与 L4 静态/hydration demo 已实现。
> 入口：`/l4/index`；配置：`apps/l4/pergamon.jsonc`。
> 测试：配置单测 10/10，编译器单测 5/5，L4 静态 18/18，L4 runtime 38/38。

## 1. 目标

用户不需要写 TypeScript/HTML/CSS，只提供：

```text
pergamon.jsonc        # 唯一入口
任意路径下的 JSONC    # 被入口引用
任意路径下的 Markdown/Typst
```

文件树不决定 URL；入口 JSONC 用 `routes` 显式映射 URL。引用树让配置文件可以拆分，但只有一个根入口。

## 2. 引用树

支持两种引用：

```jsonc
"pages": {
  "index": { "$file": "./manifests/index.page.jsonc" },
  "menu": "./manifests/menu.page.jsonc"
}
```

- `{ "$file": "..." }`：显式引用；
- 以 `.jsonc` 结尾的字符串：简写引用；
- 相对路径以**当前文件所在目录**解析；
- 引用节点被整个替换，不做隐式深合并；
- 同一文件可被多处引用，解析结果缓存；
- 循环引用、越出项目根目录、`$file` 带兄弟字段都会报错。

引用树测试覆盖：

- 注释/尾逗号/URL 字符串；
- `$file` 与裸路径；
- 循环；
- 越界；
- `$file` 非法兄弟字段。

## 3. 入口结构

```jsonc
{
  "$schema": "../../packages/config/schema/pergamon.schema.json",
  "pergamon": 1,
  "site": { "title": "Pergamon Config" },
  "theme": { "$file": "./theme/eink.jsonc" },
  "sources": {
    "homeText": { "provider": "markdown", "path": "words/index.md" },
    "figure": { "provider": "typst", "path": "art/panel.typ" }
  },
  "pages": {
    "index": { "$file": "./manifests/index.page.jsonc" }
  },
  "routes": {
    "/l4/index": "index"
  }
}
```

- `sources`：内容 ID → provider + 任意路径；
- `pages`：页面 ID → 页面 JSONC；
- `routes`：URL → 页面 ID；
- `theme` 也可引用 JSONC。

## 4. 页面 JSONC 与元素字段

```jsonc
{
  "title": "Index",
  "layout": "panorama",
  "blocks": [
    {
      "content": "homeText",
      "scope": {
        "visibility": "viewport",
        "keepAlive": false
      },
      "lifecycle": {
        "mount": "eager",
        "unmount": "dispose",
        "resources": ["font"]
      },
      "layout": {
        "width": "min(100%, 72ch)",
        "maxWidth": "72ch",
        "overflow": "visible"
      }
    }
  ]
}
```

- `scope` 支持字符串简写或对象；
- `lifecycle` 支持 mount/unmount/resources；
- `layout` 只允许有限词汇：anchor/size/overflow/responsive/flow；
- 所有字段都写入 IR，运行时按需消费。

当前编译器同时消费 `blocks` 与 `elements`；`ElementRegistry` 已完成内置类型映射，L4 的 `/l4/lab` 使用 `elements` 树。

## 5. 元素 schema 与诊断

`packages/config/schema/pergamon.schema.json` 现在包含：

- 递归的 `element` 定义；
- 每种内置元素的字段、required、类型；
- `action` 定义与 `actions` 数组；
- page / block / source / scope / lifecycle / layout；
- 自定义元素 fallback（`elementVariantCustom`），允许外部类型保留自身字段；
- `$defs` 可被编辑器直接提示。

诊断：

- 未知元素类型会列出已知类型；
- 缺少 `text` / `source` / `href` / `label` 等字段会指出 JSONC 路径；
- `content.source` 不存在、actions activity 与控件不匹配、未知 action 字段、顶层 layer 等都有独立错误码；
- `formatPergamonIssues()` 输出 `SEVERITY CODE path: message`；
- L4 构建会先打印 warning，再以格式化错误终止。

## 6. 校验

`validatePergamon()` 检查：

- `pergamon: 1`；
- site/title；
- sources/provider/path；
- pages/blocks/elements；
- block 引用的 source 存在；
- routes 以 `/` 开头，且指向存在的 page；
- scope/lifecycle/layout 字段合法性；
- provider 是否注册（可选传入 providerIds）。

错误格式：

```ts
{ code, severity, path, message }
```

## 7. L4 demo

`apps/l4` 故意使用任意路径：

```text
apps/l4/pergamon.jsonc
apps/l4/theme/eink.jsonc
apps/l4/manifests/index.page.jsonc
apps/l4/manifests/blocks/about.block.jsonc
apps/l4/words/index.md
apps/l4/art/panel.typ
```

路由：

```text
/l4/index → index
/l4/menu  → menu
/l4/about → about
```

页面引用、块引用、主题引用均通过 JSONC 引用树完成。

## 8. 文件

```text
packages/runtime/
├─ src/client.ts
└─ test/e2e-l4-runtime.mjs
packages/compiler/
├─ src/registry.ts
├─ src/elements.ts
├─ src/compile.ts
└─ test/compiler.test.ts
packages/config/
├─ src/jsonc.ts        # JSONC 解析
├─ src/resolve.ts      # $file/裸路径引用树、循环/越界
├─ src/validate.ts     # schema/语义校验
├─ src/types.ts
├─ schema/pergamon.schema.json
└─ test/config.test.ts
apps/l4/
packages/typst/pergamon.typ
tools/build-l4.mjs
test/e2e-l4.mjs
```

## 9. ElementRegistry / compiler

`packages/compiler`：

- `ElementRegistry`：JSONC `type` → schema/build/IR；
- 内置元素：`container` / `layer` / `canvas` / `content` / `heading` / `text` / `link` / `button` / `switch` / `checkbox` / `slider` / `hamburger`；
- 页面可选择：
  - `blocks`：标题 + 内容块的快捷方式；
  - `elements`：完整 JSONC 元素树；
- `scope` / `lifecycle` / `layout` 在 registry 中统一落到 IR；
- 注册器只产生 IR，不生成 HTML；renderer 仍负责 HTML。

L4 新增 `/l4/lab`，演示 `elements` 树、容器/图层、五种控件与 content source。L4 现在默认由 `@pergamon/runtime` 做首屏 hydration 与站内静态导航。

## 10. 运行时

`packages/runtime`：

- 首屏静态 HTML → `DomRenderer.hydrate()`；
- 站内链接 fetch 目标静态 HTML → 替换 `#app` → hydrate；
- 不把页面从 JSON 重拼；
- 通过 `@pergamon/runtime` 统一，L4 与 L3 共享同一套静态翻译思路；
- 当前 runtime 不包含 L3 的根控件手势，手势属于具体实现。

## 11. Typst wrapper（本地原型）

L4 的 Typst 内容使用了本地 `packages/typst/pergamon.typ`：

```typ
#import "../../../packages/typst/pergamon.typ" as pergamon
#show: pergamon.doc

#pergamon.html[
  语义流内容
]

#pergamon.svg(
  alt: "图表替代文本",
  caption: [图注],
)[
  只由 SVG 表达的图形
]
```

- 只改内容表示，不设置位置/容器/overflow；
- `pergamon.svg` 在 HTML 中内联 SVG，在非 HTML target 中保持 figure；
- `pergamon.html` 是语义流内容；
- 当前是本地文件，不打包；`pergamon.typ` 未来对应 Typst 包名。

## 12. 边界

- 配置是作者层；IR JSON 仍是运行时/导出接口。
- 当前只编译 `blocks` 预设，不编译任意 `elements` 树。
- 引用树不执行代码；没有 JSON Schema `$ref` 的通用求值，只有 `$file`/`.jsonc` 路径引用。
- 路径必须留在项目根内；防止配置读任意本机文件。
- 裸 `.jsonc` 字符串引用是便利写法，显式 `$file` 更稳。

## 13. 下一步

- 把 registry 的自定义元素扩展开放给开发者（仍不执行用户代码）；
- 为 L4 的控件补上可配置动作与主题切换；
- Typst `pergamon.html[...]` / `pergamon.svg[...]` 内容包装；
- 把 `@pergamon/compiler` / `@pergamon/runtime` 变成可发布包。
