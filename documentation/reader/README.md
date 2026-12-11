# Cadence reader

The project documentation as a book you can leaf through: a static site that
shows `documentation.pdf` with page turns, contents, thumbnails, search, zoom
and a plain reading mode. It needs no server code: any static host works.

## Which PDF it shows

One setting, in `reader.config.json`:

```json
{ "source": "../output/proto.pdf" }
```

Change it to `../output/documentation.pdf` for the final book. `npm run build`
copies that file to `public/book.pdf` (with the brand images) before building.

## Build

```bash
cd reader
npm ci            # first time only
npm run build     # -> dist/
python3 -m http.server 4173 -d dist   # look at it on http://127.0.0.1:4173
```

`npm run dev` runs a live dev server instead. QA screenshots:
`node qa/shoot.mjs http://127.0.0.1:4173/` (uses the Playwright copy in the web
app's `node_modules`; adjust the path in the script if needed).

## What it does

- The closed hardcover arrives, turns to face you and opens onto the first page
  (only when the book opens at page 1; Skip, any key or a click ends it).
- Two-page spreads on wide screens, one page on phones. Turn pages by dragging a
  corner, clicking, swiping, the arrow buttons or the keyboard (← → Page Up/Down,
  Home, End). Long jumps go straight to the page.
- Contents (from the PDF bookmarks), page thumbnails and full-text search in the
  side panel; a page box to jump to any page.
- Zoom (100–300 %), full screen, Download PDF.
- Links to a page: `…/#p=12`. The last page read is remembered on the device.
- Reduced motion (system setting): no intro and no page curl, pages cross-fade.
- Reading mode: every page in one scrolling column with a selectable text layer,
  for screen readers, copy and paste and small screens. The skip link at the top
  opens it.
- `?nointro` in the address skips the opening animation.

## Hosting (not done yet: needs the team's go-ahead)

**GitHub Pages.** Create a repository (it can be private only on paid plans;
Pages on a free account needs a public repository), put the contents of
`dist/` on a `gh-pages` branch or in `/docs` on `main`, then Settings → Pages →
choose that branch and folder. The site works under `/<repo>/` because the
build uses relative paths.

**Vercel.** `npx vercel deploy dist --prod` from this folder (asks to log in the
first time), or import the repository in the Vercel dashboard with build command
`npm run build`, output directory `dist`, root directory `reader`. Static
hosting is free on the Hobby plan.

Either way the PDF is public at `…/book.pdf` once deployed.
