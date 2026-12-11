"""Put real Cadence screenshots into the device photos (green screens).
Device photos: generated with ElevenLabs (Seedream 5.5) on 10 Dec 2026 with
chroma-green screens; screens are replaced pixel-for-pixel, nothing is redrawn."""
import sys, pathlib, numpy as np, cv2
ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOTS = ROOT / "assets/screenshots/final"
def green_alpha(img):
    f = img.astype(np.float32)
    b, g, r = f[..., 0], f[..., 1], f[..., 2]
    k = g - np.maximum(r, b)          # greenness
    return np.clip((k - 40) / 90, 0, 1)
def regions(alpha):
    m = (alpha > 0.5).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    out = [stats[i] for i in range(1, n) if stats[i][4] > 20000]
    return sorted(out, key=lambda s: s[0])  # left to right
def cover(shot, w, h, anchor_top=True):
    sh, sw = shot.shape[:2]
    s = max(w / sw, h / sh)
    r = cv2.resize(shot, (int(np.ceil(sw * s)), int(np.ceil(sh * s))), interpolation=cv2.INTER_AREA)
    y0 = 0 if anchor_top else (r.shape[0] - h) // 2
    x0 = (r.shape[1] - w) // 2
    return r[y0:y0 + h, x0:x0 + w]
def compose(photo, shots, out):
    img = cv2.imread(str(photo))
    a = green_alpha(img)
    regs = regions(a)
    res = img.astype(np.float32)
    for (x, y, w, h, _), shot in zip(regs, shots):
        if shot is None: continue
        pad = 3
        x, y, w, h = x - pad, y - pad, w + 2 * pad, h + 2 * pad
        src = cv2.imread(str(SHOTS / shot))
        if h / w > 1.8:  # phone: leave the status-bar area around the Dynamic Island
            band = int(h * 0.075)
            body = src.shape[1] / w
            fit = cv2.resize(src, (w, int(src.shape[0] / body)), interpolation=cv2.INTER_AREA)[: h - band]
            s = np.full((h, w, 3), 255, np.uint8); s[band:band + fit.shape[0]] = fit
            s = s.astype(np.float32)
        else:
            s = cover(src, w, h).astype(np.float32)
        # faint glass reflection, top-left to bottom-right
        yy, xx = np.mgrid[0:h, 0:w]
        glare = np.clip(1 - np.abs((xx / w + yy / h) - 0.55) * 6, 0, 1)[..., None] * 10
        s = np.clip(s + glare, 0, 255)
        al = a[y:y + h, x:x + w][..., None]
        roi = res[y:y + h, x:x + w]
        # spill suppression on the edge pixels that keep some of the photo
        spill = roi.copy(); spill[..., 1] = np.minimum(spill[..., 1], np.maximum(spill[..., 0], spill[..., 2]))
        res[y:y + h, x:x + w] = s * al + spill * (1 - al)
    cv2.imwrite(str(out), np.clip(res, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92] if str(out).endswith(".jpg") else [])
    print(out, [r[:4] for r in regs])
if __name__ == "__main__":
    D = ROOT / "assets/devices"
    (D / "out").mkdir(exist_ok=True)
    compose(D / "src/duo.png", ["16-cs5-owner-card.png", "34-mobile-console.png"], D / "out/duo-cs5.jpg")
    compose(D / "src/duo.png", ["19-cs7-dependency-card.png", "33-mobile-landing.png"], D / "out/duo-cs7.jpg")
    compose(D / "src/duo.png", ["01-landing-hero.png", "33-mobile-landing.png"], D / "out/duo-landing.jpg")
    compose(D / "src/phone.png", ["34-mobile-console.png"], D / "out/phone-console.jpg")
