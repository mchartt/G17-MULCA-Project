// Cadence documentation, design system v2 ("engineering report").
// See DESIGN.md. One ink, one violet accent from the app, IBM Plex + Source Serif 4.
// Older names (night, iris, act-d, display, ...) are kept as aliases so every
// chapter compiles unchanged.

// ---------- colour ----------
#let ink      = rgb("#0F1222")
#let ink2     = rgb("#3D4456")
#let ink3     = rgb("#6B7385")
#let rule-c   = rgb("#D5D9E2")
#let mist     = rgb("#F4F5F8")
#let paper    = rgb("#FFFFFF")
#let violet   = rgb("#4C35C9")
#let violet-d = rgb("#33228F")
#let violet-s = rgb("#ECE9FB")
#let ok       = rgb("#17803D")
#let warn     = rgb("#9A5A00")
#let err      = rgb("#C0322B")
#let info     = rgb("#0B6E8A")
// team colours (contribution chart)
#let c-matteo    = rgb("#4C35C9")
#let c-francesco = rgb("#0E7C86")
#let c-mathias   = rgb("#C2410C")
#let c-gabriele  = rgb("#5B6478")
// persona colours, as in the app
#let m1 = rgb("#B84E00"); #let m2 = rgb("#0072B2"); #let m3 = rgb("#00785A"); #let m4 = rgb("#A8477F"); #let m5 = rgb("#7A5F00")

// aliases for chapters written against v1
#let night   = ink
#let night2  = ink
#let act     = violet
#let act-d   = violet-d
#let act-s   = violet-s
#let iris    = violet
#let iris-ln = rgb("#9C8FE6")
#let iris-bg = violet-s
#let canvas  = mist
#let subtle  = rgb("#EBEDF2")
#let line-c  = rule-c
#let gold    = violet
#let gold-l  = violet-s

// ---------- type ----------
#let serif   = ("Source Serif 4",)
#let sans    = ("IBM Plex Sans",)
#let mono    = ("IBM Plex Mono",)
#let display = sans

// ---------- grid (A4, mirrored) ----------
// text column 126 mm; the outer margin carries side notes.
#let m-inside = 26mm
#let m-outside = 26mm
#let side-w = 0mm
#let gutter = 0mm
#let full-w = 210mm - m-inside - m-outside + side-w + gutter

#let is-odd() = calc.odd(here().page())

// running header state
#let running = state("running", "")

// content that spans text column + outer margin
#let wide(body) = block(width: 100%, body)

// Side notes now sit in the text column, as a quiet aside with a left rule.
#let sidenote(body) = block(width: 100%, breakable: false, above: 0.9em, below: 0.9em,
  inset: (left: 10pt, y: 2pt), stroke: (left: 1pt + rule-c), [
    #set text(font: sans, size: 7.8pt, fill: ink2, hyphenate: false)
    #set par(leading: 0.55em, justify: false, first-line-indent: 0pt)
    #body
  ])

// Evidence labels were removed at the team's request; ev() renders nothing.
#let ev(label) = none

// ---------- chat line (real wording only) ----------
#let chat(who, color, body, agent: false) = block(breakable: false, spacing: 5pt,
  grid(columns: (15pt, 1fr), column-gutter: 6pt,
    circle(radius: 7pt, fill: if agent { violet } else { color },
      align(center + horizon, text(font: sans, size: 6.6pt, weight: 600, fill: white, who.first()))),
    block(fill: if agent { violet-s } else { mist }, radius: 3pt, inset: (x: 8pt, y: 6pt), width: 100%, [
        #text(font: sans, size: 7.2pt, weight: 600, fill: if agent { violet } else { color }, who) \
        #text(font: sans, size: 8.4pt, fill: ink, body)
      ])))

// ---------- callouts ----------
#let keyidea(body) = block(width: 100%, inset: (left: 11pt, y: 3pt), stroke: (left: 1.5pt + violet),
  text(font: serif, size: 13pt, weight: 400, fill: ink, style: "italic", body))

#let panel(title: none, body, dashed: false, fill: mist) = block(width: 100%, breakable: false,
  fill: if dashed { violet-s } else { fill }, radius: 3pt, inset: 11pt, [
    #set par(justify: false, first-line-indent: 0pt, leading: 0.55em)
    #set text(hyphenate: false)
    #if title != none [#text(font: sans, size: 8.4pt, weight: 600, fill: ink, title) #v(1pt)]
    #set text(font: sans, size: 8.2pt, fill: ink2)
    #body
  ])

#let small(body) = text(font: sans, size: 7.8pt, fill: ink2, body)

// ---------- tables ----------
#let ttable(..args) = {
  set text(font: sans, size: 8pt, fill: ink, number-type: "lining", number-width: "tabular")
  set par(justify: false, first-line-indent: 0pt, leading: 0.5em)
  set text(hyphenate: false)
  // the first row is the header: repeated after a page break; a row never splits
  set table.cell(breakable: false)
  let cells = args.pos()
  if cells.first().func() != table.header {
    let n = args.named().columns.len()
    cells = (table.header(..cells.slice(0, n)), ..cells.slice(n))
  }
  table(align: left + top, stroke: (x, y) => (bottom: if y == 0 { 0.8pt + ink } else { 0.4pt + rule-c }),
    inset: (x: 5pt, top: 4.6pt, bottom: 4.6pt), fill: none,
    ..args.named(), ..cells)
}
#let th(body) = text(font: sans, size: 7.8pt, weight: 500, fill: ink, body)
#let num(body) = text(font: mono, size: 7.6pt, body)

#let mark(kind) = box(baseline: -0.5pt, {
  let r = 2.7pt
  if kind == "full" { circle(radius: r, fill: ink) }
  else if kind == "half" {
    box(width: 2 * r, height: 2 * r, {
      place(circle(radius: r, stroke: 0.7pt + ink))
      place(box(width: r, height: 2 * r, clip: true, circle(radius: r, fill: ink)))
    })
  } else { circle(radius: r - 0.35pt, stroke: 0.7pt + ink3) }
})
#let yes  = text(fill: ink, weight: 600, "Supported")
#let part = text(fill: ink2, "Partially")
#let no   = text(fill: ink3, "Not found")

// ---------- chapter opener ----------
// A new page, not a full-bleed opener. The level-1 heading is emitted (and
// hidden by the show rule in setup.typ) so outline and bookmarks work.
#let chapter(title, lede: none, numbered: true, short: none) = {
  pagebreak(weak: true)
  running.update(if short != none { short } else { title })
  counter(figure.where(kind: image)).update(0)
  counter(figure.where(kind: table)).update(0)
  if numbered { heading(level: 1, numbering: "1", title) } else { heading(level: 1, numbering: none, title) }
  v(16mm)
  block(width: 100%, spacing: 0pt, {
    set par(justify: false, first-line-indent: 0pt)
    if numbered {
      context text(font: mono, size: 10pt, weight: 500, fill: violet,
        "Chapter " + counter(heading).display("1"))
      v(5mm)
    }
    block(spacing: 0pt, text(font: sans, weight: 600, size: 30pt, fill: ink, tracking: -0.015em,
      hyphenate: false, { set par(leading: 0.3em); title }))
    if lede != none {
      v(5.5mm)
      block(width: 112mm, spacing: 0pt, {
        set par(leading: 0.55em)
        text(font: serif, size: 12pt, style: "italic", fill: ink2, lede)
      })
    }
    v(8mm)
    wide(line(length: 100%, stroke: 0.5pt + rule-c))
    v(9mm)
  })
}
