# Cuts a small sample out of a public data.json: the seed authors, the lineage lines among them,
# their books, and the themes, motifs, fields and awards those books touch.
# usage: python3 -I tools/make_sample.py <public data.json> <out data.json> <author id> [<author id> ...]
import json, sys
src, dst, seeds = sys.argv[1], sys.argv[2], set(sys.argv[3:])
j = json.load(open(src, encoding='utf-8')); N = {n['id']: n for n in j['nodes']}; E = j['edges']
missing = seeds - set(N)
if missing:
    sys.exit('unknown ids: %s' % sorted(missing))
keep = set(seeds)
keep |= {e['target'] for e in E if e['type'] == 'wrote' and e['source'] in seeds}
books = {i for i in keep if N[i]['type'] == 'book'}
keep |= {e['target'] for e in E if e['type'] in ('theme', 'field', 'award') and e['source'] in books}
keep |= {e['target'] for e in E if e['type'] == 'motif' and e['source'] in keep}
keep |= {e['source'] for e in E if e['type'] == 'motif' and e['target'] in keep and N[e['source']]['type'] == 'motif'}
nodes = [n for n in j['nodes'] if n['id'] in keep]
edges = [e for e in E if e['source'] in keep and e['target'] in keep]
d = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
with open(dst, 'w', encoding='utf-8') as f:
    f.write('{"format":%d,"nodes":[\n' % j.get('format', 1) + ',\n'.join(d(n) for n in nodes) + '\n],"edges":[\n' + ',\n'.join(d(e) for e in edges) + '\n]}\n')
print('nodes', len(nodes), 'edges', len(edges))
