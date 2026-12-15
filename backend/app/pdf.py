"""A small, dependency-free PDF writer that produces real multi-page A4 files.

Why hand-rolled: the "Generate PDF" button and every scheduled email need a
real file without adding ReportLab or a headless browser to the stack. This
builds valid PDF 1.4 with the base-14 Helvetica fonts, wraps long lines and
starts a new page when the text runs past the bottom margin.

Limitation worth knowing: the base-14 fonts are Latin-1 only, so non-Latin text
(Arabic, for example) is dropped. If the reports need Arabic, swap this module
for a writer that embeds a TTF font.
"""

from __future__ import annotations

from datetime import datetime

PAGE_WIDTH = 595
PAGE_HEIGHT = 842
MARGIN = 56
BOTTOM = MARGIN + 34
LEADING = 15.0
WRAP_CHARS = 96


def _escape(text: str) -> str:
    """PDF strings need \\ ( ) escaped and must be Latin-1 encodable."""
    safe = (
        str(text)
        .replace("\\", "\\\\")
        .replace("(", "\\(")
        .replace(")", "\\)")
        .replace("\r", "")
    )
    return safe.encode("latin-1", "replace").decode("latin-1")


def _wrap(line: str, width: int = WRAP_CHARS) -> list[str]:
    if len(line) <= width:
        return [line]
    out: list[str] = []
    current = ""
    for word in line.split(" "):
        candidate = f"{current} {word}".strip()
        if len(candidate) <= width:
            current = candidate
        else:
            if current:
                out.append(current)
            current = word[:width]
    if current:
        out.append(current)
    return out


class _Canvas:
    """Collects drawing operators page by page."""

    def __init__(self, title: str) -> None:
        self.title = title
        self.pages: list[list[str]] = []
        self.ops: list[str] = []
        self.y = PAGE_HEIGHT - MARGIN

    def text(self, value: str, size: float, bold: bool = False, x: int = MARGIN) -> None:
        font = "F1" if bold else "F2"
        self.ops.append(
            "BT /%s %.1f Tf 1 0 0 1 %d %.1f Tm (%s) Tj ET"
            % (font, size, x, self.y, _escape(value))
        )

    def rule(self) -> None:
        self.ops.append(
            "0.06 0.18 0.40 RG 1 w %d %.1f m %d %.1f l S"
            % (MARGIN, self.y, PAGE_WIDTH - MARGIN, self.y)
        )

    def new_page(self, running_header: str) -> None:
        self.pages.append(self.ops)
        self.ops = []
        self.y = PAGE_HEIGHT - MARGIN
        self.text(running_header, 9, bold=True)
        self.y -= 12
        self.rule()
        self.y -= 20

    def ensure(self, needed: float, running_header: str) -> None:
        if self.y - needed < BOTTOM:
            self.new_page(running_header)

    def finish(self) -> list[list[str]]:
        self.pages.append(self.ops)
        return self.pages


def build_report_pdf(
    title: str,
    subtitle: str,
    sections: list[tuple[str, list[str]]],
    footer: str,
    generated_at: datetime | None = None,
) -> bytes:
    """Render `sections` (heading, lines) into a real PDF byte string."""
    generated_at = generated_at or datetime.now()
    running = f"{title}  |  {generated_at:%Y-%m-%d %H:%M} UTC"
    canvas = _Canvas(title)

    canvas.text(title, 20, bold=True)
    canvas.y -= 22
    canvas.text(subtitle, 9.5)
    canvas.y -= 16
    canvas.rule()
    canvas.y -= 24

    for heading, lines in sections:
        canvas.ensure(46, running)
        canvas.text(heading, 12.5, bold=True)
        canvas.y -= 19
        for line in lines:
            for piece in _wrap(line):
                canvas.ensure(LEADING + 2, running)
                canvas.text(piece, 10)
                canvas.y -= LEADING
        canvas.y -= 10

    pages = canvas.finish()
    total = len(pages)

    objects: list[bytes] = []
    font_bold_id = 3 + total * 2
    font_id = font_bold_id + 1
    kids = " ".join(f"{3 + index * 2} 0 R" for index in range(total))

    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    objects.append(
        b"<< /Type /Pages /Kids [" + kids.encode("ascii") + b"] /Count %d >>" % total
    )

    for index, ops in enumerate(pages):
        footer_ops = (
            "BT /F2 8 Tf 1 0 0 1 %d %d Tm (%s) Tj ET"
            % (MARGIN, MARGIN - 18, _escape(footer))
        )
        counter = "BT /F2 8 Tf 1 0 0 1 %d %d Tm (Page %d of %d) Tj ET" % (
            PAGE_WIDTH - MARGIN - 60,
            MARGIN - 18,
            index + 1,
            total,
        )
        stream = "\n".join([*ops, footer_ops, counter]).encode("latin-1", "replace")
        objects.append(
            (
                b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %d %d] "
                b"/Resources << /Font << /F1 %d 0 R /F2 %d 0 R >> >> /Contents %d 0 R >>"
                % (PAGE_WIDTH, PAGE_HEIGHT, font_bold_id, font_id, 4 + index * 2)
            )
        )
        objects.append(b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream")

    objects.append(
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
    )
    objects.append(
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
    )

    buffer = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: list[int] = []
    for index, body in enumerate(objects, start=1):
        offsets.append(len(buffer))
        buffer += b"%d 0 obj\n" % index + body + b"\nendobj\n"

    xref_offset = len(buffer)
    buffer += b"xref\n0 %d\n" % (len(objects) + 1)
    buffer += b"0000000000 65535 f \n"
    for offset in offsets:
        buffer += b"%010d 00000 n \n" % offset
    buffer += (
        b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n"
        % (len(objects) + 1, xref_offset)
    )
    return bytes(buffer)
