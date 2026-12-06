"""Prints the part of CHANGELOG.md that belongs to one version, for the GitHub Release of that version.

usage: python3 -I scripts/release_notes.py <version>     the notes of that version (fails when CHANGELOG.md has none)
       python3 -I scripts/release_notes.py --version     the version in package.json
       python3 -I scripts/release_notes.py --commit      the commit on this branch that the current version's tag belongs on
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def current_version():
    with open(os.path.join(ROOT, 'package.json'), encoding='utf-8') as f:
        return json.load(f)['version']


def notes(changelog, version):
    """The text under the "## v<version>" heading, up to the next "## " heading; None when there is no such heading."""
    m = re.search(r'^## v%s(?![\w.+-])[^\n]*\n(.*?)(?=^## |\Z)' % re.escape(version), changelog, re.M | re.S)
    return m.group(1).strip() if m else None


def git(root, *args):
    # git's own messages are read below, so ask for them in one language whatever the machine is set to
    return subprocess.run(('git', '-C', root) + args, capture_output=True, text=True, encoding='utf-8', errors='replace',
                          env=dict(os.environ, LC_ALL='C'))


def at(root, commit, name):
    """A file as it was at a commit; None when it was not there. Any other git failure stops the script."""
    got = git(root, 'show', '%s:%s' % (commit, name))
    if got.returncode == 0:
        return got.stdout
    if 'does not exist in' in got.stderr or 'exists on disk, but not in' in got.stderr:
        return None
    sys.exit('git could not read %s at %s: %s' % (name, commit, got.stderr.strip()))


def releasable(root, commit, version):
    """Does this commit carry the version in package.json, with notes for it in CHANGELOG.md?"""
    try:
        if json.loads(at(root, commit, 'package.json') or '{}').get('version') != version:
            return False
    except ValueError:
        return False
    return bool(notes(at(root, commit, 'CHANGELOG.md') or '', version))


def release_commit(root=ROOT):
    """The commit a release of the current version should be tagged on: walking back from HEAD along the branch's own line
    (first parents, so never a commit of a merged branch), the oldest one in the unbroken run that carries this version
    together with its notes. An earlier spell of the same version, before a revert, or a bump whose notes came later, does not count.
    None when HEAD itself cannot be released."""
    shallow = git(root, 'rev-parse', '--is-shallow-repository')
    if shallow.returncode != 0:
        sys.exit('git could not read the repository: ' + shallow.stderr.strip())
    if shallow.stdout.strip() != 'false':
        sys.exit('this needs the whole history: fetch it first (actions/checkout with fetch-depth: 0)')
    version = json.loads(at(root, 'HEAD', 'package.json') or '{}').get('version')
    line = git(root, 'rev-list', '--first-parent', 'HEAD')
    if line.returncode != 0:
        sys.exit('git could not list the history: ' + line.stderr.strip())
    found = None
    for commit in line.stdout.split():
        if not releasable(root, commit, version):
            break
        found = commit
    return found


def main(argv):
    if len(argv) != 1:
        sys.exit(__doc__)
    if argv[0] == '--version':
        print(current_version())
        return
    if argv[0] == '--commit':
        commit = release_commit()
        if not commit:
            sys.exit('HEAD does not carry a version with notes in CHANGELOG.md')
        print(commit)
        return
    with open(os.path.join(ROOT, 'CHANGELOG.md'), encoding='utf-8') as f:
        text = notes(f.read(), argv[0])
    if not text:
        sys.exit('CHANGELOG.md has no notes under "## v%s"' % argv[0])
    print(text)


if __name__ == '__main__':
    main(sys.argv[1:])
