# Cuts the public layer out of a data.json that also carries personal fields.
# Only the node and edge fields listed in NK and EK are kept (see docs/DATA.md); hidden nodes are dropped,
# and so is any node left without a single line (a translator whose only line was private, for one).
# usage: python3 -I tools/make_public_data.py <full data.json> <public data.json> [regex]
#   regex: any note or text field matching it is dropped (e.g. your own name); default drops nothing extra
import json,sys,re
j=json.load(open(sys.argv[1]));N=j['nodes'];E=j['edges']
NK={'book':['label','original','year','lang','source'],'author':['label','original','country','years','source'],
    'theme':['label','original'],'motif':['label','original','question','questionEn'],'field':['label','original','level'],'award':['label','original']}
EK={'wrote':[],'theme':[],'motif':[],'field':[],'award':['note','ref'],
    'influence':['note','how','aspect','ref','refNote'],'cite':['note','how','aspect','ref','refNote'],'mention':['note','how','aspect','ref','refNote']}
priv=re.compile(sys.argv[3] if len(sys.argv)>3 else r'(?!)')
nodes=[];ids=set()
for n in N:
    if n['type'] not in NK or n.get('hide'): continue
    o={'id':n['id'],'type':n['type']}
    for k in NK[n['type']]:
        if n.get(k) not in (None,'',[]): o[k]=n[k]
    nodes.append(o);ids.add(n['id'])
edges=[]
for e in E:
    if e['type'] not in EK or e['source'] not in ids or e['target'] not in ids: continue
    o={'type':e['type'],'source':e['source'],'target':e['target']}
    for k in EK[e['type']]:
        v=e.get(k)
        if v in (None,'',[]): continue
        if isinstance(v,str) and priv.search(v): continue
        o[k]=v
    edges.append(o)
# a node nothing connects to has no page worth opening; translators end up like this once their private lines are cut
used={x for e in edges for x in (e['source'],e['target'])}
alone=[n['id'] for n in nodes if n['id'] not in used]
nodes=[n for n in nodes if n['id'] in used]
print('dropped, no lines left:',len(alone))
bad=[n['id'] for n in nodes if not re.fullmatch(r'[A-Za-z0-9-]+',n['id'])]
print('nodes',len(nodes),'edges',len(edges),'bad ids',bad[:10],len(bad))
d=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
with open(sys.argv[2],'w') as f:
    f.write('{"nodes":[\n'+',\n'.join(d(n) for n in nodes)+'\n],"edges":[\n'+',\n'.join(d(e) for e in edges)+'\n]}\n')
s=open(sys.argv[2]).read(); json.loads(s); print(len(s.encode()), 'priv hits', len(priv.findall(s)))
