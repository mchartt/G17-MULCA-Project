"""
Cadence's formatted answers on the chats that cannot draw all of them.

The server writes one small Markdown: bold, lists, steps, short headings, code,
tables and formulas ($...$, $$...$$). The web draws everything. Discord has no
tables and no formulas, Slack has no headings either, so here:
  - a narrow table becomes aligned columns in a code block; a wide one, which a
    phone would break, becomes one line per row;
  - a formula is written with the characters people type: x², √(a + b), ≤, Σ;
  - Slack's headings become bold lines.
Nothing inside a code block is touched.
"""

from __future__ import annotations

import re
import unicodedata

TABLE_WIDTH = 46  # characters a phone shows on one line of a code block

_FENCE = re.compile(r"(```.*?(?:```|\Z))", re.DOTALL)
_RULE = re.compile(r"^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$")
_HEADING = re.compile(r"^#{1,4} +(.+?) *#*$", re.MULTILINE)
_DISPLAY = re.compile(r"\$\$(.+?)\$\$|\\\[(.+?)\\\]", re.DOTALL)
# "$5 and $10" is money: a formula opens before a character and closes after one, not before a digit.
_INLINE = re.compile(r"(?<![\\$\w])\$(?=[^\s$])([^$\n]*?[^\s$\\])\$(?![\d$])|\\\((.+?)\\\)")
# "$12/month, or 10$": an amount and a word are no formula either.
_MONEY = re.compile(r"^\d.*(?<![\\\w{])[^\W\d_]{3,}")

_SYMBOLS = {
    "alpha": "α", "beta": "β", "gamma": "γ", "delta": "δ", "epsilon": "ε", "varepsilon": "ε", "theta": "θ", "lambda": "λ",
    "mu": "μ", "pi": "π", "rho": "ρ", "sigma": "σ", "tau": "τ", "phi": "φ", "varphi": "φ", "chi": "χ", "omega": "ω", "eta": "η",
    "Gamma": "Γ", "Delta": "Δ", "Theta": "Θ", "Lambda": "Λ", "Pi": "Π", "Sigma": "Σ", "Phi": "Φ", "Omega": "Ω",
    "sum": "Σ", "prod": "∏", "int": "∫", "infty": "∞", "partial": "∂", "nabla": "∇",
    "times": "×", "cdot": "·", "div": "÷", "pm": "±", "le": "≤", "leq": "≤", "ge": "≥", "geq": "≥", "ne": "≠", "neq": "≠",
    "approx": "≈", "sim": "∼", "equiv": "≡", "propto": "∝", "to": "→", "rightarrow": "→", "Rightarrow": "⇒", "leftarrow": "←",
    "in": "∈", "notin": "∉", "subset": "⊂", "subseteq": "⊆", "cup": "∪", "cap": "∩", "emptyset": "∅",
    "forall": "∀", "exists": "∃", "neg": "¬", "land": "∧", "lor": "∨", "ldots": "…", "dots": "…", "cdots": "…",
    "quad": " ", "qquad": " ", "left": "", "right": "", "displaystyle": "", "limits": "",
}
_UP = dict(zip("0123456789+-=()ni", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ"))
_DOWN = dict(zip("0123456789+-=()aeoxijkn", "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓᵢⱼₖₙ"))
_ACCENTS = {"bar": "\u0304", "hat": "\u0302", "vec": "\u20d7", "dot": "\u0307", "tilde": "\u0303"}
_GROUP = r"\{((?:[^{}]|\{[^{}]*\})*)\}"


def plain_formula(latex: str) -> str:
    """A formula as people type it in a chat; what is not known loses its backslash only."""
    text = " ".join(latex.split())
    text = re.sub(r"\\(?:text|mathrm|mathbf|mathit|mathbb|operatorname)\s*" + _GROUP, r"\1", text)
    for _ in range(4):  # a fraction inside a fraction, and no further
        text = re.sub(r"\\sqrt\s*" + _GROUP, lambda m: f"√{_grouped(m[1])}", text)
        text = re.sub(r"\\[dt]?frac\s*" + _GROUP + r"\s*" + _GROUP, lambda m: f"{_grouped(m[1])}/{_grouped(m[2])}", text)
    text = re.sub(r"\\(bar|hat|vec|dot|tilde)\s*(?:\{(\w)\}|(\w))", lambda m: (m[2] or m[3]) + _ACCENTS[m[1]], text)
    text = re.sub(r"\\([%$&#_{}])", r"\1", text)
    text = re.sub(r"\\[,;:! ]", " ", text)
    text = re.sub(r"\\([A-Za-z]+)", lambda m: _SYMBOLS.get(m[1], m[1]), text)
    for sign, small in (("^", _UP), ("_", _DOWN)):
        text = re.sub(re.escape(sign) + r"(?:" + _GROUP + r"|(\w|\S))", lambda m, s=sign, t=small: _raised(m[1] or m[2] or "", s, t), text)
    return " ".join(text.replace("{", "").replace("}", "").split())


def _grouped(text: str) -> str:
    text = text.strip()
    return text if re.fullmatch(r"[\\√]?\w+", text) else f"({text})"


def _raised(text: str, sign: str, small: dict[str, str]) -> str:
    text = text.strip()
    if text and all(c in small for c in text):
        return "".join(small[c] for c in text)
    return f"{sign}{text}" if len(text) == 1 else f"{sign}({text})"


def _cells(line: str) -> list[str]:
    return [cell.strip().replace("\\|", "|") for cell in re.split(r"(?<!\\)\|", line.strip().removeprefix("|").removesuffix("|"))]


def _bare(text: str) -> str:
    return re.sub(r"\*\*(.+?)\*\*|`([^`]+)`", lambda m: m[1] or m[2], text)


def _width(text: str) -> int:
    return sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in text)


def _table(head: list[str], rows: list[list[str]]) -> str:
    rows = [(row + [""] * len(head))[: len(head)] for row in rows]
    plain = [[_bare(cell) for cell in row] for row in [head, *rows]]
    widths = [max(_width(row[n]) for row in plain) for n in range(len(head))]
    if sum(widths) + 2 * (len(widths) - 1) <= TABLE_WIDTH:
        lines = ["  ".join(c + " " * (w - _width(c)) for c, w in zip(row, widths)).rstrip() for row in plain]
        return "\n".join(["```", lines[0], "  ".join("─" * w for w in widths), *lines[1:], "```"])
    # One line per row: its name in bold, then the other columns with their titles.
    return "\n".join(
        f"- **{row[0]}**: " + "; ".join(f"{title.lower() if title.istitle() else title} {cell}" for title, cell in zip(plain[0][1:], row[1:]) if cell)
        for row in plain[1:]
    )


def _tables(text: str) -> str:
    lines, out, n = text.split("\n"), [], 0
    while n < len(lines):
        if "|" in lines[n] and n + 1 < len(lines) and "|" in lines[n + 1] and _RULE.match(lines[n + 1]):
            head, rows, n = _cells(lines[n]), [], n + 2
            while n < len(lines) and "|" in lines[n] and lines[n].strip():
                rows.append(_cells(lines[n]))
                n += 1
            out.append(_table(head, rows))
            continue
        out.append(lines[n])
        n += 1
    return "\n".join(out)


def for_chat(text: str) -> str:
    """The answer with its tables and formulas as a chat can show them (Discord as it is; see for_slack)."""
    if "$" not in text and "|" not in text and "\\" not in text:
        return text

    def formulas(piece: str) -> str:
        piece = _DISPLAY.sub(lambda m: plain_formula(m[1] or m[2]), piece)
        return _INLINE.sub(lambda m: m[0] if m[1] and _MONEY.search(m[1]) else plain_formula(m[1] or m[2]), piece)

    pieces = _FENCE.split(text)
    return "".join(piece if n % 2 else _tables(formulas(piece)) for n, piece in enumerate(pieces))


def for_slack(text: str) -> str:
    """for_chat, then headings as bold lines and "- " as the bullets Slack does not draw itself."""
    pieces = _FENCE.split(for_chat(text))
    return "".join(
        piece if n % 2 else re.sub(r"^(\s*)[-*] +", r"\1• ", _HEADING.sub(lambda m: f"**{_bare(m[1])}**", piece), flags=re.MULTILINE)
        for n, piece in enumerate(pieces)
    )
