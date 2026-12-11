"""Compose MacBook + iPhone mockups (CSS, rendered by headless Chrome, transparent PNG)."""
import pathlib, subprocess
ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "assets/devices/v2/src"
OUT = ROOT / "assets/devices/v2"
CSS = (ROOT / "scripts/devices_v2/devices.css").read_text()
STATUS = '''<div class="status"><div class="time">9:41</div>
<svg style="right:86px" width="19" height="12" viewBox="0 0 19 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="#000"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#000"/><rect x="10" y="3" width="3" height="9" rx="1" fill="#000"/><rect x="15" y="0" width="3" height="12" rx="1" fill="#000"/></svg>
<svg style="right:60px" width="17" height="12" viewBox="0 0 17 12"><path d="M8.5 2.2c2.4 0 4.6.9 6.3 2.5l1.2-1.2C14 1.5 11.4.4 8.5.4S3 1.5 1 3.5l1.2 1.2C3.9 3.1 6.1 2.2 8.5 2.2zm0 3.6c1.4 0 2.7.5 3.7 1.4l1.2-1.2C12.1 4.8 10.4 4 8.5 4S4.9 4.8 3.6 6l1.2 1.2c1-.9 2.3-1.4 3.7-1.4zm0 3.6c-.5 0-1 .2-1.3.5L8.5 11.2l1.3-1.3c-.3-.3-.8-.5-1.3-.5z" fill="#000"/></svg>
<svg style="right:22px" width="28" height="13" viewBox="0 0 28 13"><rect x=".5" y=".5" width="24" height="12" rx="3.5" fill="none" stroke="#000" opacity=".4"/><rect x="2" y="2" width="21" height="9" rx="2.2" fill="#000"/><path d="M26 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2z" fill="#000" opacity=".45"/></svg></div>'''

def mbp(img, x, y, url="cadence-group-coordinator.vercel.app"):
    menu = ('<div class="menubar"><b>Chrome</b><span>File</span><span>Edit</span><span>View</span><span>History</span>'
            '<span>Window</span><span>Help</span><div class="right"><span>Wed 10 Dec</span><span>9:41</span></div></div>')
    lock = '<svg width="10" height="12" viewBox="0 0 10 12"><rect x="1" y="5" width="8" height="7" rx="1.5" fill="#6b7385"/><path d="M3 5V3.5a2 2 0 014 0V5" stroke="#6b7385" stroke-width="1.4" fill="none"/></svg>'
    browser = ('<div class="browser"><span class="tl" style="background:#ff5f57"></span><span class="tl" style="background:#febc2e"></span>'
               f'<span class="tl" style="background:#28c840"></span><div class="url">{lock}{url}</div><span style="width:60px"></span></div>')
    return f'''<div class="mbp" style="left:{x}px;top:{y}px"><div class="lid"><div class="glass"><div class="screen">{menu}{browser}
<img class="app" src="file://{SRC/img}" style="width:1163px"><div class="notch"></div></div><div class="glare"></div></div></div><div class="hinge"></div><div class="base"></div><div class="shadow"></div></div>'''

def iph(img, x, y, scale=1.0):
    return f'''<div class="iph" style="left:{x}px;top:{y}px;transform:scale({scale});transform-origin:0 0"><div class="shadow"></div><div class="frame"></div>
<div class="btn l action"></div><div class="btn l volup"></div><div class="btn l voldown"></div><div class="btn r power"></div><div class="cam-control"></div>
<div class="bezel"></div><div class="screen">{STATUS}<div class="content"><img src="file://{SRC/img}" style="width:402px;display:block"></div>
<div class="island"></div><div class="home"></div><div class="glare"></div></div></div>'''

def render(name, body, w, h, scale=2.5):
    html = OUT / f"_{name}.html"
    html.write_text(f"<!doctype html><html><head><style>{CSS}</style></head><body><div class='stage' style='width:{w}px;height:{h}px'>{body}</div></body></html>")
    out = OUT / f"{name}.png"
    subprocess.run(["google-chrome", "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--window-size={w},{h}",
                    f"--force-device-scale-factor={scale}", "--default-background-color=00000000", "--allow-file-access-from-files",
                    f"--screenshot={out}", f"file://{html}"], capture_output=True)
    html.unlink(); print(out)

PH = 0.64  # iPhone 16 Pro is about 0.23 of a 14" MacBook Pro's width; a bit larger reads better
def duo(name, laptop, phone):
    w, h = 1420, 960
    render(name, mbp(laptop, 60, 30) + iph(phone, w - 430 * PH - 20, h - 902 * PH - 46, PH), w, h)

duo("hero", "16-cs5-owner-card-fit.png", "m-cs5-card.png")
duo("cs5", "16-cs5-owner-card-fit.png", "m-cs5-card.png")
duo("landing", "01-landing-hero-fit.png", "m-cs5-card.png")
render("macbook-space", mbp("20-cs3-decision-card-fit.png", 80, 30), 1360, 960)
render("iphone-cs5", iph("m-cs5-card.png", 40, 20), 510, 990)
