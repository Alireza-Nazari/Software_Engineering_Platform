"""Turn Conventional Commit messages into a Markdown changelog section.

Needs Python 3.10 or newer.
"""
import re
import subprocess
import sys
from typing import TypedDict

# type, optional (scope), optional "!", colon, space, description.
# The spec says types are case-insensitive, so Fix: and fix: both match.
HEADER = re.compile(
    r"^(?P<type>[A-Za-z]+)(?:\((?P<scope>[^)]+)\))?(?P<bang>!)?: (?P<desc>.+)$"
)
# Footer token: BREAKING CHANGE and BREAKING-CHANGE mean the same (always uppercase).
FOOTER = re.compile(r"^BREAKING[ -]CHANGE: ", re.MULTILINE)

SECTIONS = [
    ("breaking", "Breaking changes"),
    ("feat", "Features"),
    ("fix", "Bug fixes"),
]


class Commit(TypedDict):
    type: str
    scope: str | None
    desc: str
    breaking: bool


def parse(subject: str, body: str = "") -> Commit | None:
    """Return a parsed commit, or None if the subject is not a Conventional Commit."""
    match = HEADER.match(subject)
    if match is None:
        return None
    breaking = match["bang"] is not None or FOOTER.search(body) is not None
    return {
        "type": match["type"].lower(),
        "scope": match["scope"],
        "desc": match["desc"],
        "breaking": breaking,
    }


def render(version: str, date: str, commits: list[Commit]) -> str:
    lines = [f"## {version} ({date})", ""]
    for key, title in SECTIONS:
        if key == "breaking":
            picked = [c for c in commits if c["breaking"]]
        else:
            picked = [c for c in commits if c["type"] == key and not c["breaking"]]
        if not picked:
            continue
        lines.append(f"### {title}")
        for c in picked:
            scope = f"**{c['scope']}:** " if c["scope"] else ""
            lines.append(f"- {scope}{c['desc']}")
        lines.append("")
    return "\n".join(lines)


def read_commits(rev_range: str) -> list[Commit]:
    out = subprocess.run(
        ["git", "log", "--format=%s%x1f%b%x1e", rev_range],
        check=True, capture_output=True, text=True,
    ).stdout
    commits: list[Commit] = []
    for record in out.split("\x1e"):
        if not record.strip():
            continue
        subject, _, body = record.strip().partition("\x1f")
        parsed = parse(subject, body)
        if parsed is not None:
            commits.append(parsed)
    return commits


if __name__ == "__main__":
    version, date, rev_range = sys.argv[1:4]
    print(render(version, date, read_commits(rev_range)))
