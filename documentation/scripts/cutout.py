"""Remove the studio background from the device photos (keeps devices only),
then composite the real screenshots. Output: transparent PNG."""
import pathlib, numpy as np, cv2, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from devices import green_alpha, regions, cover, SHOTS
ROOT = pathlib.Path(__file__).resolve().parents[1]
D = ROOT / "assets/devices"
def device_mask(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    h, w = g.shape
    # background model: quadratic surface fitted on a border frame of pixels
    m = np.zeros_like(g, bool); b = 60
    m[:b] = m[-b:] = True; m[:, :b] = m[:, -b:] = True
    yy, xx = np.mgrid[0:h, 0:w]; X = xx / w; Y = yy / h
    A = np.stack([np.ones_like(X), X, Y, X * X, Y * Y, X * Y], -1)
    coef, *_ = np.linalg.lstsq(A[m], g[m], rcond=None)
    bg = A @ coef
    fg = ((bg - g) > 75) | (green_alpha(img) > 0.3)
    fg = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    keep = np.zeros_like(fg)
    for i in range(1, n):
        if st[i][4] > 60000: keep[lab == i] = 1
    cnts, _ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    filled = np.zeros_like(keep); cv2.drawContours(filled, cnts, -1, 1, -1)
    filled = cv2.erode(filled, np.ones((3, 3), np.uint8))
    return cv2.GaussianBlur(filled.astype(np.float32), (0, 0), 1.0)
def make(photo, shots, out):
    img = cv2.imread(str(D / "src" / photo))
    ga = green_alpha(img)
    res = img.astype(np.float32)
    for (x, y, w, h, _), shot in zip(regions(ga), shots):
        x, y, w, h = x - 3, y - 3, w + 6, h + 6
        src = cv2.imread(str(SHOTS / shot))
        if h / w > 1.8:
            band = int(h * 0.075); fit = cv2.resize(src, (w, int(src.shape[0] * w / src.shape[1])), interpolation=cv2.INTER_AREA)[: h - band]
            s = np.full((h, w, 3), 255, np.uint8); s[band:band + fit.shape[0]] = fit
        else:
            s = cover(src, w, h)
        s = s.astype(np.float32)
        yy, xx = np.mgrid[0:h, 0:w]
        s = np.clip(s + np.clip(1 - np.abs((xx / w + yy / h) - 0.55) * 6, 0, 1)[..., None] * 10, 0, 255)
        al = ga[y:y + h, x:x + w][..., None]; roi = res[y:y + h, x:x + w]
        sp = roi.copy(); sp[..., 1] = np.minimum(sp[..., 1], np.maximum(sp[..., 0], sp[..., 2]))
        res[y:y + h, x:x + w] = s * al + sp * (1 - al)
    a = device_mask(img)
    ys, xs = np.where(a > 0.02)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([np.clip(res, 0, 255).astype(np.uint8), (a * 255).astype(np.uint8)])[y0:y1, x0:x1]
    cv2.imwrite(str(D / "out" / out), rgba)
    print(out, rgba.shape)
make("duo.png", ["16-cs5-owner-card.png", "34-mobile-console.png"], "duo-cs5.png")
make("duo.png", ["19-cs7-dependency-card.png", "34-mobile-console.png"], "duo-cs7.png")
make("duo.png", ["01-landing-hero.png", "33-mobile-landing.png"], "duo-landing.png")
make("phone.png", ["34-mobile-console.png"], "phone-console.png")
make("phone.png", ["33-mobile-landing.png"], "phone-landing.png")
