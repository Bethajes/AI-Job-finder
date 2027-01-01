"""The texts in `store/` fit what Google Play and the App Store take."""

import json
from pathlib import Path

import pytest
from PIL import Image

STORE = Path(__file__).parents[2] / "store"

LIMITS = {
    "google/en-US/title": 30,
    "google/en-US/short-description": 80,
    "google/en-US/full-description": 4000,
    "google/am/title": 30,
    "google/am/short-description": 80,
    "google/am/full-description": 4000,
    "apple/en-US/name": 30,
    "apple/en-US/subtitle": 30,
    "apple/en-US/promotional-text": 170,
    # Of bytes, but these are English.
    "apple/en-US/keywords": 100,
}


def test_every_text_is_checked() -> None:
    assert {str(path.relative_to(STORE).with_suffix("")) for path in STORE.rglob("*.txt")} == set(
        LIMITS
    )


@pytest.mark.parametrize(("name", "limit"), LIMITS.items())
def test_text_fits(name: str, limit: int) -> None:
    text = (STORE / f"{name}.txt").read_text().strip()
    assert 0 < len(text) <= limit


def test_pictures_have_the_same_screens_in_each_language() -> None:
    words = json.loads((STORE / "pictures.json").read_text())
    screens = {
        listing: [picture["screen"] for picture in entry["screens"]]
        for listing, entry in words.items()
    }
    assert screens["en-US"] == screens["am"]
    assert 4 <= len(screens["am"]) <= 8
    for entry in words.values():
        assert all(len(picture["alt"]) <= 140 for picture in entry["screens"])


def test_icon_is_what_google_takes() -> None:
    icon = STORE / "google" / "icon.png"
    with Image.open(icon) as image:
        assert (image.format, image.size, image.mode) == ("PNG", (512, 512), "RGBA")
    assert icon.stat().st_size <= 1024 * 1024
