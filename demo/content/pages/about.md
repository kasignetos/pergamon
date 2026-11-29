---
title: 关于
summary: 关于本 demo：配色、字体、图标与实现边界。
order: 3
kind: 关于
---

## 关于这个最小 demo

这是根级第三页，用来验证“关于”页也处在同一条横滑轨道上：`/index` ↔ `/menu` ↔ `/about`，深度恒为 1。

### 延续的视觉资产

- 配色：延续旧站的 e-ink 灰阶，并把 Typst 模板里的橄榄色 `#555500` 提为主题强调色。
- 字体：标题与中文正文使用 `Huiwen-mincho`，拉丁正文使用 `Gentium`，代码使用 `Google Sans Code`，数学使用 `Libertinus Math`。
- 图标：导航左侧的里拉琴来自 [Game Icons](https://game-icons.net/)，遵循 CC BY 3.0；完整作者名单见 [icon-license.txt](/assets/icon-license.txt)；favicon 来自 `resources/ico-package.zip`。
- 字体：Gentium、Libertinus Math、Google Sans Code 的许可证随字体分发；`Huiwen-mincho` 的再分发/子集化许可需单独确认。

### 这个 demo 故意没做的

- 没有完整的内容集合、标签页、RSS、搜索。
- 没有把 24 MB 的 CJK 字体做子集化；本地 demo 直接由服务器从 `resources` 读取。
- 没有做真正的 1:1 拖拽长卷；横滑是“过阈值后切换 + 位移动画”，这是路由模型的近似。
- 没有做 Typst HTML（flow）后端；这一版先用 Markdown HTML + Typst SVG canvas 验证双后端边界。

### 下一步

把 `demo/framework` 的构建器、路由表、模板和客户端导航抽成真正的框架包，再接入内容集合、主题令牌与 Typst 的 flow 模式。
