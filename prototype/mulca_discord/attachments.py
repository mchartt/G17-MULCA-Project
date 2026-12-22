"""
The text of files attached to a message, for MUCA-Server.

Found live (16-17 Oct): Discord turns a paste over 2,000 characters into a
message.txt attachment, which the bot dropped -- groups pasted their user
analysis and MULCA never got it. Plain text, Word (.docx), PDF, Excel (.xlsx)
and PowerPoint (.pptx, its slides' text) are read, tables included (a plan is
often a table, 21/12); anything else is named, so
MULCA can say it couldn't read it.

A photo or a screenshot, and a PDF made of scanned pages, has no text: Cadence
gets it as small JPEG pictures its model can look at. The lab's agent, which
reads text only, is still told that it could not be read (readable = False).
"""

from __future__ import annotations

import asyncio
import base64
import io
import logging
from dataclasses import dataclass

from .addressing import MAX_QUESTION_CHARS, call
from .files import FileStore

logger = logging.getLogger(__name__)

# Per message, all attachments together: a few pages of notes fit, while
# MULCA's 24k-token context keeps most of its room for the conversation.
MAX_CHARS = 20_000
# Not downloaded at all above this (Discord allows up to 10 MB on free
# servers; a text-heavy document is far smaller).
MAX_BYTES = 10 * 1024 * 1024

# A sheet is read up to here: far more than a message keeps, without walking a
# workbook of a million rows.
MAX_SHEET_CHARS = 200_000

PICTURE_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp")
MAX_PICTURES = 4  # pages of a scan shown to the model
PICTURE_SIDE = 2000  # pixels, the longer side: the words of a screenshot stay readable

TEXT_EXTENSIONS = (".txt", ".md", ".csv", ".json", ".log", ".tsv")


@dataclass(frozen=True)
class AttachmentText:
    name: str
    text: str
    # The whole document's length, before any cut.
    chars: int
    # False when it couldn't be read at all (an image, a scan, too big).
    readable: bool = True
    # JPEG data URLs of a photo, a screenshot or a scan (never kept).
    pictures: tuple[str, ...] = ()
    more_pictures: bool = False  # a scan with more pages than those
    file: str = ""  # the id of the original, held until it becomes a document (files.py)

    @property
    def truncated(self) -> bool:
        return self.more_pictures or (self.readable and len(self.text) < self.chars)


def _kind(name: str, content_type: str | None) -> str | None:
    lower = name.lower()
    if lower.endswith(".pdf"):
        return "pdf"
    if lower.endswith(".docx"):
        return "docx"
    # Found live (group 3, 25 Oct): a group shared its presentation.
    if lower.endswith(".pptx"):
        return "pptx"
    if lower.endswith(".xlsx"):
        return "xlsx"
    if lower.endswith(TEXT_EXTENSIONS) or (content_type or "").startswith("text/"):
        return "text"
    return None


def is_picture(name: str) -> bool:
    return name.lower().endswith(PICTURE_EXTENSIONS)


def _jpeg(image) -> str:
    """One picture as a small JPEG data URL: upright, and without what a phone writes in it (place, device)."""
    from PIL import Image, ImageOps

    image = ImageOps.exif_transpose(image).convert("RGBA")
    image.thumbnail((PICTURE_SIDE, PICTURE_SIDE))
    page = Image.new("RGB", image.size, "white")  # a transparent screenshot would turn black
    page.paste(image, mask=image.getchannel("A"))
    data = io.BytesIO()
    page.save(data, "JPEG", quality=85)
    return "data:image/jpeg;base64," + base64.b64encode(data.getvalue()).decode()


def extract_pictures(name: str, data: bytes) -> tuple[tuple[str, ...], bool]:
    """(the pictures of a photo or of a scanned PDF's first pages, whether it has more); none if there are none."""
    try:
        if is_picture(name):
            from PIL import Image

            with Image.open(io.BytesIO(data)) as image:
                return (_jpeg(image),), False
        if name.lower().endswith(".pdf"):
            import pypdf

            pages = pypdf.PdfReader(io.BytesIO(data)).pages
            pictures = []
            for page in pages[:MAX_PICTURES]:
                # A scan is one picture per page: the largest, not a logo beside it.
                found = [i.image for i in page.images if i.image is not None]
                if found:
                    pictures.append(_jpeg(max(found, key=lambda i: i.width * i.height)))
            return tuple(pictures), bool(pictures) and len(pages) > MAX_PICTURES
    except Exception:
        logger.warning("Could not look at %s", name, exc_info=True)
    return (), False


def to_keep(name: str, data: bytes, pictures: tuple[str, ...]) -> bytes:
    """What the Library keeps of a file: itself, or for a photo the clean JPEG made of it."""
    if is_picture(name) and pictures:
        return base64.b64decode(pictures[0].partition(",")[2])
    return data


def _row(cells) -> str:
    """One table row as text, "Survey | Ada | 2026-11-20"; "" when it is empty."""
    words = [" ".join(str(cell).split()) if cell is not None else "" for cell in cells]
    return " | ".join(words) if any(words) else ""


def _docx_text(data: bytes) -> str:
    """Paragraphs and tables, in the order of the page."""
    import docx  # python-docx
    from docx.table import Table

    lines = []
    for block in docx.Document(io.BytesIO(data)).iter_inner_content():
        if isinstance(block, Table):
            lines += [line for row in block.rows if (line := _row(cell.text for cell in row.cells))]
        else:
            lines.append(block.text)
    return "\n".join(lines)


def _xlsx_text(data: bytes) -> str:
    """Every sheet with its name, one line per row; a formula is its last saved result."""
    import openpyxl

    lines, size = [], 0
    book = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    try:
        for sheet in book.worksheets:
            titled = False
            for cells in sheet.iter_rows(values_only=True):
                # A date cell comes with a midnight nobody wrote.
                line = _row(str(c).removesuffix(" 00:00:00") if c is not None else None for c in cells)
                if not line:
                    continue
                if not titled:
                    lines.append(f"Sheet {sheet.title}:")
                    titled = True
                lines.append(line)
                size += len(line)
                if size > MAX_SHEET_CHARS:
                    return "\n".join(lines)
    finally:
        book.close()
    return "\n".join(lines)


def extract_text(name: str, data: bytes, content_type: str | None = None) -> str | None:
    """The text in a file's bytes, or None if it has none we can read."""

    kind = _kind(name, content_type)
    try:
        if kind == "text":
            return data.decode("utf-8", errors="replace")
        if kind == "docx":
            return _docx_text(data)
        if kind == "xlsx":
            return _xlsx_text(data)
        if kind == "pdf":
            import pypdf

            reader = pypdf.PdfReader(io.BytesIO(data))
            return "\n".join(page.extract_text() or "" for page in reader.pages)
        if kind == "pptx":
            import pptx  # python-pptx

            slides = []
            for number, slide in enumerate(pptx.Presentation(io.BytesIO(data)).slides, 1):
                texts = [
                    shape.text_frame.text
                    for shape in slide.shapes
                    if shape.has_text_frame and shape.text_frame.text.strip()
                ]
                for shape in slide.shapes:
                    if shape.has_table:
                        texts += [line for row in shape.table.rows if (line := _row(c.text for c in row.cells))]
                notes = (
                    slide.notes_slide.notes_text_frame.text.strip()
                    if slide.has_notes_slide and slide.notes_slide.notes_text_frame
                    else ""
                )
                if notes:
                    texts.append(f"Notes: {notes}")
                if texts:
                    slides.append(f"Slide {number}:\n" + "\n".join(texts))
            return "\n\n".join(slides)
    except Exception:
        logger.warning("Could not read the text of %s", name, exc_info=True)
    return None


async def read_attachments(
    attachments, *, pictures: bool = False, store: FileStore | None = None, owner: str = "chat"
) -> list[AttachmentText]:
    """
    Each attachment's text, in order, within MAX_CHARS for all of them
    together. discord.Attachment-like: name, size, content_type, read().
    pictures: also photos and screenshots, for a message that calls Cadence
    (a photo between members is not even downloaded).
    store: where the originals wait, for a project whose documents keep them;
    `owner` starts their ids.
    """

    async def held(name: str, data: bytes, shown: tuple[str, ...] = ()) -> str:
        return await store.hold(owner, to_keep(name, data, shown)) if store is not None else ""

    results: list[AttachmentText] = []
    room = MAX_CHARS
    for attachment in attachments:
        name = getattr(attachment, "filename", None) or getattr(attachment, "name", "file")
        content_type = getattr(attachment, "content_type", None)
        known = _kind(name, content_type) is not None or (pictures and is_picture(name))
        if not known or (attachment.size or 0) > MAX_BYTES:
            results.append(AttachmentText(name=name, text="", chars=0, readable=False))
            continue

        try:
            data = await attachment.read()
        except Exception:
            logger.warning("Could not download %s", name, exc_info=True)
            results.append(AttachmentText(name=name, text="", chars=0, readable=False))
            continue

        text = (extract_text(name, data, content_type) or "").strip()
        if not text:
            shown, more = await asyncio.to_thread(extract_pictures, name, data)
            file = await held(name, data, shown) if shown else ""
            results.append(AttachmentText(name, "", 0, readable=False, pictures=shown, more_pictures=more, file=file))
            continue

        kept = text[:room]
        room -= len(kept)
        results.append(AttachmentText(name=name, text=kept, chars=len(text), file=await held(name, data)))
    return results


def calls_cadence(text: str, *, tagged: bool = False) -> bool:
    """Whether a message with files is written to Cadence (its name or a mention, anywhere)."""
    return tagged or call(text) is not None


def files_for_cadence(text: str, files: list[AttachmentText], *, tagged: bool = False) -> dict | None:
    """
    A message with files, as the arguments of Cadence's "ask": the one rule of
    the web, Discord and Slack. Cadence reads every file it can: the members
    share them in the project's own channel. When they did not call Cadence,
    `unasked` lets it stay silent on a file that is not about the project.
    None = not for Cadence (a photo between members): an ordinary message.
    A photo is read only when they call Cadence: most are not about the work.
    """
    called = call(text)
    asked = calls_cadence(text, tagged=tagged)
    if not files or not (asked or any(f.readable or (f.pictures and not is_picture(f.name)) for f in files)):
        return None
    question = called[0] if called and called[1] else text.strip()
    return {
        "question": question[:MAX_QUESTION_CHARS],
        "said": with_file_names(text, files),
        "files": [
            {
                "name": f.name, "text": f.text, "chars": f.chars, "readable": f.readable,
                **({"pictures": list(f.pictures), "truncated": f.more_pictures} if f.pictures else {}),
                **({"file": f.file} if f.file else {}),
            }
            for f in files
        ],
        **({} if asked else {"unasked": True}),
    }


def with_file_names(text: str, files: list[AttachmentText]) -> str:
    """The message as the chat shows and remembers it: its words, then one line per file."""
    return "\n".join([text.strip(), *(f"\N{PAPERCLIP} {' '.join(f.name.split())}" for f in files)]).strip()
