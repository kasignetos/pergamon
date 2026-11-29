#set page(width: 15cm, height: auto, margin: 0pt, fill: none)
#set text(font: ("Huiwen-mincho", "Gentium"), size: 10pt, lang: "zh", region: "cn")
#show raw: set text(font: "Google Sans Code")
#show math.equation: set text(font: "Libertinus Math")

#let accent = rgb("#555500")
#let ink = rgb("#303030")
#let paper = rgb("#eeeeee")

#block(
  width: 100%,
  fill: accent.lighten(92%),
  stroke: 0.8pt + accent,
  inset: (x: 14pt, y: 12pt),
  radius: 3pt,
)[
  #text(size: 7.5pt, fill: accent.darken(10%), tracking: 0.08em)[CANVAS / TYPST 0.15.1]
  #v(5pt)
  #text(size: 20pt, weight: "bold", fill: ink)[复杂元素交给 Typst 排版]
  #v(7pt)
  #text(size: 9.5pt, fill: ink.darken(10%))[
    这段文字、公式与表格由 Typst 编译成 SVG，作为“canvas”嵌入页面。
    散文仍然走 HTML；只有需要精确版面的部分才走这里。
  ]
  #v(9pt)
  $ integral_0^1 x^2 dif x = 1/3, quad sum_(k=1)^n k = (n(n+1))/2 $
  #v(8pt)
  #table(
    columns: (1.1fr, 1fr, 1fr),
    inset: 6pt,
    stroke: 0.5pt + accent.lighten(55%),
    align: (left, center, center),
    [对象], [HTML], [SVG canvas],
    [散文], [✓], [—],
    [公式], [MathML], [✓],
    [精确网格], [—], [✓],
  )
  #v(6pt)
  #text(size: 8pt, fill: ink.lighten(20%))[Huiwen-mincho / Gentium / Libertinus Math / Google Sans Code]
]
