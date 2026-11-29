#import "../../../packages/typst/pergamon.typ" as pergamon
#import "../../../demo/content/typst/kasi.typ": kasi-accent

#set text(font: ("Huiwen-mincho", "Gentium"), size: 9pt, lang: "zh", region: "cn")
#show: pergamon.doc

= Typst 内容块

这个块来自 `art/panel.typ`，但它的位置、容器和溢出由外层 JSONC 决定。

$ E = m c^2 $

#pergamon.html[这段是 `pergamon.html` 语义流内容；它仍然只是 content。]

#pergamon.svg(
  alt: "JSONC 经过 IR 到达 HTML",
  caption: [内容由 Typst 生成，位置由 Pergamon 决定。],
)[
  #grid(
    columns: (1fr, 1fr),
    rows: (1.4cm,),
    gutter: 6pt,
    rect(width: 100%, height: 100%, fill: kasi-accent.lighten(82%), stroke: kasi-accent)[
      #align(center + horizon)[*JSONC*]
    ],
    rect(width: 100%, height: 100%, fill: kasi-accent.lighten(68%), stroke: kasi-accent)[
      #align(center + horizon)[*IR*]
    ],
  )
]
