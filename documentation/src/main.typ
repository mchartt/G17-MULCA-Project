// Cadence — AUI project documentation. Single source for documentation.pdf
// and for the flipbook reader (scripts/build.sh renders both from this file).
#import "theme.typ": *
#import "setup.typ": book
#import "cover.typ": cover
#show: book

#cover(
  members: (
    ("Matteo Cesandri", "EIT Digital, Data Science", "matteo.cesandri@mail.polimi.it"),
    ("Francesco Giuseppe Orlando", "Interaction & Product Designer", "francesco.orlando@mail.polimi.it"),
    ("Matias Chialva", "Computer Science and Engineering", "matias.chialva@mail.polimi.it"),
    ("Gabriele Nicolò", "Computer Science and Engineering", "gabriele.nicolo@mail.polimi.it"),
  ),
  abstract: include "chapters/abstract.typ",
)

#include "chapters/front.typ"
#include "chapters/01-summary.typ"
#include "chapters/02-requirements.typ"
#include "chapters/03-state-of-the-art.typ"
#include "chapters/04-ux.typ"
#include "chapters/05-implementation.typ"
#include "chapters/06-evaluation.typ"
#include "chapters/07-value.typ"
#include "chapters/08-discussion.typ"
#include "chapters/09-business.typ"

#chapter("Bibliography", numbered: false, lede: [ACM reference format. Web sources list the date we read them.])
#set par(first-line-indent: 0pt)
#bibliography("refs.bib", style: "acm.csl", title: none, full: false)

#include "chapters/annexes.typ"
