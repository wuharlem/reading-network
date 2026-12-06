"""Turns a format 1 data.json into format 2: the Chinese words that format 1 used as values become codes.

usage: python3 -I tools/upgrade_data.py <format 1 data.json> <format 2 data.json>

Works on a public file and on a full one that still carries personal fields (readLang, loadEst, diff and a status
written on a node are converted too; everything else, empty values included, is copied as it is). data/format-1-values.json lists every word and its code. A word that is not in that
list stops the conversion and is named, so nothing is guessed: add it to the list, or correct the data, and run it again.
A file that is already format 2 is refused.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_public_data import EMPTY, dumps, load_format  # noqa: E402

VALUES_FILE = os.path.join(HERE, '..', 'data', 'format-1-values.json')


def load_values():
    with open(VALUES_FILE, encoding='utf-8') as f:
        return json.load(f)


def country(text, values, unknown):
    """'美國（生於德國）' -> ('US', '生於德國', 'born in Germany'); a note with no country in front gives (None, note, English)."""
    if not isinstance(text, str):
        unknown.add('country: %r' % (text,))
        return text, None, None
    m = re.fullmatch(r'(.*?)（(.*)）', text)
    base, note = (m.group(1), m.group(2)) if m else (text, None)
    if base in values['country']:
        code = values['country'][base]
    elif note is None and base in values['countryNote']:
        code, note = None, base
    else:
        unknown.add('country: ' + text)
        return text, None, None
    if note is not None and note not in values['countryNote']:
        unknown.add('country note: ' + note)
    return code, note, values['countryNote'].get(note)


def upgrade(data, values):
    """Returns (format 2 data, sorted list of words that have no code). The input is not changed."""
    unknown = set()

    def code(kind, table, word):
        if word in table:
            return table[word]
        unknown.add('%s: %s' % (kind, word))
        return word

    def codes(kind, table, value):
        """how and aspect are lists, but a single word is read too; it stays a single code."""
        if isinstance(value, list):
            return [code(kind, table, x) for x in value]
        return code(kind, table, value)

    mine = values['personal']
    nodes = []
    for old in data['nodes']:
        n = {}
        for k, v in old.items():
            if v in EMPTY:
                n[k] = v
            elif k == 'lang':
                n[k] = code('lang', values['lang'], v)
            elif k == 'readLang':
                n[k] = code('readLang', values['lang'], v)
            elif k == 'level':
                n[k] = code('level', values['level'], v)
            elif k == 'status':
                n[k] = code('status', mine['status'], v)
            elif k == 'country':
                c, note, note_en = country(v, values, unknown)
                if c is not None:
                    n['country'] = c
                if note:
                    n['countryNote'] = note
                if note_en:
                    n['countryNoteEn'] = note_en
            elif k in ('loadEst', 'diff') and isinstance(v, dict):
                n[k] = {f: x if x in EMPTY else code('%s.%s' % (k, f), mine.get(f, mine['level']), x)
                        for f, x in v.items()}
            else:
                n[k] = v
        nodes.append(n)
    edges = []
    for old in data['edges']:
        e = dict(old)
        for k in ('how', 'aspect'):
            if e.get(k) not in EMPTY:
                e[k] = codes(k, values[k], e[k])
        edges.append(e)
    out = {k: v for k, v in data.items() if k not in ('format', 'nodes', 'edges')}
    new = {'format': 2}
    new.update(out)
    new.update(nodes=nodes, edges=edges)
    return new, sorted(unknown)


def main(argv):
    if len(argv) != 2:
        sys.exit(__doc__)
    with open(argv[0], encoding='utf-8') as f:
        data = json.load(f)
    if data.get('format', 1) != 1:
        sys.exit('this file says it is format %s; only format 1 is converted' % data.get('format'))
    if load_format()['format'] != 2:
        sys.exit('data/format.json is no longer format 2: this tool only knows the step from 1 to 2')
    new, unknown = upgrade(data, load_values())
    if unknown:
        sys.exit('no code for these words (see data/format-1-values.json):\n  ' + '\n  '.join(unknown))
    with open(argv[1], 'w', encoding='utf-8') as f:
        f.write(dumps(new))
    print('ok: %d nodes, %d edges, now format 2' % (len(new['nodes']), len(new['edges'])))


if __name__ == '__main__':
    main(sys.argv[1:])
