"""Cadence's tables, formulas and headings, as Discord and Slack can show them."""

import pytest

from mulca_discord.dispatch import quiet_links
from mulca_discord.rich_text import for_chat, for_slack, plain_formula
from mulca_discord.slack.cards import to_mrkdwn

TABLE = "Chi fa cosa:\n| Attività | Chi | Entro |\n|---|---|---|\n| **RASD** | Ada | 12/01 |\n| Slide | Matías | 13/01 |\nVa bene?"


def test_a_small_table_is_aligned_columns():
    assert for_chat(TABLE) == (
        "Chi fa cosa:\n```\nAttività  Chi     Entro\n────────  ──────  ─────\nRASD      Ada     12/01\nSlide     Matías  13/01\n```\nVa bene?"
    )
    assert "```\nAttività" in to_mrkdwn(TABLE)


def test_a_wide_table_is_one_line_per_row_so_a_phone_can_read_it():
    wide = "| Strumento | Gratis | Limite |\n| --- | :---: | ---: |\n| Figma | sì | tre file di design per ogni squadra gratuita |\n| Miro | sì | |"
    assert for_chat(wide) == "- **Figma**: gratis sì; limite tre file di design per ogni squadra gratuita\n- **Miro**: gratis sì"


@pytest.mark.parametrize("latex,plain", [
    (r"x^2 + y_1 \le 10", "x² + y₁ ≤ 10"),
    (r"\frac{a+b}{2}", "(a+b)/2"),
    (r"SUS = 2.5 \times \sum_{i=1}^{10} s_i", "SUS = 2.5 × Σᵢ₌₁¹⁰ sᵢ"),
    (r"\bar{x} \pm 1.96\,\frac{s}{\sqrt{n}}", "x\u0304 ± 1.96 s/√n"),
    (r"\text{media} \approx 50\%", "media ≈ 50%"),
])
def test_a_formula_is_written_as_people_type_it(latex, plain):
    assert plain_formula(latex) == plain
    assert for_chat(f"Vale ${latex}$.") == f"Vale {plain}."


@pytest.mark.parametrize("text", [
    "Costs $5 and $10 a month.", "It is $12/month, or 10$ with the discount.", "Yes | no: you choose.",
    "```\n| a | b |\n|---|---|\n$x^2$\n```", "Il RASD scade **venerdì**.",
])
def test_money_code_and_plain_answers_stay_as_written(text):
    assert for_chat(text) == text


def test_slack_gets_bold_headings_and_real_bullets():
    assert for_slack("### Prossimi passi\n- uno\n- due\n1. tre") == "**Prossimi passi**\n• uno\n• due\n1. tre"
    assert to_mrkdwn("## R&D\n- **a**") == "*R&amp;D*\n• *a*"
    assert quiet_links("### Passi\n- uno") == "### Passi\n- uno"
