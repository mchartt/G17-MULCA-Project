import sys, pymupdf
from PIL import Image
d = pymupdf.open(sys.argv[1]); dpi = int(sys.argv[3]) if len(sys.argv) > 3 else 60
pages = sys.argv[4].split(",") if len(sys.argv) > 4 else None
ims = []
for i, p in enumerate(d):
    if pages and str(i + 1) not in pages: continue
    pix = p.get_pixmap(dpi=dpi); ims.append(Image.frombytes("RGB", (pix.width, pix.height), pix.samples))
w, h = ims[0].size; cols = min(6, len(ims)) if not pages else min(2, len(ims)); rows = (len(ims) + cols - 1) // cols
s = Image.new("RGB", (cols * (w + 8), rows * (h + 8)), "#777")
for i, im in enumerate(ims): s.paste(im, ((i % cols) * (w + 8), (i // cols) * (h + 8)))
s.save(sys.argv[2]); print(d.page_count, s.size)
