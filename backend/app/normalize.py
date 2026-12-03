import re


def normalize_output(value: str | None) -> str:
    """Canonicalise program output before comparing with expected output."""
    if not value:
        return ""
    normalized = value.replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+$", "", line) for line in normalized.split("\n")]
    return "\n".join(lines).strip("\n").strip()


def outputs_match(actual: str | None, expected: str | None) -> bool:
    return normalize_output(actual) == normalize_output(expected)
