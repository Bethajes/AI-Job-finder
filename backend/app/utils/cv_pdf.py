"""A CV as a PDF, made from the profile. Nothing is added that the person did not write."""

import re
from collections.abc import Sequence
from dataclasses import dataclass, field
from functools import cache
from pathlib import Path
from typing import Any

from fontTools.ttLib import TTFont
from fpdf import FPDF

from app.utils.translations import AMHARIC_LANGUAGES, AMHARIC_MONTHS, t

# Has both Latin and Ethiopic letters. Its licence (OFL.txt) lets the PDF embed it.
FONTS = Path(__file__).parent.parent / "data" / "fonts"
FONT = "Noto"
MARGIN = 20
INK, MUTED, ACCENT = (17, 24, 39), (90, 98, 110), (15, 118, 110)
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


@dataclass(frozen=True)
class CvContent:
    name: str
    contact: Sequence[str]
    title: str = ""
    bio: str = ""
    skills: Sequence[str] = ()
    # The entries as the profile keeps them. Old ones can lack any field.
    work_experience: Sequence[dict[str, Any]] = ()
    education: Sequence[dict[str, Any]] = ()
    languages: Sequence[dict[str, Any]] = field(default=())


def _language(content: CvContent) -> str:
    """The headings follow the language that the person wrote the profile in."""
    written = " ".join(
        str(part)
        for part in (
            content.title,
            content.bio,
            *content.skills,
            *(value for entry in content.work_experience for value in entry.values()),
            *(value for entry in content.education for value in entry.values()),
        )
        if part
    )
    ethiopic = len(re.findall(r"[\u1200-\u139f]", written))
    # An Ethiopic letter is a syllable, so the same text has about half as many.
    return "am" if ethiopic * 2 > len(re.findall(r"[A-Za-z]", written)) else "en"


@cache
def _known_characters() -> frozenset[int]:
    with TTFont(FONTS / "NotoSansEthiopic-Regular.ttf") as font:
        printable = {code for code in font.getBestCmap() if code >= 32}
        return frozenset(printable | {ord("\n")})


def _clean(text: Any) -> str:
    """Without the characters that the font can't draw, such as emoji."""
    kept = "".join(
        letter for letter in str(text or "").expandtabs(1) if ord(letter) in _known_characters()
    )
    return kept.strip()


def _month(value: Any, language: str) -> str:
    match = re.fullmatch(r"(\d{4})-(0[1-9]|1[0-2])", str(value or ""))
    if match is None:
        return _clean(value)
    names = AMHARIC_MONTHS if language == "am" else MONTHS
    return f"{names[int(match[2]) - 1]} {match[1]}"


def _proficiency(value: Any, language: str) -> str:
    return {
        "basic": t(language, "Basic"),
        "conversational": t(language, "Conversational"),
        "fluent": t(language, "Fluent"),
        "native": t(language, "Native"),
    }.get(str(value), "")


class _Page(FPDF):
    def __init__(self) -> None:
        super().__init__(format="A4")
        self.add_font(FONT, "", FONTS / "NotoSansEthiopic-Regular.ttf")
        self.add_font(FONT, "B", FONTS / "NotoSansEthiopic-Bold.ttf")
        self.set_margin(MARGIN)
        self.c_margin = 0
        self.set_auto_page_break(True, MARGIN)
        self.add_page()

    def write_text(
        self,
        text: str,
        *,
        size: float = 10.5,
        bold: bool = False,
        color: tuple[int, int, int] = INK,
    ) -> None:
        if not text:
            return
        self.set_font(FONT, "B" if bold else "", size)
        self.set_text_color(*color)
        self.multi_cell(0, size * 0.5, text, align="L", new_x="LMARGIN", new_y="NEXT")

    def heading(self, text: str) -> None:
        # Never alone at the bottom of a page.
        if self.will_page_break(30):
            self.add_page()
        self.ln(5)
        self.write_text(text, size=12, bold=True, color=ACCENT)
        self.set_draw_color(*ACCENT)
        self.line(MARGIN, self.get_y() + 0.8, self.w - MARGIN, self.get_y() + 0.8)
        self.ln(3)

    def entry(self, title: str, place: str, dates: str, description: str = "") -> None:
        if self.will_page_break(18):
            self.add_page()
        self.write_text(title, bold=True)
        self.write_text(" · ".join(filter(None, (place, dates))), size=9.5, color=MUTED)
        if description:
            self.ln(0.8)
            self.write_text(description)
        self.ln(2.5)


def build_cv(content: CvContent) -> bytes:
    language = _language(content)
    name = _clean(content.name)
    page = _Page()
    page.set_title(name)
    page.set_lang(language)

    page.write_text(name, size=22, bold=True)
    page.write_text(_clean(content.title), size=13, color=ACCENT)
    page.ln(1)
    page.write_text(
        "  ·  ".join(filter(None, map(_clean, content.contact))), size=9.5, color=MUTED
    )

    if bio := _clean(content.bio):
        page.heading(t(language, "About me"))
        page.write_text(bio)

    if content.work_experience:
        page.heading(t(language, "Work experience"))
        # The newest first, the current job on top.
        for job in sorted(
            content.work_experience,
            key=lambda job: (str(job.get("end_date") or "9999"), str(job.get("start_date") or "")),
            reverse=True,
        ):
            start = _month(job.get("start_date"), language)
            end = _month(job.get("end_date"), language) or t(language, "Present")
            page.entry(
                _clean(job.get("job_title")),
                ", ".join(filter(None, (_clean(job.get("company")), _clean(job.get("location"))))),
                f"{start} – {end}" if start else "",
                _clean(job.get("description")),
            )

    if content.education:
        page.heading(t(language, "Education"))
        for school in sorted(
            content.education,
            key=lambda school: str(school.get("end_year") or school.get("start_year") or ""),
            reverse=True,
        ):
            years = (school.get("start_year"), school.get("end_year"))
            page.entry(
                ", ".join(
                    filter(None, (_clean(school.get("degree")), _clean(school.get("field_of_study"))))
                ),
                _clean(school.get("institution")),
                " – ".join(str(year) for year in years if year),
            )

    if skills := ", ".join(filter(None, map(_clean, content.skills))):
        page.heading(t(language, "Skills"))
        page.write_text(skills)

    if content.languages:
        page.heading(t(language, "Languages"))
        for spoken in content.languages:
            level = _proficiency(spoken.get("proficiency"), language)
            spoken_name = _clean(spoken.get("name"))
            if language == "am":
                spoken_name = AMHARIC_LANGUAGES.get(spoken_name, spoken_name)
            page.write_text(" · ".join(filter(None, (spoken_name, level))))

    return bytes(page.output())
