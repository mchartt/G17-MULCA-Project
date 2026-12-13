"""Tiny deterministic SVG kit for the v2 diagrams (DESIGN.md, "Diagrams").
1 SVG unit = 1 pt at print size, so font sizes are real sizes on the page.
Icons: Tabler Icons (MIT), read from node_modules/@tabler/icons."""
import pathlib, re
from PIL import ImageFont

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FONTS = ROOT / "assets/fonts/v2"
OUT = ROOT / "diagrams/v2"
OUT.mkdir(parents=True, exist_ok=True)

INK, INK2, INK3, RULE, MIST, PAPER = "#0F1222", "#3D4456", "#6B7385", "#D5D9E2", "#F4F5F8", "#FFFFFF"
VIOLET, VSOFT = "#4C35C9", "#ECE9FB"
STROKE = "#8A91A1"          # box outline (ink-3 family, a touch lighter for hairlines)
FAM = "IBM Plex Sans"

_F = {w: ImageFont.truetype(str(FONTS / f"IBMPlexSans-{w}.ttf"), 100) for w in (400, 500, 600, 700)}


def tw(s, size, w=400):
    return _F[w].getlength(s) * size / 100


def wrap(s, size, width, w=400):
    out = []
    for para in s.split("\n"):
        cur = ""
        for word in para.split():
            t = (cur + " " + word).strip()
            if tw(t, size, w) <= width or not cur:
                cur = t
            else:
                out.append(cur)
                cur = word
        out.append(cur)
    return out


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _icon_paths(name):
    src = (HERE / "node_modules/@tabler/icons/icons/outline" / f"{name}.svg").read_text()
    body = re.sub(r"<svg[^>]*>|</svg>", "", src, flags=re.S)
    body = re.sub(r'<path stroke="none" d="M0 0h24v24H0z" fill="none"\s*/>', "", body)
    return body.strip()


class Box:
    def __init__(self, x, y, w, h):
        self.x, self.y, self.w, self.h = x, y, w, h

    @property
    def cx(self): return self.x + self.w / 2

    @property
    def cy(self): return self.y + self.h / 2

    @property
    def r(self): return self.x + self.w

    @property
    def b(self): return self.y + self.h

    def top(self, f=0.5): return (self.x + self.w * f, self.y)

    def bottom(self, f=0.5): return (self.x + self.w * f, self.b)

    def left(self, f=0.5): return (self.x, self.y + self.h * f)

    def right(self, f=0.5): return (self.r, self.y + self.h * f)


class D:
    def __init__(self, w):
        self.W = w
        self.el = []
        self.H = 0

    # ---- primitives -------------------------------------------------------
    def raw(self, s):
        self.el.append(s)

    def rect(self, x, y, w, h, fill=PAPER, stroke=STROKE, sw=0.75, r=3, dash=None):
        da = f' stroke-dasharray="{dash}"' if dash else ""
        st = f'stroke="{stroke}" stroke-width="{sw}"' if stroke else 'stroke="none"'
        self.el.append(f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" rx="{r}" fill="{fill}" {st}{da}/>')
        self.H = max(self.H, y + h)

    def text(self, x, y, s, size=8.5, w=400, fill=INK, anchor="start", italic=False, family=FAM):
        it = ' font-style="italic"' if italic else ""
        self.el.append(f'<text x="{x:.2f}" y="{y:.2f}" font-family="{family}" font-weight="{w}" font-size="{size}" fill="{fill}" text-anchor="{anchor}"{it}>{esc(s)}</text>')
        self.H = max(self.H, y + size * 0.3)

    def lines(self, x, y, lines, size=8.5, w=400, fill=INK, anchor="start", lead=1.28):
        for i, l in enumerate(lines):
            self.text(x, y + i * size * lead, l, size, w, fill, anchor)
        return len(lines) * size * lead

    def icon(self, name, x, y, size=13, color=INK2, sw=0.95):
        k = size / 24
        self.el.append(f'<g transform="translate({x:.2f} {y:.2f}) scale({k:.4f})" fill="none" stroke="{color}" '
                       f'stroke-width="{sw / k:.3f}" stroke-linecap="round" stroke-linejoin="round">'
                       f'{_icon_paths(name)}</g>')

    def line(self, pts, color=INK2, sw=0.75, dash=None, arrow=True, r=4, start=None):
        """Orthogonal polyline with rounded corners and a small solid arrowhead."""
        d = f"M{pts[0][0]:.2f} {pts[0][1]:.2f}"
        for i in range(1, len(pts)):
            x, y = pts[i]
            if i < len(pts) - 1 and r:
                px, py = pts[i - 1]
                nx, ny = pts[i + 1]
                l1 = max(abs(x - px), abs(y - py))
                l2 = max(abs(nx - x), abs(ny - y))
                rr = min(r, l1 / 2, l2 / 2)
                if arrow and i == len(pts) - 2:  # last corner: leave a straight run for the arrowhead
                    rr = max(0.0, min(rr, l2 - 7))
                ax = x - (x - px) / l1 * rr if l1 else x
                ay = y - (y - py) / l1 * rr if l1 else y
                bx = x + (nx - x) / l2 * rr if l2 else x
                by = y + (ny - y) / l2 * rr if l2 else y
                d += f" L{ax:.2f} {ay:.2f} Q{x:.2f} {y:.2f} {bx:.2f} {by:.2f}"
            else:
                d += f" L{x:.2f} {y:.2f}"
        da = f' stroke-dasharray="{dash}"' if dash else ""
        mk = ' marker-end="url(#ah)"' if arrow else ""
        if arrow and color == VIOLET:
            mk = ' marker-end="url(#ahv)"'
        ms = f' marker-start="url(#{start})"' if start else ""
        self.el.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}"{da}{mk}{ms}/>')
        for _, yy in pts:
            self.H = max(self.H, yy)

    def label(self, x, y, s, size=7.2, fill=INK3, anchor="middle", bg=True, w=400):
        """Small connector label, knocked out of whatever is behind it."""
        if bg:
            ww = tw(s, size, w)
            x0 = {"middle": x - ww / 2, "start": x, "end": x - ww}[anchor]
            self.rect(x0 - 2, y - size * 0.82, ww + 4, size * 1.12, fill=PAPER, stroke=None, r=1)
        self.text(x, y, s, size, w, fill, anchor)

    # ---- composite --------------------------------------------------------
    def node(self, x, y, w, title, sub=None, icon=None, kind="plain", size=8.5, subsize=7.3, pad=7, h=None, align="left"):
        """A box with optional icon, a title and a muted subtitle. kind: plain|mist|accent|dashed."""
        fill, stroke, tfill, dash = {
            "plain": (PAPER, STROKE, INK, None),
            "mist": (MIST, STROKE, INK, None),
            "accent": (VSOFT, VIOLET, INK, None),
            "dashed": (VSOFT, VIOLET, INK, "3 2"),
        }[kind]
        ic = 15 if icon else 0
        inner = w - 2 * pad - (ic + 5 if icon else 0)
        tl = wrap(title, size, inner, 600)
        sl = wrap(sub, subsize, inner) if sub else []
        content = len(tl) * size * 1.25 + (len(sl) * subsize * 1.3 + 2 if sl else 0)
        hh = h or max(content + 2 * pad, ic + 2 * pad)
        self.rect(x, y, w, hh, fill, stroke, 0.75, 3, dash)
        top = y + (hh - content) / 2
        tx = x + pad + (ic + 5 if icon else 0)
        if align == "center" and not icon:
            tx = x + w / 2
        anchor = "middle" if (align == "center" and not icon) else "start"
        if icon:
            self.icon(icon, x + pad, y + (hh - ic) / 2 if hh < 40 else top - 1, ic, VIOLET if kind in ("accent", "dashed") else INK2)
        yy = top + size * 0.95
        for l in tl:
            self.text(tx, yy, l, size, 600, tfill, anchor)
            yy += size * 1.25
        yy += 2 - size * 1.25 + subsize * 1.3
        for l in sl:
            self.text(tx, yy, l, subsize, 400, INK3, anchor)
            yy += subsize * 1.3
        return Box(x, y, w, hh)

    def group(self, x, y, w, h, title, icon=None, sub=None):
        self.rect(x, y, w, h, MIST, None, r=4)
        tx = x + 9
        if icon:
            self.icon(icon, x + 8, y + 6, 12, INK2)
            tx = x + 25
        self.text(tx, y + 15, title, 8, 600, INK2)
        if sub:
            self.text(tx + tw(title, 8, 600) + 6, y + 15, sub, 7.3, 400, INK3)
        return Box(x, y, w, h)

    # ---- output -----------------------------------------------------------
    def save(self, name, pad=4):
        H = self.H + pad
        defs = (f'<defs><marker id="ah" viewBox="0 0 8 8" markerWidth="5.5" markerHeight="5.5" refX="7.2" refY="4" orient="auto" markerUnits="userSpaceOnUse">'
                f'<path d="M0 0.6 L8 4 L0 7.4 z" fill="{INK2}"/></marker>'
                f'<marker id="ahv" viewBox="0 0 8 8" markerWidth="5.5" markerHeight="5.5" refX="7.2" refY="4" orient="auto" markerUnits="userSpaceOnUse">'
                f'<path d="M0 0.6 L8 4 L0 7.4 z" fill="{VIOLET}"/></marker>'
                f'<marker id="dot" viewBox="0 0 8 8" markerWidth="4" markerHeight="4" refX="4" refY="4" markerUnits="userSpaceOnUse">'
                f'<circle cx="4" cy="4" r="3.4" fill="{INK2}"/></marker></defs>')
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.W}pt" height="{H:.1f}pt" viewBox="0 0 {self.W} {H:.1f}">'
               + defs + f'<rect width="{self.W}" height="{H:.1f}" fill="{PAPER}"/>' + "".join(self.el) + "</svg>")
        p = OUT / f"{name}.svg"
        p.write_text(svg)
        return p


def band(d, y, h, title, sub=None, gutter=78, W=None, icon=None):
    """A full-width tier: mist band with its title in a left gutter (no connector ever crosses it)."""
    W = W or d.W
    d.rect(0, y, W, h, MIST, None, r=4)
    tl = wrap(title, 8.2, gutter - 14, 600)
    yy = y + 16
    for l in tl:
        d.text(9, yy, l, 8.2, 600, INK2); yy += 10.5
    if sub:
        for l in wrap(sub, 7, gutter - 14):
            d.text(9, yy + 1, l, 7, 400, INK3); yy += 8.8
    return Box(0, y, W, h)
