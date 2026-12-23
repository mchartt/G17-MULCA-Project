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
copies that file to `public/book.pdf` (with the brand images) before building, and
draws the cover of the opening animation from its first page.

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

## Hosting

Vercel, project `cadence-flipbook`, root directory `documentation/reader`
(settings in `vercel.json`). A merge into `gitlab-dev` that changes the reader,
`../output/documentation.pdf` or the brand images builds and publishes the site;
other merges skip it. The PDF is public at `…/book.pdf`.

The site used to be on Render, from the branch `flipbook`: a build made by hand,
and Render's build minutes run out.
