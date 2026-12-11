"""Builds the reading-network page: one index.html with its styles and scripts inside.

usage: python3 -I src/build.py <out dir> personal|public [data url]

  personal (alias: private)  adds the "my books" layer: reading status, rating and load, kept in the reader's own storage
  public                     the same pages and maps without that layer
  data url                   where the page reads its data; defaults to "data.json" beside the page

environment (all optional, set by the deploy workflow):
  SITE_URL              the public address of the page; with it the page gets og:url and og:image (<SITE_URL>og.png)
  SITE_REPO, DATA_REPO  "owner/name" on GitHub for the footer links; default to the original project's repositories
  BUILD_COMMIT          the commit being built; the footer shows it beside the version from package.json

Nothing is rewritten on the way: page.html has one slot for the styles and one for the script, and the files listed
below are put into them in this order. The two modes differ only in which files they take and in the PRIVATE constant.
"""
import json
import os
import re
import sys

SRC = os.path.dirname(os.path.abspath(__file__))

CSS = ['base.css', 'personal.css', 'maps.css', 'paths.css']

# the order matters where a file runs code as it loads: core.js first, app.js (which starts the page) last
JS_START = ['core.js', 'i18n.js']
JS_PERSONAL = ['i18n-personal.js', 'personal.js']
JS_PUBLIC = ['personal-stub.js']
JS_REST = ['trail.js', 'maps.js', 'lanes.js', 'sunburst.js', 'paths.js', 'pages.js', 'tree.js', 'search.js', 'app.js']

MODES = ('personal', 'private', 'public')


def need(ok, message):
    """Stops with the message when a check on what was passed in fails (not an assert: those vanish under python -O)."""
    if not ok:
        sys.exit(message)


def read(*parts):
    with open(os.path.join(SRC, *parts), encoding='utf-8') as f:
        return f.read()


def fill(page, slot, text):
    """Puts text into a slot of the page; the slot must be there exactly once."""
    need(page.count(slot) == 1, 'page.html must hold %s exactly once' % slot)
    return page.replace(slot, text)


def repo_url(name, default):
    value = os.environ.get(name, '').strip() or default
    need(re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+', value), 'not an owner/name repository: ' + value)
    return 'https://github.com/' + value


def data_format():
    """The format number of the data this page understands: the one data/format.json describes."""
    return json.loads(read('..', 'data', 'format.json'))['format']


def version():
    """The version of the code, from package.json; the footer shows it."""
    return json.loads(read('..', 'package.json'))['version']


def commit():
    """The commit the page was built from, when the deploy workflow says so in BUILD_COMMIT; the footer shows it."""
    sha = os.environ.get('BUILD_COMMIT', '').strip()
    need(re.fullmatch(r'[0-9a-f]{7,40}|', sha), 'BUILD_COMMIT must be a commit id')
    return sha


def site_meta():
    url = os.environ.get('SITE_URL', '').strip()
    if not url:
        return ''
    need(re.fullmatch(r'https://[A-Za-z0-9._~/%-]+', url), 'SITE_URL must be an https address')
    if not url.endswith('/'):
        url += '/'
    return '<meta property="og:url" content="%s">\n<meta property="og:image" content="%sog.png">\n' % (url, url)


def script(personal, data_url):
    """The page's whole script: the settings, then the source files, inside one function so nothing leaks into the window."""
    # "<" is written as \u003c, so that no value can open or close a tag or a comment inside the script element
    value = lambda v: json.dumps(v).replace('<', '\\u003c')
    settings = 'const PRIVATE=%s, DATA_URL=%s, DATA_FORMAT=%d, VERSION=%s, COMMIT=%s, REPO=%s, DATA_REPO=%s;\n' % (
        'true' if personal else 'false', value(data_url), data_format(), value(version()), value(commit()),
        value(repo_url('SITE_REPO', 'wuharlem/reading-network')),
        value(repo_url('DATA_REPO', 'wuharlem/reading-network-data')))
    files = JS_START + (JS_PERSONAL if personal else JS_PUBLIC) + JS_REST
    body = ''.join('/* ===== %s ===== */\n%s' % (name, read('js', name)) for name in files)
    text = '(function(){\n"use strict";\n' + settings + body + '})();\n'
    need('</script' not in text.lower(), 'the script holds "</script", which would end the script element early')
    return text


def check_lists():
    """A source file nobody listed would be left out of the page without a word, so that stops the build."""
    for folder, listed in (('css', CSS), ('js', JS_START + JS_PERSONAL + JS_PUBLIC + JS_REST)):
        found = {f for f in os.listdir(os.path.join(SRC, folder)) if f.endswith('.' + folder)}
        need(found == set(listed), 'src/%s and the list in build.py differ: %s' % (folder, sorted(found ^ set(listed))))


def build(mode, data_url='data.json'):
    need(mode in MODES, 'mode must be personal or public')
    check_lists()
    page = read('page.html')
    page = fill(page, '<!--SITE_META-->\n', site_meta())
    page = fill(page, '/*{{CSS}}*/\n', ''.join(read('css', name) for name in CSS))
    page = fill(page, '/*{{SCRIPT}}*/\n', script(mode != 'public', data_url))
    return page


def main(argv):
    if len(argv) not in (2, 3):
        sys.exit(__doc__)
    out, mode = argv[0], argv[1]
    page = build(mode, *argv[2:])
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(page)
    print('ok', mode, len(page))


if __name__ == '__main__':
    main(sys.argv[1:])
