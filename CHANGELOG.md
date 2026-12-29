# Changelog

## 0.1.0 — 2026-12-29

First Pergamon release.

### Added

- 三原语运行时：Control / Content / Canvas；
- JSONC 入口、`$file` 引用树、schema 与配置诊断；
- `ElementRegistry` 与 `elements` 树编译；
- `blocks` 页面快捷路径；
- 静态 HTML、DOM renderer、hydration、站内导航；
- Markdown / HTML / Typst 内容 provider；
- actions、messages、scopes、resources、state machines；
- 自定义控件 renderer；
- opaque control 边界与 RAII；
- motion：transition / presence / loop / page transition；
- motion profile 与构建期 token/profile 诊断；
- native dev window：Page / Activity / Debug；
- `@pergamon/devtools` opaque launcher；
- 最小样例与 L1–L4 demo；
- 单包 `pergamon` 发布包（JS + `.d.ts` + schema/CSS/Typst）。

### Known limitations

- 外部控件插件 manifest 与生命周期协议尚未完成；
- page transition 持久导航层未完成；
- 尚无正式 CLI；
- 许可证尚未选择（UNLICENSED）；
- 真实博客迁移尚未开始。
