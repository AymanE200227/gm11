"""Inventory local prepared exports. Dimensions are accessor-local, not world bounds."""
import json,struct,hashlib
from pathlib import Path
root=Path.home()/'OneDrive/Desktop/endless morccan rabat city runner/Prepared'
assets={}
for p in sorted(root.rglob('*.glb')):
 name,_,lod=p.stem.rpartition('-lod')
 if not name:name,lod=p.stem,'source'
 data=p.read_bytes()
 j=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
 prims=[q for m in j['meshes'] for q in m['primitives']]
 def acc(i):return j['accessors'][i]
 def size(q):
  a=acc(q['attributes']['POSITION'])
  return [round(h-l,5) for l,h in zip(a['min'],a['max'])]
 status={'date-palm':'artistic correction','rabat-tram':'artistic correction','courier':'requires regeneration'}.get(name,'requires optimization')
 item=assets.setdefault(name,dict(id=name,reference=None,status=status,license='unverified',validation='metadata only',lods={}))
 item['lods'][lod]=dict(source=p.relative_to(root).as_posix(),sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),
  dimensionsPerPrimitive=list(map(size,prims)),materials=[m.get('name') for m in j.get('materials',[])],
  triangles=sum(acc(q.get('indices',q['attributes']['POSITION']))['count']//3 for q in prims if q.get('mode',4)==4),
  transforms=[{k:n[k] for k in ('translation','rotation','scale','matrix') if k in n} for n in j['nodes'] if 'mesh' in n])
for k in ['vintage-tram','gauntlet-glove','gauntlet-cuff','gauntlet-launcher','gauntlet-linkage']:
 assets.setdefault(k,dict(id=k,status='missing from Prepared',reference='environment/tram.png' if k=='vintage-tram' else 'gameplay/elastic_gauntlet.png'))
Path('output/blend-fix/assets.json').write_text(json.dumps(assets,indent=2))
print(len(assets),sum(len(a.get('lods',{})) for a in assets.values()))
