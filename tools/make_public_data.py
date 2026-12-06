"""Cuts the public layer out of a data.json that also carries personal fields.

usage: python3 -I tools/make_public_data.py <full data.json> <public data.json> [regex] [version]

Only the node and edge types and the fields listed in data/format.json are kept (docs/DATA.md explains them).
Hidden nodes are dropped, and so is any node left without a single line (a translator whose only line was private, for one).
regex: a note or a link matching it is dropped (your own name, say); without it, or with "", nothing more is dropped.
       If a node itself still matches, nothing is written and the nodes are named.
version: the version of the dataset you are about to publish, such as 1.2.0; written into the file as "version".
"""
import json
import os
import re
import sys

FORMAT_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'format.json')
EMPTY = (None, '', [])


def need(ok, message):
    """Stops with the message when a check on what was passed in fails (not an assert: those vanish under python -O)."""
    if not ok:
        sys.exit(message)


def load_format():
    with open(FORMAT_FILE, encoding='utf-8') as f:
        return json.load(f)


def cut(data, fmt, private=None, version=None):
    """Returns (public data, ids of the nodes dropped because no line was left)."""
    nodes = []
    for n in data['nodes']:
        if n['type'] not in fmt['nodes'] or n.get('hide'):
            continue
        kept = {'id': n['id'], 'type': n['type']}
        kept.update((k, n[k]) for k in fmt['nodes'][n['type']]['fields'] if n.get(k) not in EMPTY)
        nodes.append(kept)
    ids = {n['id'] for n in nodes}
    edges = []
    for e in data['edges']:
        if e['type'] not in fmt['edges'] or e['source'] not in ids or e['target'] not in ids:
            continue
        kept = {'type': e['type'], 'source': e['source'], 'target': e['target']}
        for k in fmt['edges'][e['type']]['fields']:
            v = e.get(k)
            if private and isinstance(v, str) and private.search(v):
                continue
            if private and isinstance(v, list):
                v = [x for x in v if not (isinstance(x, str) and private.search(x))]
            if v in EMPTY:
                continue
            kept[k] = v
        edges.append(kept)
    # a node nothing connects to has no page worth opening
    used = {x for e in edges for x in (e['source'], e['target'])}
    alone = [n['id'] for n in nodes if n['id'] not in used]
    nodes = [n for n in nodes if n['id'] in used]
    public = {'format': fmt['format']}
    if version:
        public['version'] = version
    public.update(nodes=nodes, edges=edges)
    return public, alone


def dumps(data):
    """One node or edge per line, so that a change to the data shows up as changed lines."""
    line = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    first = [k for k in ('format', 'version') if k in data]
    rest = [k for k in data if k not in ('format', 'version', 'nodes', 'edges')]
    head = ''.join('%s:%s,' % (line(k), line(data[k])) for k in first + rest)
    return '{%s"nodes":[\n%s\n],"edges":[\n%s\n]}\n' % (
        head, ',\n'.join(line(n) for n in data['nodes']), ',\n'.join(line(e) for e in data['edges']))


def main(argv):
    if len(argv) not in (2, 3, 4):
        sys.exit(__doc__)
    with open(argv[0], encoding='utf-8') as f:
        full = json.load(f)
    fmt = load_format()
    need(full.get('format', 1) == fmt['format'],
         'this file is format %s and the public layer is format %s: convert it first with tools/upgrade_data.py'
         % (full.get('format', 1), fmt['format']))
    private = re.compile(argv[2]) if len(argv) > 2 and argv[2] else None
    version = argv[3] if len(argv) > 3 else None
    need(version is None or re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version), 'version must look like 1.2.0')
    public, alone = cut(full, fmt, private, version)
    text = dumps(public)
    json.loads(text)
    # a note or a link that matches is dropped above; a match anywhere else (a name, a title) cannot be dropped without
    # breaking the data, so the file is not written and the places are named instead
    left = [n['id'] for n in public['nodes'] if private and private.search(json.dumps(n, ensure_ascii=False))]
    need(not left, 'the private pattern still matches these nodes, nothing was written: %s' % ', '.join(left[:20]))
    with open(argv[1], 'w', encoding='utf-8') as f:
        f.write(text)
    bad = [n['id'] for n in public['nodes'] if not re.fullmatch(r'[A-Za-z0-9-]+', n['id'])]
    print('dropped, no lines left:', len(alone))
    print('nodes', len(public['nodes']), 'edges', len(public['edges']), 'bad ids', bad[:10], len(bad))
    print(len(text.encode()), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1:])
