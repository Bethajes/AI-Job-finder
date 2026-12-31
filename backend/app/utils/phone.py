"""Phone numbers are stored in E.164 form (+251911234567)."""

import re

DEFAULT_COUNTRY_CODE = "251"  # Ethiopia
_E164 = re.compile(r"^\+[1-9]\d{7,14}$")
# Ethiopian numbers have nine digits after the country code; mobile numbers
# start with 9 (Ethio telecom) or 7 (Safaricom), landlines with 1-5.
_ETHIOPIAN = re.compile(r"^\+251[1-579]\d{8}$")


def normalize_phone(value: str | None) -> str | None:
    """Return the E.164 form, or None when empty. Raises ValueError if invalid.

    Accepts local Ethiopian forms (0911 23 45 67, 911234567), 00 and +
    international prefixes, and any other country in international form.
    """
    if value is None or not value.strip():
        return None
    number = re.sub(r"[\s().-]", "", value)
    if number.startswith("00"):
        number = "+" + number[2:]
    elif number.startswith("0"):
        number = f"+{DEFAULT_COUNTRY_CODE}{number[1:]}"
    elif number.startswith(DEFAULT_COUNTRY_CODE) and len(number) == 12:
        number = "+" + number
    elif not number.startswith("+") and len(number) == 9:
        number = f"+{DEFAULT_COUNTRY_CODE}{number}"

    valid = _ETHIOPIAN if number.startswith(f"+{DEFAULT_COUNTRY_CODE}") else _E164
    if not valid.match(number):
        raise ValueError("Enter a valid phone number, for example 0911234567 or +251911234567")
    return number
