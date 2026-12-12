# Missing information and open points (10 Dec 2026)

Things only the team can fill in or decide before submission.

1. Emails of all four members (cover shows "email to be added"). Course asks name, surname, email.
2. Spelling of Mathias / Matias Chialva (the document uses "Mathias").
3. Members' contribution, "Sections of this document" table: rows marked "to confirm" need owners (Responsible / Contributor).
4. Academic year on the cover (2026-27) vs the course file name (2025-2026).
5. Whether to state that AI tools helped write code and this document (course policy).
6. Playwright e2e: 12 of 17 passed in our container run, 5 failed (first-steps, CS3, space, plan, stress). Probably environment; rerun on a team laptop before the demo.
7. Client test C08 (Discord card from chat reaching everyone) fails reproducibly offline; server voice test fails (pre-existing).
8. Cost figures are the server's own estimates from token counts, not an Azure invoice.
9. ren2026 (ASEE 2026) has no URL/DOI in the bibliography.
10. Editorial reference attachment mentioned in the brief was never received.
11. Flipbook: not deployed. Choose GitHub Pages or Vercel; once deployed the PDF is public at /book.pdf.

## Cover (updated 10 Dec 2026, evening)
The course file (AUI Deliverables 2025-2026, "General structure", item 1) asks for the project title, the members with name, surname and email, and an abstract of at most 150 words on the cover. We followed the strict reading: the cover keeps the logo design and carries the four members, their emails and the abstract in a small block in its lower half. The Politecnico and i3Lab logos are still text until the image files are added in assets/logos/ (polimi.png, i3lab.png).

## Status on 11 Dec 2026 (final pass)
- Closed: emails (1), spelling Matias (2), contribution table (3), academic year 2026-27 kept (4), ASEE DOI added (9), flipbook deployed on Render as the static site cadence-flipbook from branch `flipbook` (11).
- Fixed in this pass: table 4.1 pointed to section 4.5 for the rules (now 5.5); scenario G and figures 4.13-4.16 are stated as screenshots of the friends' Discord server (confirmed by the team on 11 Dec), in chapter 4 and Annex C; RQ2 is described as a design answer still to be tested, not as answered; reference [9] says that commit dddf64a is the team's fork; accessibility re-checked on 11 Dec with axe on 24 screens of the delivered app, 0 WCAG 2.1 A/AA violations (e2e/axe-onboarding.mjs, axe-pages.mjs, axe-account.mjs; the older e2e/axe.mjs no longer matches the UI).
- Still open: (5) a statement on AI tools used for code and for this document, if the course asks for it; (6, 7) the failing Playwright and C08 tests are reported in chapter 6 as they are.
