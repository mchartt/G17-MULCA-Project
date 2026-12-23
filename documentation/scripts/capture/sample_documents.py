"""
The documents the scenario's group keeps in the Library (invented content).

Usage: python sample_documents.py <folder>   then DOCS=<folder> node capture.mjs <outDir>
"""
import sys
from pathlib import Path

from docx import Document
from openpyxl import Workbook
from pptx import Presentation

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)


def word(name: str, title: str, lines: list[str]) -> None:
    doc = Document()
    doc.add_heading(title, 1)
    for line in lines:
        doc.add_paragraph(line)
    doc.save(out / name)


word("Assignment.docx", "Oral exam, Human-Computer Interaction", [
    "Groups of three. A 20-minute presentation with a live demo.",
    "Hand in a slide deck of 15 slides at most and a one-page handout with references.",
    "Slides draft to the tutor by 15 December. Presentations on 18 December.",
])
word("Meeting notes 9 December.docx", "Meeting notes, 9 December", [
    "Present: Sara, Luca, Giulia.",
    "The demo shows the study app, not a video.",
    "Luca keeps the slides to one idea each.",
    "Open point: who sets the fonts in the template.",
])
word("Handout draft.docx", "Collaborative cognitive load", [
    "Working together costs effort: agreeing, waiting, repeating.",
    "The cost pays off when the task is too large for one person.",
    "References: to be completed by Sara.",
])

book = Workbook()
sheet = book.active
for row in [("Item", "Statement", "Mean"), (1, "I knew what to do next", 3.9), (2, "I knew who was doing what", 3.4), (3, "Meetings were useful", 3.1)]:
    sheet.append(row)
book.save(out / "Survey results.xlsx")

deck = Presentation()
for title, text in [("Collaborative cognitive load", "Oral exam, 18 December"), ("Why groups lose time", "Coordination has a cost of its own"), ("Live demo", "The study app")]:
    slide = deck.slides.add_slide(deck.slide_layouts[0])
    slide.shapes.title.text = title
    slide.placeholders[1].text = text
deck.save(out / "Slides draft.pptx")

(out / "Sources.md").write_text(
    "# Sources for the theory slide\n\nKirschner, Sweller, Kirschner and Zambrano (2018), collaborative cognitive load theory.\n"
    "Hadwin, Järvelä and Miller (2018), socially shared regulation of learning.\n", encoding="utf-8")
