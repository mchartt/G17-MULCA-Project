# Third-party code in the reader

| Package | Version | Licence | Used for |
|---|---|---|---|
| pdfjs-dist (Mozilla pdf.js) | 6.5.438 | Apache-2.0 | Reading the PDF, drawing pages, text layer, search text |
| page-flip (StPageFlip by Nodlik) | 2.0.7 | MIT | Page turning with curl, shadows and corner drag |
| vite | 8.4.2 | MIT | Build only (not shipped) |
| typescript | 7.0.2 | Apache-2.0 | Type checking only (not shipped) |

Fonts (served as WOFF2, converted from the files in `assets/fonts/book`):
Newsreader (Production Type, SIL Open Font License 1.1) and Schibsted Grotesk
(Schibsted, SIL Open Font License 1.1).

The full licence texts ship with the packages in `node_modules/*/LICENSE`.
