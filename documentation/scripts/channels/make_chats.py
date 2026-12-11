"""
Example Discord and Slack conversations with Cadence cards.

The card text follows the real card format of the app
(mulca_discord/coordinator/card_content.py, cards.py, slack/cards.py):
title "Cadence · <kind> · <need>", rationale in italics, fields, status line,
answer buttons on the first row and Why? / Helpful / Not now on the second.
Output: assets/screenshots/channel-examples/*.png (Chrome headless, 2x).
"""
from __future__ import annotations

import html
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/screenshots/channel-examples"
FONTS = ROOT / "assets/fonts/ui"
ICON = ROOT / "assets/brand/cadence-icon-512.png"
CHROME = "/usr/bin/google-chrome"

MEMBERS = {
    "Francesco Orlando": "#C2577A",
    "Matias Chialva": "#2F7FC1",
    "Matteo Cesandri": "#2E9E6B",
    "Gabriele Nicolò": "#C9822B",
}
HANDLES = {"Francesco Orlando": "francesco.orlando", "Matias Chialva": "matias_chialva", "Matteo Cesandri": "matteo.cesandri", "Gabriele Nicolò": "gabriele.nicolo"}

e = html.escape


def initials(name: str) -> str:
    return "".join(p[0] for p in name.split()[:2])


# ---------------------------------------------------------------- Discord

DISCORD_CSS = f"""
@font-face {{ font-family: N; src: url('{FONTS}/NotoSans-400.ttf'); font-weight: 400; }}
@font-face {{ font-family: N; src: url('{FONTS}/NotoSans-400i.ttf'); font-weight: 400; font-style: italic; }}
@font-face {{ font-family: N; src: url('{FONTS}/NotoSans-500.ttf'); font-weight: 500; }}
@font-face {{ font-family: N; src: url('{FONTS}/NotoSans-600.ttf'); font-weight: 600; }}
@font-face {{ font-family: N; src: url('{FONTS}/NotoSans-700.ttf'); font-weight: 700; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
body {{ background: #000; color: #dbdee1; font-family: N, sans-serif; font-size: 16px; line-height: 1.375; width: 920px; -webkit-font-smoothing: antialiased; }}
.chan {{ display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 16px; border-bottom: 1px solid #1e1f22; color: #f2f3f5; font-weight: 600; }}
.chan .hash {{ color: #80848e; font-size: 22px; font-weight: 400; }}
.chan .topic {{ color: #949ba4; font-weight: 400; font-size: 14px; border-left: 1px solid #3f4147; padding-left: 10px; margin-left: 4px; }}
.feed {{ padding: 8px 0 20px; }}
.divider {{ display: flex; align-items: center; gap: 8px; margin: 14px 16px 6px; color: #949ba4; font-size: 12px; font-weight: 600; }}
.divider::before, .divider::after {{ content: ''; flex: 1; height: 1px; background: #2b2d31; }}
.msg {{ display: grid; grid-template-columns: 40px 1fr; column-gap: 16px; padding: 2px 16px; margin-top: 17px; }}
.msg.cont {{ margin-top: 0; }}
.msg.cont .av {{ visibility: hidden; height: 0; }}
.av {{ width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-weight: 600; font-size: 15px; }}
.av img {{ width: 40px; height: 40px; border-radius: 50%; display: block; }}
.head {{ display: flex; align-items: baseline; gap: 6px; }}
.name {{ font-weight: 500; color: #f2f3f5; }}
.tag {{ background: #5865F2; color: #fff; font-size: 10px; font-weight: 600; border-radius: 3px; padding: 1px 4px; position: relative; top: -2px; }}
.ts {{ color: #949ba4; font-size: 12px; }}
.text {{ color: #dbdee1; }}
.mention {{ background: rgba(88,101,242,.3); color: #c9cdfb; border-radius: 3px; padding: 0 2px; font-weight: 500; }}
.embed {{ margin-top: 4px; max-width: 520px; background: #0a0a0c; border: 1px solid #262629; border-left: 4px solid #6C5CE7; border-radius: 4px; padding: 10px 16px 14px 12px; }}
.embed.ok {{ border-left-color: #2ECC70; }}
.etitle {{ color: #f2f3f5; font-weight: 700; font-size: 16px; margin-top: 4px; }}
.edesc {{ font-size: 14px; font-style: italic; margin-top: 8px; color: #dbdee1; }}
.field {{ margin-top: 8px; font-size: 14px; }}
.field b {{ display: block; color: #f2f3f5; font-weight: 600; margin-bottom: 2px; }}
.foot {{ margin-top: 10px; font-size: 12px; color: #dbdee1; font-weight: 500; }}
.row {{ display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }}
.btn {{ font-size: 14px; font-weight: 500; color: #fff; border-radius: 8px; height: 32px; padding: 0 16px; display: inline-flex; align-items: center; }}
.btn.primary {{ background: #5865F2; }} .btn.success {{ background: #248046; }} .btn.secondary {{ background: #2b2d31; border: 1px solid #3f4147; }}
"""


def d_avatar(who: str) -> str:
    if who == "Cadence":
        return f'<div class="av"><img src="{ICON.as_uri()}"></div>'
    return f'<div class="av" style="background:{MEMBERS[who]}">{initials(who)}</div>'


def d_msg(who: str, ts: str, body: str = "", *, cont: bool = False) -> str:
    name = HANDLES.get(who, who)
    tag = '<span class="tag">APP</span>' if who == "Cadence" else ""
    head = "" if cont else f'<div class="head"><span class="name">{e(name)}</span>{tag}<span class="ts">{ts}</span></div>'
    return f'<div class="msg{" cont" if cont else ""}">{d_avatar(who)}<div>{head}{body}</div></div>'


def d_text(t: str) -> str:
    return f'<div class="text">{t}</div>'


def d_card(title: str, rationale: str, fields: list[tuple[str, str]], status: str, buttons: list[list[tuple[str, str]]], ok: bool = False) -> str:
    f = "".join(f'<div class="field"><b>{e(n)}</b>{v}</div>' for n, v in fields)
    rows = "".join('<div class="row">' + "".join(f'<span class="btn {s}">{e(l)}</span>' for l, s in row) + "</div>" for row in buttons)
    return (f'<div class="embed{" ok" if ok else ""}"><div class="etitle">{e(title)}</div><div class="edesc">{e(rationale)}</div>'
            f'{f}<div class="foot">{e(status)}</div></div>{rows}')


def d_page(channel: str, topic: str, body: str) -> str:
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{DISCORD_CSS}</style></head><body>'
            f'<div class="chan"><span class="hash">#</span>{e(channel)}<span class="topic">{e(topic)}</span></div>'
            f'<div class="feed"><div class="divider">11 December 2026</div>{body}</div></body></html>')


# ---------------------------------------------------------------- Slack

SLACK_CSS = f"""
@font-face {{ font-family: L; src: url('{FONTS}/Lato-400.ttf'); font-weight: 400; }}
@font-face {{ font-family: L; src: url('{FONTS}/Lato-400i.ttf'); font-weight: 400; font-style: italic; }}
@font-face {{ font-family: L; src: url('{FONTS}/Lato-700.ttf'); font-weight: 700; }}
@font-face {{ font-family: L; src: url('{FONTS}/Lato-900.ttf'); font-weight: 900; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
body {{ background: #1a1d21; color: #d1d2d3; font-family: L, sans-serif; font-size: 15px; line-height: 1.4667; width: 920px; -webkit-font-smoothing: antialiased; }}
.chan {{ height: 50px; display: flex; align-items: center; padding: 0 20px; border-bottom: 1px solid #35373b; font-weight: 900; font-size: 18px; color: #f8f8f8; gap: 6px; }}
.chan .hash {{ color: #ababad; font-weight: 400; }}
.feed {{ padding: 6px 0 22px; }}
.day {{ position: relative; text-align: center; margin: 16px 0 4px; }}
.day::before {{ content: ''; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px solid #35373b; }}
.day span {{ position: relative; background: #1a1d21; border: 1px solid #35373b; border-radius: 24px; padding: 4px 16px; font-size: 13px; font-weight: 700; color: #f8f8f8; }}
.msg {{ display: grid; grid-template-columns: 36px 1fr; column-gap: 8px; padding: 8px 20px; }}
.msg.cont {{ padding-top: 2px; }}
.msg.cont .av {{ visibility: hidden; height: 0; }}
.av {{ width: 36px; height: 36px; border-radius: 6px; display: grid; place-items: center; color: #fff; font-weight: 900; font-size: 14px; }}
.av img {{ width: 36px; height: 36px; border-radius: 6px; display: block; }}
.head {{ display: flex; align-items: baseline; gap: 6px; }}
.name {{ font-weight: 900; color: #f8f8f8; }}
.tag {{ background: rgba(232,232,232,.13); color: #ababad; font-size: 10px; font-weight: 700; border-radius: 2px; padding: 1px 3px; position: relative; top: -1px; }}
.ts {{ color: #ababad; font-size: 12px; }}
.mention {{ background: rgba(29,155,209,.1); color: #1d9bd1; border-radius: 3px; padding: 0 2px; }}
.sec {{ margin-top: 2px; }}
.sec + .sec {{ margin-top: 10px; }}
.ctx {{ font-size: 13px; color: #ababad; margin-top: 10px; }}
.row {{ display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }}
.btn {{ font-size: 15px; font-weight: 700; height: 36px; padding: 0 14px; border-radius: 4px; display: inline-flex; align-items: center; color: #d1d2d3; border: 1px solid #5f6064; background: transparent; }}
.btn.primary {{ background: #007A5A; border-color: #007A5A; color: #fff; }}
.react {{ display: inline-flex; align-items: center; gap: 4px; margin-top: 6px; border: 1px solid #1d9bd1; background: rgba(29,155,209,.15); border-radius: 12px; padding: 1px 8px; font-size: 12px; color: #e8f5fa; }}
"""


def s_avatar(who: str) -> str:
    if who == "Cadence":
        return f'<div class="av"><img src="{ICON.as_uri()}"></div>'
    return f'<div class="av" style="background:{MEMBERS[who]}">{initials(who)}</div>'


def s_msg(who: str, ts: str, body: str, *, cont: bool = False) -> str:
    tag = '<span class="tag">APP</span>' if who == "Cadence" else ""
    head = "" if cont else f'<div class="head"><span class="name">{e(who)}</span>{tag}<span class="ts">{ts}</span></div>'
    return f'<div class="msg{" cont" if cont else ""}">{s_avatar(who)}<div>{head}{body}</div></div>'


def s_card(title: str, rationale: str, fields: list[tuple[str, str]], status: str, buttons: list[list[tuple[str, bool]]]) -> str:
    out = f'<div class="sec"><b>{e(title)}</b><br><i>{e(rationale)}</i></div>'
    out += "".join(f'<div class="sec"><b>{e(n)}</b><br>{v}</div>' for n, v in fields)
    out += f'<div class="ctx">{e(status)}</div>'
    out += "".join('<div class="row">' + "".join(f'<span class="btn{" primary" if p else ""}">{e(l)}</span>' for l, p in row) + "</div>" for row in buttons)
    return out


def s_page(channel: str, body: str) -> str:
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{SLACK_CSS}</style></head><body>'
            f'<div class="chan"><span class="hash">#</span>{e(channel)}</div>'
            f'<div class="feed"><div class="day"><span>Friday, December 11th</span></div>{body}</div></body></html>')


# ---------------------------------------------------------------- content

ABOUT_D = [("Why?", "secondary"), ("Helpful", "secondary"), ("Not now", "secondary")]
ABOUT_S = [("Why?", False), ("Helpful", False), ("Not now", False)]

CS5_TITLE = "Cadence · Owner and date · Ownership"
CS5_WHY = ("Stepping in because you agreed the theory slide needs two or three sources with page numbers, "
           "but nobody has taken it and the slides draft is due on 15 Dec.")
CS5_TASK = "Collect 2–3 sources with page numbers for the theory slide"


def discord_cs5() -> str:
    m = d_msg
    body = "".join([
        m("Francesco Orlando", "21:02", d_text("ok so the theory slide needs 2–3 solid sources, last year the examiners asked where every claim came from")),
        m("Matias Chialva", "21:03", d_text("yes, Kirschner and Janssen are the obvious ones")),
        m("Matias Chialva", "21:03", d_text("but we need the page numbers if we quote them"), cont=True),
        m("Gabriele Nicolò", "21:04", d_text("agreed, someone should pull them together with pages")),
        m("Matteo Cesandri", "21:05", d_text("sure. btw what font are we using? the template one is tiny on the projector")),
        m("Matias Chialva", "21:05", d_text("Source Sans, 24 minimum for body text")),
        m("Gabriele Nicolò", "21:06", d_text("👍 and dark titles please, the room is bright")),
        m("Cadence", "21:06", d_card(
            CS5_TITLE, CS5_WHY,
            [("Task", e(CS5_TASK)), ("By", "14 Dec"), ("Suggested owner", '<span class="mention">@Matteo Cesandri</span>')],
            "Waiting for a member to confirm · expires 13 Dec 20:06 UTC",
            [[("Confirm", "success"), ("I'll take it", "success"), ("Reject", "secondary")], ABOUT_D])),
    ])
    return d_page("research-presentation", "Oral presentation · 18 Dec", body)


def slack_cs5_confirmed() -> str:
    body = "".join([
        s_msg("Cadence", "9:06 PM", s_card(
            CS5_TITLE, CS5_WHY,
            [("Task", e(CS5_TASK)), ("By", "14 Dec"), ("Suggested owner", "Matteo Cesandri")],
            "✓ Confirmed by Matteo Cesandri", [])),
        s_msg("Gabriele Nicolò", "9:09 PM",
              '<div>great, saw it here too. <span class="mention">@Matteo Cesandri</span> send me the list when you have it and I\'ll put the references on the handout</div>'
              '<span class="react">🙌 2</span>'),
        s_msg("Matteo Cesandri", "9:11 PM", "<div>will do, Sunday evening at the latest</div>"),
    ])
    return s_page("research-presentation", body)


def discord_ask() -> str:
    m = d_msg
    reply = ("Two things are still open before the rehearsal on 16 Dec:<br>"
             "• <b>Collect 2–3 sources with page numbers for the theory slide</b>, Matteo, by 14 Dec<br>"
             "• <b>Slides draft</b>, Matias, by 15 Dec<br>"
             "The rehearsal uses the slides, so the draft is the one to keep an eye on. Everything else in the plan is on track.")
    body = "".join([
        m("Francesco Orlando", "22:14", d_text('<span class="mention">@Cadence</span> what\'s still open before Wednesday\'s rehearsal?')),
        m("Cadence", "22:14", d_text(reply)),
        m("Matias Chialva", "22:16", d_text("draft will be up Monday at noon, I'll post the link here")),
        m("Francesco Orlando", "22:16", d_text("perfect, thanks")),
    ])
    return d_page("research-presentation", "Oral presentation · 18 Dec", body)


def slack_cs7() -> str:
    body = "".join([
        s_msg("Francesco Orlando", "10:31 PM", "<div>booked room B4 for the full rehearsal, Wednesday 16 at 17:00 🎉</div>"),
        s_msg("Gabriele Nicolò", "10:32 PM", "<div>nice, I'll bring the clicker</div>"),
        s_msg("Matteo Cesandri", "10:32 PM", "<div>perfect, I'll print a few handouts for the run</div>"),
        s_msg("Cadence", "10:33 PM", s_card(
            "Cadence · Possible dependency (not confirmed yet) · Dependency",
            "Stepping in because the full rehearsal on 16 Dec uses the slides, and the slides draft is only due the day before.",
            [("Task", "Full rehearsal"),
             ("May wait on", "Slides draft"),
             ("Question", "Can the rehearsal work on a draft deck, or does it need the final slides?"),
             ("Who could help", '<span class="mention">@Matias Chialva</span>'),
             ("Possible ways forward (ideas, nothing changes by itself)",
              "• Rehearse on the draft deck and swap in the final slides later<br>• Matias shares the draft by Monday noon")],
            "Waiting for a member to confirm · expires 13 Dec 21:33 UTC",
            [[("Confirm", True), ("Reject", False)], ABOUT_S])),
    ])
    return s_page("research-presentation", body)


PAGES = {
    "discord-cs5": discord_cs5,
    "slack-cs5-confirmed": slack_cs5_confirmed,
    "discord-ask": discord_ask,
    "slack-cs7": slack_cs7,
}


def shoot(name: str, page: str) -> None:
    src = OUT / f"_{name}.html"
    src.write_text(page, encoding="utf-8")
    png = OUT / f"{name}.png"
    subprocess.run([CHROME, "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
                    "--allow-file-access-from-files", "--force-device-scale-factor=2",
                    "--window-size=920,1400", "--default-background-color=00000000",
                    f"--screenshot={png}", src.as_uri()], check=True, capture_output=True)
    crop(png)
    src.unlink()


def crop(png: pathlib.Path) -> None:
    """Cut the empty background below the last message (Chrome shoots the whole window)."""
    from PIL import Image
    import numpy as np
    im = Image.open(png).convert("RGB")
    a = np.asarray(im).astype(int)
    bg = a[-1, -1]
    rows = np.nonzero((np.abs(a - bg).sum(axis=2) > 12).any(axis=1))[0]
    bottom = min(a.shape[0], int(rows.max()) + 40)
    im.crop((0, 0, a.shape[1], bottom)).save(png, optimize=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for n in (sys.argv[1:] or PAGES):
        shoot(n, PAGES[n]())
        print("wrote", n)
