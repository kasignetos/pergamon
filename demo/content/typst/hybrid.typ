#import "kasi.typ": *

#set text(font: ("Huiwen-mincho", "Gentium"), size: 10pt, lang: "zh", region: "cn")
#show raw: set text(font: "Google Sans Code")
#show math.equation: set text(font: "Libertinus Math")
#show: kasi-doc

= 同一份 Typst 源码，两种表示

这是一段原生 HTML 段落：文本可选中、可搜索、可被屏幕阅读器读取。它包含 *粗体*、`inline code`、#link("https://typst.app")[链接]、脚注#footnote[这是 HTML 脚注] 和公式 $a^2 + b^2 = c^2$。

== 原生 HTML 表格

#table(
  columns: (1.2fr, 1fr, 1fr),
  inset: 5pt,
  stroke: 0.4pt + kasi-accent.lighten(55%),
  [成分], [HTML], [SVG],
  [散文/表格/公式], [✓], [—],
  [网格/定位图形], [—], [✓],
)

== 只有 SVG 能表达的图形

下面这个网格图用 `html.frame` 内嵌为 SVG；它上面和下面的文字仍然是 HTML。

#kasi-canvas(
  width: 14cm,
  grid(
    columns: (1fr, 1fr, 1fr),
    rows: (2.2cm, 1.4cm),
    gutter: 8pt,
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
  caption: [Typst grid + rect 编译成内联 SVG；周围的标题、表格、公式仍然是 HTML。],
)

#kasi-note[
  *注意*：本块没有混排 Markdown。整块要么是 Markdown，要么是 Typst；Typst 内部再用 HTML/SVG 双表示。
]
