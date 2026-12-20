from pathlib import Path
import struct,json
out=Path(__file__).resolve().parents[1]/'output/emerald-v2'
def read(p):
 b=p.read_bytes()
 n=struct.unpack_from('<I',b,12)[0]
 return json.loads(b[20:20+n]),b[28+n:]
j,buf=read(out.parent/'runner-review/emeraldRig.glb')
nodes={n['name']:i for i,n in enumerate(j['nodes']) if 'name' in n}
j['animations']=[]
for i,name in enumerate('Run Sprint Jump Slide Throw Recovery'.split()):
 a,b=read(out/f'{i}.glb')
 anim=a['animations'][0]
 anim['name']=name
 for c in anim['channels']:
  t=c['target']
  t['node']=nodes[a['nodes'][t['node']]['name']]
 for s in anim['samplers']:
  for k in ('input','output'):s[k]+=len(j['accessors'])
 for x in a['accessors']:x['bufferView']+=len(j['bufferViews'])
 for v in a['bufferViews']:v['byteOffset']=v.get('byteOffset',0)+len(buf)
 buf+=b
 for k in ('accessors','bufferViews'):j[k]+=a[k]
 j['animations'].append(anim)
j['buffers'][0]['byteLength']=len(buf)
h=json.dumps(j).encode()
h+=b' '*(-len(h)%4)
(out/'motion.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(buf)+len(h)+28,len(h),b'JSON')+h+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
