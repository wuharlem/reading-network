"""Prints the part of CHANGELOG.md that belongs to one version, for the GitHub Release of that version.

usage: python3 -I scripts/release_notes.py <version>     the notes of that version (fails when CHANGELOG.md has none)
       python3 -I scripts/release_notes.py --version     the version in package.json
"""
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def current_version():
    with open(os.path.join(ROOT, 'package.json'), encoding='utf-8') as f:
        return json.load(f)['version']


def notes(changelog, version):
    """The text under the "## v<version>" heading, up to the next "## " heading; None when there is no such heading."""
    m = re.search(r'^## v%s(?![\w.])[^\n]*\n(.*?)(?=^## |\Z)' % re.escape(version), changelog, re.M | re.S)
    return m.group(1).strip() if m else None


def main(argv):
    if len(argv) != 1:
        sys.exit(__doc__)
    if argv[0] == '--version':
        print(current_version())
        return
    with open(os.path.join(ROOT, 'CHANGELOG.md'), encoding='utf-8') as f:
        text = notes(f.read(), argv[0])
    if not text:
        sys.exit('CHANGELOG.md has no notes under "## v%s"' % argv[0])
    print(text)


if __name__ == '__main__':
    main(sys.argv[1:])
