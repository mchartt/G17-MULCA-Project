"""Scenario G (chapter 4): a four-person group prepares an Economic History
presentation over two weeks of December. Example Discord conversations with
real Cadence card wording, written the way the group actually types
(lowercase, emoji, replies, reactions, files).
Output: assets/screenshots/channel-examples/storia-*.png"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import make_chats as mc
from make_chats import d_text as t, d_card, d_avatar, e, DISCORD_CSS

mc.MEMBERS.clear(); mc.MEMBERS.update({
    "Simone Rinaldi": "#8250C4", "Davide Greco": "#2F7FC1",
    "Lorenzo Marchi": "#2E9E6B", "Tommaso Villa": "#C9822B"})
mc.HANDLES.clear(); mc.HANDLES.update({
    "Simone Rinaldi": "simo_rina", "Davide Greco": "grekoo",
    "Lorenzo Marchi": "lollo.04", "Tommaso Villa": "tommyv99"})
# profile pictures of the four friends: emoji avatars on a coloured disc
AV_DIR = pathlib.Path(__file__).resolve().parents[2] / "assets/avatars"
AVATAR = {"Simone Rinaldi": "lion.svg", "Davide Greco": "tank.png",
          "Lorenzo Marchi": "ball.svg", "Tommaso Villa": None}  # Tommaso has no profile picture


def av_img(who, size):
    if AVATAR[who] is None:  # no picture: Discord's default grey avatar with initials
        return (f'<span style="width:{size}px;height:{size}px;border-radius:50%;background:#5c5f66;color:#fff;'
                f'display:grid;place-items:center;font-weight:600;font-size:{int(size*0.38)}px">{mc.initials(who)}</span>')
    return f'<img src="{(AV_DIR / AVATAR[who]).as_uri()}" style="width:{size}px;height:{size}px;border-radius:50%;display:block">'


def d_avatar(who):  # overrides make_chats.d_avatar for this scenario
    if who == "Cadence":
        return f'<div class="av"><img src="{mc.ICON.as_uri()}"></div>'
    return f'<div class="av" style="background:none">{av_img(who, 40)}</div>'


NAMECOL = {"Simone Rinaldi": "#b197fc", "Davide Greco": "#6cb6ff",
           "Lorenzo Marchi": "#57d39b", "Tommaso Villa": "#f0b35c", "Cadence": "#f2f3f5"}

CH, TOPIC = "progetto-crisi29", "Dal crollo all’IRI · presentazione mer 2 dic, ore 10"

EXTRA_CSS = """
.chan { border-bottom:1px solid #26272b; box-shadow:0 1px 0 rgba(0,0,0,.2); }
.chan .icons { margin-left:auto; display:flex; align-items:center; gap:16px; padding-right:4px; }
.chan .icons svg, .compose .tools svg { display:block; flex:none; }
.field b { display:block; }
.field .v b { display:inline; margin:0; font-weight:600; }
.embed { background:#111214; border-color:#26272b; }
.msg:hover { background:transparent; }
.msg.cont { margin-top:2px; }
.rp { display:flex; align-items:center; gap:4px; margin:16px 0 2px 72px; font-size:14px; color:#b5bac1; position:relative; white-space:nowrap; overflow:hidden; }
.rp::before { content:''; position:absolute; left:-36px; top:9px; width:30px; height:12px; border-left:2px solid #4e5058; border-top:2px solid #4e5058; border-top-left-radius:6px; }
.rp .mini { width:16px; height:16px; border-radius:50%; display:inline-grid; place-items:center; font-size:8px; color:#fff; font-weight:600; overflow:hidden; }
.rp .mini img { width:16px; height:16px; }
.rp .rn { font-weight:500; margin-right:2px; }
.rp .rt { color:#b5bac1; overflow:hidden; text-overflow:ellipsis; max-width:560px; }
.msg.after-reply { margin-top:0; }
.reacts { display:flex; gap:4px; margin-top:4px; flex-wrap:wrap; }
.re { display:inline-flex; align-items:center; gap:6px; background:#1a1b1e; border:1px solid transparent; border-radius:8px; padding:2px 6px; font-size:14px; color:#b5bac1; font-weight:600; }
.re.me { background:rgba(88,101,242,.15); border-color:#5865f2; color:#dee0fc; }
.file { display:flex; align-items:center; gap:10px; margin-top:6px; width:420px; background:#111214; border:1px solid #26272b; border-radius:8px; padding:12px 14px; }
.file .ic { width:28px; height:34px; border-radius:3px; position:relative; }
.file .ic::after { content:''; position:absolute; right:0; top:0; border-style:solid; border-width:0 9px 9px 0; border-color:transparent #2b2d31 rgba(255,255,255,.35) transparent; }
.file .fn { color:#00a8fc; font-size:15px; font-weight:500; }
.file .fs { color:#949ba4; font-size:12px; }
.edited { color:#949ba4; font-size:10px; margin-left:3px; }
.typing { margin:10px 16px 0; font-size:13px; color:#dbdee1; display:flex; align-items:center; gap:6px; }
.typing b { font-weight:700; }
.dots { display:inline-flex; gap:3px; }
.dots i { width:6px; height:6px; border-radius:50%; background:#dbdee1; display:block; opacity:.8; }
.dots i:nth-child(2){opacity:.55} .dots i:nth-child(3){opacity:.3}
.compose { margin:8px 16px 4px; background:#1a1b1e; border:1px solid #2b2d31; border-radius:8px; height:44px; display:flex; align-items:center; padding:0 16px; color:#6d6f78; font-size:15px; gap:14px; }
.compose .tools { margin-left:auto; display:flex; align-items:center; gap:16px; }
.compose .plus { width:24px; height:24px; border-radius:50%; background:#b5bac1; color:#383a40; display:grid; place-items:center; font-weight:700; font-size:18px; }
"""


# Discord toolbar icons, drawn as 24x24 SVGs in Discord's icon grey
def _svg(body, col="#b5bac1", size=24):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="{col}" '
            f'xmlns="http://www.w3.org/2000/svg">{body}</svg>')

IC_THREADS = _svg('<path d="M9.6 3.2a1 1 0 0 1 .8 1.2L9.8 7.5h4.4l.7-3.7a1 1 0 0 1 2 .4l-.7 3.3H19a1 1 0 1 1 0 2h-3.2l-.5 2.6a6.6 6.6 0 0 0-2.1.5l.6-3.1H9.4l-.9 4.5H11a6.7 6.7 0 0 0-.9 2H8.1l-.7 3.7a1 1 0 0 1-2-.4l.7-3.3H4a1 1 0 1 1 0-2h2.5l.9-4.5H5a1 1 0 0 1 0-2h2.8l.6-3.7a1 1 0 0 1 1.2-.8Z"/>'
                  '<path d="M17 13a5 5 0 0 0-4.6 7l-.9 2.3a.5.5 0 0 0 .6.6l2.4-.8A5 5 0 1 0 17 13Z"/>')
IC_BELL = _svg('<path d="M12 2a6.5 6.5 0 0 0-6.5 6.5v3.7c0 .6-.2 1.2-.6 1.7L3.6 15.6A1.5 1.5 0 0 0 4.8 18h14.4a1.5 1.5 0 0 0 1.2-2.4l-1.3-1.7c-.4-.5-.6-1.1-.6-1.7V8.5A6.5 6.5 0 0 0 12 2Z"/>'
               '<path d="M9 19.5h6a3 3 0 0 1-6 0Z"/>')
IC_PIN = _svg('<path d="M14.7 2.3a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4l-.8.8a1.8 1.8 0 0 1-1.9.4l-3 3 .3 3.3a1.5 1.5 0 0 1-.4 1.2l-1 1a1 1 0 0 1-1.4 0l-3.3-3.3-5.5 5.6a1 1 0 0 1-1.5-1.5l5.6-5.5L5.5 11a1 1 0 0 1 0-1.4l1-1a1.5 1.5 0 0 1 1.2-.4l3.3.3 3-3a1.8 1.8 0 0 1 .4-1.9l.3-.3Z"/>')
IC_MEMBERS = _svg('<circle cx="9" cy="7" r="4"/><path d="M1.5 19.5c0-3.6 3.4-6.5 7.5-6.5s7.5 2.9 7.5 6.5c0 .8-.7 1.5-1.5 1.5H3c-.8 0-1.5-.7-1.5-1.5Z"/>'
                  '<circle cx="17" cy="8" r="3.2"/><path d="M17.5 13c3 .2 5 2.4 5 5.2 0 .7-.6 1.3-1.3 1.3H18c.2-.6.3-1.2.3-1.8 0-1.8-.6-3.4-1.7-4.7h.9Z"/>',
                  col="#f2f3f5")
IC_GIFT = _svg('<path d="M4 11h7v10H6a2 2 0 0 1-2-2v-8ZM13 11h7v8a2 2 0 0 1-2 2h-5V11Z"/>'
               '<path d="M3 8a1 1 0 0 1 1-1h7v3H4a1 1 0 0 1-1-1V8ZM13 7h7a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-7V7Z"/>'
               '<path d="M12 6.5C10.6 3.8 8.8 2.6 7.5 3.1 6 3.7 6.3 6 8.5 6.6c1 .3 2.2.4 3.5.4Zm0 0c1.4-2.7 3.2-3.9 4.5-3.4 1.5.6 1.2 2.9-1 3.5-1 .3-2.2.4-3.5.4Z" fill="none" stroke="#b5bac1" stroke-width="1.8"/>')
IC_GIF = ('<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">'
          '<rect x="2" y="3" width="20" height="18" rx="4" fill="#b5bac1"/>'
          '<text x="12" y="16.2" text-anchor="middle" font-family="N, sans-serif" font-weight="800" font-size="8.6" fill="#1a1b1e" letter-spacing=".2">GIF</text></svg>')
IC_STICKER = _svg('<path d="M6 2h12a4 4 0 0 1 4 4v7.5c0 .5-.2 1-.6 1.4l-6.5 6.5c-.4.4-.9.6-1.4.6H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Z"/>'
                  '<path d="M14 21.5V17a3 3 0 0 1 3-3h4.5" fill="#1a1b1e"/>'
                  '<circle cx="8.5" cy="9" r="1.5" fill="#1a1b1e"/><circle cx="15.5" cy="9" r="1.5" fill="#1a1b1e"/>'
                  '<path d="M7.5 13c.9 1.6 2.6 2.6 4.5 2.6" fill="none" stroke="#1a1b1e" stroke-width="1.8" stroke-linecap="round"/>')
IC_EMOJI = _svg('<circle cx="12" cy="12" r="10"/><circle cx="8.5" cy="10" r="1.6" fill="#1a1b1e"/><circle cx="15.5" cy="10" r="1.6" fill="#1a1b1e"/>'
                '<path d="M7.5 14c1 1.9 2.7 3 4.5 3s3.5-1.1 4.5-3" fill="none" stroke="#1a1b1e" stroke-width="1.9" stroke-linecap="round"/>')
IC_APPS = _svg('<rect x="2.5" y="2.5" width="8.5" height="8.5" rx="2.5"/>'
               '<path d="M16.6 2.8a1 1 0 0 1 1.7 0l3.9 6.6a1 1 0 0 1-.9 1.6h-7.8a1 1 0 0 1-.9-1.6l4-6.6Z"/>'
               '<circle cx="6.75" cy="17.25" r="4.3"/>'
               '<path d="M17.3 12.6c.3 0 .5.2.6.5l.6 1.9c.2.6.6 1 1.2 1.2l1.9.6c.5.2.5.9 0 1.1l-1.9.6c-.6.2-1 .6-1.2 1.2l-.6 1.9c-.2.5-.9.5-1.1 0l-.6-1.9c-.2-.6-.6-1-1.2-1.2l-1.9-.6c-.5-.2-.5-.9 0-1.1l1.9-.6c.6-.2 1-.6 1.2-1.2l.6-1.9c.1-.3.3-.5.5-.5Z"/>')


def name(who):
    return f'<span class="name" style="color:{NAMECOL[who]}">{e(mc.HANDLES.get(who, who))}</span>'


def msg(who, ts, body, *, cont=False, reply=None, reacts=None):
    """A Discord message. reply=(who, snippet) draws the reply line above it."""
    rp = ""
    if reply:
        rw, snip = reply
        mini = (f'<span class="mini"><img src="{mc.ICON.as_uri()}"></span>' if rw == "Cadence"
                else f'<span class="mini">{av_img(rw, 16)}</span>')
        rp = f'<div class="rp">{mini}<span class="rn" style="color:{NAMECOL[rw]}">@{e(mc.HANDLES.get(rw, rw))}</span><span class="rt">{snip}</span></div>'
    tag = '<span class="tag">APP</span>' if who == "Cadence" else ""
    head = "" if cont else f'<div class="head">{name(who)}{tag}<span class="ts">{ts}</span></div>'
    rx = ""
    if reacts:
        rx = '<div class="reacts">' + "".join(
            f'<span class="re{" me" if me else ""}">{em} {n}</span>' for em, n, me in reacts) + "</div>"
    cls = "msg" + (" cont" if cont else "") + (" after-reply" if reply else "")
    return f'{rp}<div class="{cls}">{d_avatar(who)}<div>{head}{body}{rx}</div></div>'


def file(fn, size, colour):
    return (f'<div class="file"><span class="ic" style="background:{colour}"></span>'
            f'<div><div class="fn">{e(fn)}</div><div class="fs">{size}</div></div></div>')


ABOUT = [("Why?", "secondary"), ("Helpful", "secondary"), ("Not now", "secondary")]


def card(title, why, fields, status, buttons=None):
    """Confirmed card (green border, no buttons) unless buttons are given."""
    html = d_card(title, why, [(n, "§") for n, _ in fields], status,
                  (buttons + [ABOUT]) if buttons else [], ok=not buttons)
    for _, v in fields:  # values may hold inline markup, so wrap them after escaping the names
        html = html.replace("§", f'<span class="v">{v}</span>', 1)
    return html


def page(day, body, tail=""):
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{DISCORD_CSS}{EXTRA_CSS}</style></head><body>'
            f'<div class="chan"><span class="hash">#</span>{e(CH)}<span class="topic">{e(TOPIC)}</span>'
            f'<span class="icons">{IC_THREADS}{IC_BELL}{IC_PIN}{IC_MEMBERS}</span></div>'
            f'<div class="feed"><div class="divider">{e(day)}</div>{body}</div>{tail}</body></html>')


def compose(typing=None):
    tp = f'<div class="typing"><span class="dots"><i></i><i></i><i></i></span><span><b>{e(typing)}</b> sta scrivendo…</span></div>' if typing else ""
    return f'{tp}<div class="compose"><span class="plus">+</span>Scrivi in #{CH}<span class="tools">{IC_GIFT}{IC_GIF}{IC_STICKER}{IC_EMOJI}{IC_APPS}</span></div>'




M = lambda u: f'<span class="mention">@{u}</span>'


def d1():  # Mon 16 Nov: the brief becomes a charter
    brief = ("Presentazione di gruppo (20 min + domande) sulla crisi del 1929 in Italia: dal crollo di Wall Street "
             "al salvataggio delle banche e alla nascita dell'IRI. Slide + handout di una pagina con la cronologia. "
             "Esposizione mercoledì 2 dicembre ore 10.")
    return page("16 novembre 2026", "".join([
        msg("Simone Rinaldi", "16/11/2026 21:02", t("ho aggiunto cadence al server, così le cose da fare stanno qui e non si perdono su whatsapp")),
        msg("Davide Greco", "16/11/2026 21:04", t("ok"), reacts=[("👍", 2, False)]),
        msg("Simone Rinaldi", "16/11/2026 21:09", t(f"{M('Cadence')} ecco la consegna: <i>{brief}</i>")),
        msg("Cadence", "16/11/2026 21:09", card("Cadence · Project charter",
            "Asked by simo_rina: avete incollato la consegna, ecco una prima bozza da confermare.",
            [("Goal", "Presentare in 20 minuti la crisi del 1929 in Italia, dal crollo di Wall Street al salvataggio delle banche e all'IRI, e rispondere alle domande."),
             ("Deliverables", "• Slide della presentazione<br>• Handout di una pagina con la cronologia"),
             ("Milestones", "• Bozza delle slide <span style='color:#949ba4'>27 Nov</span><br>• Prova generale <span style='color:#949ba4'>30 Nov</span><br>• Presentazione <span style='color:#949ba4'>2 Dec</span>")],
            "✓ Confirmed by lollo.04")),
        msg("Lorenzo Marchi", "16/11/2026 21:12", t("ha senso, l'ho confermato")),
        msg("Tommaso Villa", "16/11/2026 21:17", t("la prova generale allora lunedì 30 alle 18? x voi va?")),
        msg("Lorenzo Marchi", "16/11/2026 21:21", t("sì io ci sono")),
        msg("Tommaso Villa", "16/11/2026 21:26", t("ma quindi come funziona? legge tutto quello che scriviamo?")),
        msg("Simone Rinaldi", "16/11/2026 21:29", t("legge il canale, ma non cambia niente finché qualcuno non clicca"),
            reply=("Tommaso Villa", "ma quindi come funziona? legge tutto quello che scriviamo?")),
        msg("Davide Greco", "16/11/2026 21:31", t("e se cambiamo le date?")),
        msg("Simone Rinaldi", "16/11/2026 21:34", t("boh credo dalla webapp, ci guardo")),
    ]), compose())


def d2():  # Wed 18 Nov: CS5, the chart nobody took
    why = ("Intervengo perché avete deciso che serve un grafico dei fallimenti bancari 1929–1934, "
           "ma nessuno l'ha preso e la bozza delle slide è per il 27.")
    return page("18 novembre 2026", "".join([
        msg("Lorenzo Marchi", "18/11/2026 18:35", t("appena uscito da micro, ha sforato di mezz'ora")),
        msg("Tommaso Villa", "18/11/2026 18:37", t("classico")),
        msg("Simone Rinaldi", "18/11/2026 18:44", t("allora la struttura come dicevamo ieri")),
        msg("Simone Rinaldi", "", t("1. crollo in america<br>2. come arriva in italia<br>3. iri e salvataggio delle banche<br>4. cosa cambia dopo"),
            cont=True, reacts=[("👍", 3, False)]),
        msg("Lorenzo Marchi", "18/11/2026 18:49", t("ci sta, la 3 è la più pesante")),
        msg("Davide Greco", "18/11/2026 18:52", t("per la 2 ci vuole un grafico dei fallimenti bancari 29-34, il prof è fissato coi numeri"),
            reacts=[("😂", 2, False)]),
        msg("Tommaso Villa", "18/11/2026 18:55", t("nella dispensa c'è una tabella, si può partire da lì")),
        msg("Davide Greco", "18/11/2026 18:57", t("sì l'ho vista, è verso pagina 40")),
        msg("Lorenzo Marchi", "18/11/2026 19:01", t("20 min in tutto quindi 5 a testa?")),
        msg("Simone Rinaldi", "18/11/2026 19:03", t("facciamo 4 a testa e teniamo un paio di minuti per le domande"), reply=("Lorenzo Marchi", "20 min in tutto quindi 5 a testa?")),
        msg("Cadence", "18/11/2026 19:04", card("Cadence · Owner and date · Ownership", why,
            [("Task", "Grafico dei fallimenti bancari in Italia 1929–1934 (dalla tabella della dispensa)"), ("By", "25 Nov"),
             ("Suggested owner", M("grekoo") + " (profilo: Excel e grafici)")],
            "✓ Confirmed by grekoo")),
        msg("Davide Greco", "18/11/2026 19:10", t("ok lo faccio io, per mercoledì ce la faccio"),
            reply=("Cadence", "Intervengo perché avete deciso che serve un grafico dei fallimenti bancari…")),
    ]), compose())


def d3():  # Fri 20 Nov: CS2, a small job three people are discussing
    why = "Intervengo perché basta una persona per prenotare l'aula, e intanto voi tornate alla parte 3."
    return page("20 novembre 2026", "".join([
        msg("Tommaso Villa", "20/11/2026 16:20", t("la prova del 30 dove la facciamo? in biblio le salette si prenotano")),
        msg("Lorenzo Marchi", "20/11/2026 16:24", t("sì dal portale, aprono le prenotazioni il venerdì")),
        msg("Tommaso Villa", "20/11/2026 16:28", t("ma nelle salette c'è il proiettore?")),
        msg("Simone Rinaldi", "20/11/2026 16:31", t("ok ma intanto la parte 3 chi la scrive? è la più lunga")),
        msg("Davide Greco", "20/11/2026 16:34", t("il proiettore c'è, nella 2 sicuro"), reply=("Tommaso Villa", "ma nelle salette c'è il proiettore?")),
        msg("Cadence", "20/11/2026 16:37", card("Cadence · One person can do this · Ownership", why,
            [("Task", "Prenotare una saletta della biblioteca per la prova di lunedì 30, 18:00"), ("By", "no date yet"),
             ("Then back to", "Chi scrive la parte 3 sull'IRI")],
            "Waiting for a member to confirm · expires 22 Nov 15:37 UTC",
            [[("I'll take it", "success"), ("Reject", "secondary")]])),
        msg("Davide Greco", "20/11/2026 16:39", t("e se nessuno clicca?")),
        msg("Tommaso Villa", "20/11/2026 16:40", t("c'è scritto, scade tra due giorni")),
        msg("Lorenzo Marchi", "20/11/2026 16:41", t("la prenoto io che sono già sul portale, la 2. e la 3 la faccio io con simone?")),
        msg("Simone Rinaldi", "20/11/2026 16:44", t("ok, domani ce la dividiamo")),
    ]), compose())


def d4():  # Tue 24 Nov: catch-up after an exam
    ans = ("Da venerdì sera:<br>"
           "• <b>Deciso</b>: la parte 3 sull'IRI la scrivono Lorenzo e Simone.<br>"
           "• <b>Nuovo</b>: Lorenzo ha prenotato la saletta 2 della biblioteca per lunedì 30 alle 18.<br>"
           "• <b>Tuo</b>: note per la parte 2, entro il 26. Le note parlano del grafico di Davide, che è per il 25.")
    q = "esame di statistica fatto. @Cadence cosa mi sono perso?"
    return page("24 novembre 2026", "".join([
        msg("Tommaso Villa", "24/11/2026 13:05", t(f"esame di statistica fatto. {M('Cadence')} cosa mi sono perso?")),
        msg("Cadence", "24/11/2026 13:05", t(ans), reply=("Tommaso Villa", q)),
        msg("Tommaso Villa", "24/11/2026 13:09", t("ok grazie, giovedì mattina mi metto sulle note")),
        msg("Tommaso Villa", "", t("ma il piano intero dove lo vedo?"), cont=True),
        msg("Lorenzo Marchi", "24/11/2026 13:14", t("nella webapp, il link è nei messaggi fissati")),
        msg("Davide Greco", "24/11/2026 13:26", t("com'è andato l'esame?")),
        msg("Tommaso Villa", "24/11/2026 13:31", t("non benissimo, vediamo")),
        msg("Lorenzo Marchi", "24/11/2026 13:33", t("dai sicuro meglio di come pensi")),
    ]), compose())


def d5():  # Thu 26 Nov morning: CS7, the notes may wait on the late chart
    why = ("Intervengo perché le note di Tommaso per la parte 2 sono per oggi e descrivono "
           "il grafico dei fallimenti bancari, che era per ieri e non è ancora nel canale.")
    return page("26 novembre 2026", "".join([
        msg("Tommaso Villa", "26/11/2026 09:12", t("oggi scrivo le note della 2")),
        msg("Lorenzo Marchi", "26/11/2026 09:20", t("noi abbiamo finito la 3, vi lascio le note qui")),
        msg("Lorenzo Marchi", "", file("IRI_salvataggio_note.pdf", "214.6 KB", "#e5484d"), cont=True, reacts=[("👍", 2, False)]),
        msg("Cadence", "26/11/2026 09:21", card("Cadence · Possible dependency (not confirmed yet) · Dependency", why,
            [("Task", "Note per la parte 2"), ("May wait on", "Grafico dei fallimenti bancari in Italia 1929–1934"),
             ("Question", "Alle note serve il grafico finale o Tommaso può scriverle partendo dalla tabella?"),
             ("Who could help", M("grekoo")),
             ("Possible ways forward (ideas, nothing changes by itself)",
              "• Scrivere le note dalla tabella e aggiungere il grafico dopo<br>• Davide pubblica oggi una prima versione del grafico")],
            "✓ Confirmed by tommyv99")),
        msg("Davide Greco", "26/11/2026 09:34", t("sorry, è quasi finito. prima di pranzo vi giro una prima versione"),
            reply=("Cadence", "Intervengo perché le note di Tommaso per la parte 2 sono per oggi…")),
        msg("Tommaso Villa", "26/11/2026 09:38", t("tranquillo, intanto parto dalla tabella")),
        msg("Davide Greco", "26/11/2026 12:21", t("eccolo, prima versione. i colori li sistemo")),
        msg("Davide Greco", "", file("fallimenti_bancari_1929-34_v1.xlsx", "38.2 KB", "#1f9d55"), cont=True,
            reacts=[("👍", 3, False)]),
        msg("Tommaso Villa", "26/11/2026 12:26", t("perfetto, c'è tutto quello che mi serve")),
        msg("Lorenzo Marchi", "26/11/2026 12:30", t("qualcuno in mensa?")),
    ]), compose())


def d6():  # Thu 26 Nov evening: CS3, the slide tool, then a direct question
    why = ("Intervengo perché è la terza volta che tornate sullo strumento per le slide "
           "e la bozza è per domani.")
    ans = ("Prima della prova di lunedì 30 alle 18 restano aperte due cose:<br>"
           "• <b>Handout con la cronologia 1929–1936</b>, Lorenzo, entro il 30<br>"
           "• <b>Revisione finale delle slide</b>, Simone, entro il 29<br>"
           "Il resto del piano è fatto.")
    return page("26 novembre 2026", "".join([
        msg("Simone Rinaldi", "26/11/2026 21:30", t("ok ultima volta: google slides o canva? domani metto insieme tutto")),
        msg("Davide Greco", "26/11/2026 21:34", t("per me è uguale")),
        msg("Lorenzo Marchi", "26/11/2026 21:36", t("canva è più carino ma abbiamo già tutto su google slides")),
        msg("Cadence", "26/11/2026 21:37", card("Cadence · Close the decision · Decision", why,
            [("Question", "Con quale strumento facciamo la presentazione finale?"),
             ("Options", "1. <b>Google Slides</b>: i contenuti sono già lì e si commenta insieme<br>"
                         "2. <b>Canva</b>: template più belli, ma bisogna spostare tutto")],
            "✓ Decided by simo_rina: Google Slides")),
        msg("Simone Rinaldi", "26/11/2026 21:42", t("vada per google slides, canva la prossima volta"),
            reply=("Cadence", "Intervengo perché è la terza volta che tornate sullo strumento per le slide…"),
            reacts=[("👍", 3, False)]),
        msg("Tommaso Villa", "26/11/2026 21:58", t(f"{M('Cadence')} cosa manca prima di lunedì?")),
        msg("Cadence", "26/11/2026 21:58", t(ans), reply=("Tommaso Villa", "@Cadence cosa manca prima di lunedì?")),
        msg("Lorenzo Marchi", "26/11/2026 22:03", t("l'handout lo chiudo nel weekend")),
        msg("Simone Rinaldi", "26/11/2026 22:05", t("e io domenica rivedo le slide")),
        msg("Davide Greco", "26/11/2026 22:15", t("off topic ma qualcuno ha gli appunti di macro di martedì?")),
        msg("Tommaso Villa", "26/11/2026 22:17", t("te li mando in privato")),
    ]), compose("simo_rina"))


def d7():  # Mon 30 Nov: check-in, printing has no owner
    why = ("Intervengo perché la stampa delle 20 copie dell'handout scade domani e non ha ancora un responsabile, "
           "con la presentazione mercoledì alle 10.")
    return page("30 novembre 2026", "".join([
        msg("Lorenzo Marchi", "30/11/2026 10:02", t("handout finito, ci date un'occhiata?")),
        msg("Lorenzo Marchi", "", file("handout_cronologia_1929-1936.pdf", "96.1 KB", "#e5484d"), cont=True),
        msg("Simone Rinaldi", "30/11/2026 10:09", t("letto, per me va benissimo"), reply=("Lorenzo Marchi", "handout finito, ci date un'occhiata?")),
        msg("Cadence", "30/11/2026 10:14", card("Cadence · Check-in", why,
            [("What is late or at risk", "• Due soon: “Stampare 20 copie dell'handout” (no owner) is due 1 Dec.<br>"
                                         "• Milestone “Presentazione” on 2 Dec with 1 open task(s)."),
             ("Options", "<b>1.</b> Assign printing to Davide Greco<br><b>2.</b> Assign printing to Tommaso Villa<br><b>3.</b> Assign printing to Simone Rinaldi")],
            "Waiting for a member to confirm · expires 1 Dec 09:14 UTC",
            [[("Assign printing to Davide Greco", "primary"), ("Assign printing to Tommaso Villa", "primary"),
              ("Assign printing to Simone Rinaldi", "primary"), ("Reject", "secondary")]])),
        msg("Davide Greco", "30/11/2026 10:26", t("ci penso io, domani passo in copisteria prima di lezione")),
        msg("Simone Rinaldi", "30/11/2026 10:29", t("grazie davi. stasera alle 18 in saletta 2, puntuali")),
        msg("Tommaso Villa", "30/11/2026 10:31", t("puntuale io? offeso")),
        msg("Lorenzo Marchi", "30/11/2026 10:33", t("l'ultima volta sei arrivato alle 18:40")),
    ]), compose())


def d8():  # Wed 2 Dec: after the talk, Cadence has nothing to add
    return page("2 dicembre 2026", "".join([
        msg("Simone Rinaldi", "02/12/2026 11:12", t("fattaaa")),
        msg("Tommaso Villa", "02/12/2026 11:15", t("il grafico di davide è piaciuto un sacco, il prof ci ha fatto due domande solo su quello")),
        msg("Davide Greco", "02/12/2026 11:16", t("ahah"), reacts=[("😂", 2, False)]),
        msg("Lorenzo Marchi", "02/12/2026 11:24", t("io ho sforato di un minuto ma vabbè")),
        msg("Lorenzo Marchi", "", t("spritz stasera?"), cont=True),
        msg("Simone Rinaldi", "02/12/2026 11:26", t("ci sto, ci sentiamo su whatsapp")),
    ]), compose("grekoo"))


PAGES = {"crisi29-1-charter": d1, "crisi29-2-owner": d2, "crisi29-3-smalljob": d3, "crisi29-4-catchup": d4,
         "crisi29-5-dependency": d5, "crisi29-6-decision": d6, "crisi29-7-checkin": d7, "crisi29-8-done": d8}
if __name__ == "__main__":
    mc.OUT.mkdir(parents=True, exist_ok=True)
    for n, f in PAGES.items():
        mc.shoot(n, f()); print("wrote", n)
