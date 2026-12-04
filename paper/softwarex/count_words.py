"""Word count of the SoftwareX manuscript against the journal's 4000-word limit.

The Guide for Authors counts the abstract, running text, captions and footnotes, and excludes the
title, authors, affiliations, references and metadata tables. This script is conservative: it
also counts the code snippet, Tables 2 and 3, the end-matter statements and every TODO marker.
HTML comments (claim tags) are not counted.

Usage: python paper/softwarex/count_words.py [path/to/manuscript.md]
"""

import re
import sys
from pathlib import Path

LIMIT = 4000
WORD = re.compile(r"[0-9A-Za-zÀ-ÿ]")


def counted_lines(text):
    """Lines that count, grouped by section heading."""
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    section, skip, out = None, True, {}
    for line in text.splitlines():
        if line.startswith("## "):
            section = line[3:].strip()
            skip = section in ("Required Metadata", "References")
            if section == "Abstract":
                continue
        if section is None or skip:
            continue
        if line.startswith("#") or line.startswith("!["):
            continue
        out.setdefault(section, []).append(line)
    return out


def words(lines):
    return sum(1 for token in " ".join(lines).split() if WORD.search(token))


def main(argv):
    path = Path(argv[1]) if len(argv) > 1 else Path(__file__).with_name("manuscript.md")
    sections = counted_lines(path.read_text(encoding="utf-8"))
    total = 0
    for name, lines in sections.items():
        n = words(lines)
        total += n
        print(f"{n:6d}  {name}")
    print(f"{total:6d}  total (limit {LIMIT})")
    return 0 if total <= LIMIT else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
