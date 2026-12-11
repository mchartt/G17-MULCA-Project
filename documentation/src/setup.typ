#import "theme.typ": *

// true on a page where a chapter starts: no running header there
#let opener-page() = {
  let p = here().page()
  query(heading.where(level: 1)).any(h => h.location().page() == p)
}

#let book(body) = {
  set document(title: "Cadence: a proactive group coordinator for student teams",
    author: ("Matteo Cesandri", "Francesco Giuseppe Orlando", "Matias Chialva", "Gabriele Nicolò"),
    keywords: ("conversational agent", "group coordination", "CSCL", "proactive AI"))
  set page(paper: "a4", binding: left,
    margin: (inside: m-inside, outside: m-outside, top: 25mm, bottom: 24mm),
    header-ascent: 40%,
    header: context {
      let r = running.get()
      if r == "" or opener-page() { return }
      set text(font: sans, size: 7.5pt, fill: ink3)
      let w = 100% + side-w + gutter
      if is-odd() { block(width: w, align(right, r)) }
      else { pad(left: -(side-w + gutter), [Cadence #h(10pt) Advanced User Interfaces]) }
    },
    footer: context {
      if running.get() == "" { return }
      let n = str(counter(page).get().first())
      set text(font: mono, size: 8pt, fill: ink2)
      if is-odd() { block(width: 100% + side-w + gutter, align(right, n)) }
      else { pad(left: -(side-w + gutter), n) }
    })
  set text(font: serif, size: 10.4pt, fill: ink, lang: "en", region: "gb", hyphenate: true,
    number-type: "lining")
  set par(justify: true, leading: 0.72em, spacing: 1.05em, first-line-indent: (amount: 1.2em, all: false))
  show heading: set text(font: sans, fill: ink)
  show heading.where(level: 1): it => none
  set heading(numbering: (..n) => if n.pos().len() > 1 { numbering("1.1", ..n) })
  show heading.where(level: 2): it => {
    v(1.5em, weak: true)
    block(sticky: true, below: 0.85em, {
      set par(justify: false)
      if it.numbering != none {
        text(font: mono, size: 9.5pt, weight: 500, fill: violet, counter(heading).display(it.numbering))
        h(8pt)
      }
      text(font: sans, size: 14pt, weight: 600, fill: ink, tracking: -0.005em, it.body)
    })
  }
  show heading.where(level: 3): it => block(sticky: true, above: 1.3em, below: 0.6em,
    text(font: sans, size: 10.5pt, weight: 600, fill: ink, it.body))
  show heading.where(level: 4): it => block(sticky: true, above: 1em, below: 0.5em,
    text(font: sans, size: 9pt, weight: 500, fill: ink2, it.body))
  set list(marker: box(baseline: -2.2pt, circle(radius: 1.5pt, fill: violet)), indent: 0.2em, body-indent: 0.7em)
  set enum(indent: 0.2em, body-indent: 0.6em, numbering: n => text(font: mono, size: 8.5pt, fill: violet, str(n) + "."))
  // figures numbered per chapter: "Figure 4.2"
  set figure(numbering: (..n) => {
    let c = counter(heading).get().first()
    str(c) + "." + str(n.pos().first())
  })
  show figure.caption: it => context {
    set text(font: sans, size: 7.8pt, fill: ink3)
    set par(justify: false, leading: 0.5em, first-line-indent: 0pt)
    align(left, [#text(weight: 600, fill: ink, [#it.supplement #it.counter.display(it.numbering)]) #h(4pt) #it.body])
  }
  set figure(gap: 9pt)
  show figure: set block(spacing: 1.6em)
  show raw: set text(font: mono, size: 7.8pt)
  show link: set text(fill: violet)
  show ref: set text(fill: violet)
  set table(stroke: none)
  set footnote.entry(separator: line(length: 30%, stroke: 0.5pt + rule-c))
  show footnote.entry: set text(font: sans, size: 7.4pt, fill: ink2)
  body
}
