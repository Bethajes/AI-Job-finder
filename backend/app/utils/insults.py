"""A filter for texts that other people read. App stores ask for one.

It stops the plain cases. Everything else is for reports and blocking, because
a list of words cannot tell what somebody means.
"""

import re
import unicodedata
from functools import lru_cache

from app.core.config import settings

# `*` stands for any ending or beginning. Only words that have no place in a job
# advertisement: "sex" and "escort", for example, do have one.
_ENGLISH = (
    "asshole*", "bastard*", "bitch*", "blowjob*", "cunt*", "dickhead*", "faggot*", "fuck*",
    "*fucker*", "nigga*", "nigger*", "porn*", "shithead*", "slut*", "whore*",
)


@lru_cache(maxsize=4)
def _pattern(words: tuple[str, ...]) -> re.Pattern[str]:
    parts = (re.escape(_plain(word)).replace(r"\*", r"\w*") for word in words)
    return re.compile(rf"(?<!\w)(?:{'|'.join(parts)})(?!\w)")


def _plain(text: str) -> str:
    return unicodedata.normalize("NFKC", text).casefold()


def refuse_insults[T: (str, list[str], None)](value: T) -> T:
    """For Pydantic: returns the text, or the list of texts, as it is."""
    texts = [value] if isinstance(value, str) else value or []
    words = (*_ENGLISH, *(word for word in settings.BLOCKED_WORDS if word.strip("* ")))
    if any(_pattern(words).search(_plain(text)) for text in texts):
        raise ValueError("Remove the insulting or indecent words first")
    return value
