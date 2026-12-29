# Pergamon

**Pergamon（羊皮纸）** 是一个面向静态博客的声明式 Web 框架：用 JSONC 描述站点、页面、元素、布局、作用域与动作，内容可以使用 Markdown、HTML 或 Typst；框架把配置编译成 IR，再导出静态 HTML，并在浏览器中 hydration。

> 当前版本：**0.1.0**。第一版发布包位于 [`release/pergamon-0.1.0.tgz`](release/pergamon-0.1.0.tgz)。API 仍可能调整；外部控件插件协议尚未稳定。

## 快速开始

最小样例在 [`examples/minimal`](examples/minimal)：

```bash
cd examples/minimal
npm install
npm run build
# 打开 dist/index.html
```

它只包含一个 JSONC、一个 HTML 片段和一个构建脚本。

完整 demo：

```bash
cd demo
npm run build
npm start
# http://localhost:4321/l4/index
```

推荐入口：

- L4 JSONC 配置：`/l4/index`
- Lorem 排版压力页：`/l4/lorem`
- ElementRegistry / 控件 / 自定义控件 / opaque：`/l4/lab`
- 同构导航旧实现：`/l3/index`
- Astro adapter：`/astro/hello`

## 配置示例

```jsonc
{
  "$schema": "./pergamon.schema.json",
  "pergamon": 1,
  "site": { "title": "My Blog" },
  "sources": {
    "home": { "provider": "markdown", "path": "words/home.md" }
  },
  "pages": {
    "home": {
      "title": "Home",
      "layout": "panorama",
      "motion": {
        "enter": "motion.presence.fade-up",
        "page": {
          "forward": "motion.page.slide",
          "back": "motion.page.slide"
        }
      },
      "blocks": [{ "content": "home" }]
    }
  },
  "routes": { "/": "home" }
}
```

JSONC 支持 `$file` 或 `.jsonc` 路径引用；引用路径相对当前配置文件所在目录解析。文件树不决定 URL，`routes` 显式映射。

## 包入口

源码包位于 [`packages/`](packages/)；发布包是单包多子路径：

```text
pergamon/base                 三原语、IR、renderer、内容 provider
pergamon/base/extensions      外部控件/opaque 注册接口
pergamon/base/node            IR binary
pergamon/config               JSONC 加载、引用树、schema/诊断
pergamon/compiler             ElementRegistry、JSONC → IR
pergamon/runtime              静态 HTML hydration、站内导航
pergamon/devtools             原生调试窗口、opaque launcher
pergamon/schema/pergamon.schema.json
pergamon/styles/base.css
pergamon/typst/pergamon.typ
```

## 当前能力

- 三原语：Control / Content / Canvas；
- JSONC 入口 + 引用树 + 显式路由；
- `blocks` 与 `elements` 元素树；
- `scope` / `lifecycle` / `layout` / `actions`；
- Markdown / HTML / Typst 内容 provider；
- Control 状态机、动作、消息、资源 registry；
- 静态 HTML + DOM renderer + hydration；
- custom control、opaque control；
- 动画：transition / presence / loop / page transition，JSONC token 与 profile；
- 原生 dev window：页面树、scope/resources、actions/messages、motion/page events；
- Astro content collection adapter。

## 文档

- 文档索引：[`docs/README.md`](docs/README.md)
- 配置层：[`docs/13-pergamon-config.md`](docs/13-pergamon-config.md)
- 自定义控件：[`docs/14-custom-control-interface.md`](docs/14-custom-control-interface.md)
- 外部控件计划：[`docs/15-external-control-compatibility-plan.md`](docs/15-external-control-compatibility-plan.md)
- 包结构与发布：[`docs/16-package-structure-and-release.md`](docs/16-package-structure-and-release.md)
- Opaque 控件：[`docs/18-opaque-controls.md`](docs/18-opaque-controls.md)
- 动画：[`docs/19-animation-design-and-plan.md`](docs/19-animation-design-and-plan.md)
- 调试窗口：[`docs/20-devtools.md`](docs/20-devtools.md)
- 变更记录：[`CHANGELOG.md`](CHANGELOG.md)
- 发布步骤：[`RELEASING.md`](RELEASING.md)
- 开发日志：[`devlog/README.md`](devlog/README.md)

## 开发

```bash
npm run check             # TypeScript/Deno 类型检查
npm run test:base
npm run test:config
npm run test:compiler
npm run test:release
npm run test:debug
npm run build:l4
```

浏览器测试需要本地 server 和带 `--remote-debugging-port=9222` 的 Chromium：

```bash
cd demo
npm start
```

## 当前边界

- 第一版仍是框架/内容实验，尚未完成真实博客迁移；
- 外部控件 manifest、插件加载和正式 ABI 仍在计划中；
- page transition 尚未提供持久导航层与 View Transitions 变体；
- 发布包尚未选择开源许可证（当前为 `UNLICENSED`）；
- 构建工具链主要针对 Node 26；浏览器端由 Node 类型剥离生成 ESM。

## License

当前仓库与发布包使用 `UNLICENSED`，尚未选择开源许可证。请在公开再分发或正式发布前明确许可证。
