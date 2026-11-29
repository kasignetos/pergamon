## L2 把接口接上

这一块由 **Markdown provider** 渲染。基础框架只看到 `provider: "markdown"` 和一段已编译 HTML；它不知道 Markdown 是怎么来的。

- 五控件：Link / Button / Switch / Checkbox / Slider / Hamburger；
- 路由仍然是 `action: navigate`；
- 内容 provider 可以替换成 Typst 或 Astro 桥接。

> JSON 是 IR 的人类接口；binary 只是压缩缓存。
