#import "../../../demo/content/typst/kasi.typ": *

#set text(font: ("Huiwen-mincho", "Gentium"), size: 9.5pt, lang: "zh", region: "cn")
#show raw: set text(font: "Google Sans Code")
#show math.equation: set text(font: "Libertinus Math")
#show: kasi-doc

= Typst 内容块（L2）

这一块由 **Typst provider** 编译：标题、段落、表格、公式、脚注走原生 HTML；网格图用 `html.frame` 变成内联 SVG。

行内公式 $a^2 + b^2 = c^2$。块公式：

$ integral_0^1 x^2 dif x = 1/3 $

#table(
  columns: (1fr, 1fr, 1fr),
  inset: 5pt,
  stroke: 0.4pt + kasi-accent.lighten(55%),
  [成分], [HTML], [SVG],
  [散文 / 表格 / 公式], [✓], [—],
  [网格 / 定位图形], [—], [✓],
)

#kasi-canvas(
  width: 12cm,
  grid(
    columns: (1fr, 1fr, 1fr),
    rows: (1.5cm, 1.1cm),
    gutter: 6pt,
    rect(width: 100%, height: 100%, fill: kasi-accent.lighten(82%), stroke: kasi-accent, radius: 2pt)[
      #align(center + horizon)[*HTML* 文本]
    ],
    rect(width: 100%, height: 100%, fill: kasi-accent.lighten(68%), stroke: kasi-accent, radius: 2pt)[
      #align(center + horizon)[*SVG* 图形]
    ],
    rect(width: 100%, height: 100%, fill: kasi-accent.lighten(90%), stroke: kasi-accent, radius: 2pt)[
      #align(center + horizon)[*frame* 内嵌]
    ],
    rect(width: 100%, height: 100%, fill: white, stroke: kasi-accent.lighten(40%), radius: 2pt)[
      #align(center + horizon)[A]
    ],
    rect(width: 100%, height: 100%, fill: white, stroke: kasi-accent.lighten(40%), radius: 2pt)[
      #align(center + horizon)[B]
    ],
    rect(width: 100%, height: 100%, fill: white, stroke: kasi-accent.lighten(40%), radius: 2pt)[
      #align(center + horizon)[C]
    ],
  ),
  caption: [Typst grid + rect 生成的内联 SVG；周围的标题、表格、公式仍是 HTML。],
)

#kasi-note[
  *边界*：这个块整块是 Typst；Markdown 块是另一个 provider。仍不混排。
]
