"""The list of endpoints in docs/API.md is the one that the API has."""

import re
from pathlib import Path

from app.main import app


def test_every_endpoint_is_documented() -> None:
    text = (Path(__file__).parents[2] / "docs" / "API.md").read_text()
    documented = set(re.findall(r"^\| ([A-Z]+) \| `(/[^`]*)`", text, re.MULTILINE))
    actual = {
        (method.upper(), path.removeprefix("/api/v1"))
        for path, operations in app.openapi()["paths"].items()
        for method in operations
    }
    assert documented == actual
