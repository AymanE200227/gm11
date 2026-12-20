"""Prepare the LAMA Rodin rig for mobile WebGL and Unity. Keep input immutable."""
from pathlib import Path
import struct,json,sys,io
from PIL import Image
f=Path(sys.argv[1]).read_bytes()
size=struct.unpack_from('<I',f,12)[0]
j=json.loads(f[20:20+size])
buf=f[28+size:]
views=j['bufferViews']
blocks=[buf[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in views]
attrs=j['meshes'][0]['primitives'][0]['attributes']
def view(key): return j['accessors'][attrs[key]]['bufferView']
def data(key,fmt): return struct.iter_unpack(fmt,blocks[view(key)])
indices=bytearray()
weights=bytearray()
for a,b,c,d in zip(data('JOINTS_0','4B'),data('JOINTS_1','4B'),data('WEIGHTS_0','<4f'),data('WEIGHTS_1','<4f'),strict=True):
    top=sorted(zip(c+d,a+b),reverse=True)[:4]
    total=sum(w for w,_ in top)
    assert total>0 and all(k<len(j['skins'][0]['joints']) for _,k in top)
    indices.extend(k for _,k in top)
    weights.extend(struct.pack('<4f',*(w/total for w,_ in top)))
blocks[view('JOINTS_0')]=indices
blocks[view('WEIGHTS_0')]=weights
del attrs['JOINTS_1'],attrs['WEIGHTS_1']
for i,img in enumerate(j['images']):
    k=img['bufferView']
    im=Image.open(io.BytesIO(blocks[k])).convert('RGB')
    dim=1024 if i==1 else 512
    out=io.BytesIO()
    im.resize((dim,dim),Image.Resampling.LANCZOS).save(out,format='JPEG',quality=91,optimize=True)
    img['mimeType']='image/jpeg'
    blocks[k]=out.getvalue()
for a in j['animations']:
    ch=next(ch for ch in a['channels'] if ch['target']==dict(node=51,path='translation'))
    ac=j['accessors'][a['samplers'][ch['sampler']]['output']]
    key=ac['bufferView']
    v=list(struct.iter_unpack('<3f',blocks[key]))
    print(a['name'],v[0],v[-1],min(y for _,y,_ in v),max(y for _,y,_ in v))
    blocks[key]=b''.join(struct.pack('<3f',v[0][0],y,v[0][2]) for x,y,z in v)
    ac.pop('min',None)
    ac.pop('max',None)
b=bytearray()
for v,block in zip(views,blocks):
    v.update(byteOffset=len(b),byteLength=len(block))
    b.extend(block)
    b.extend(bytes(-len(b)%4))
j['buffers'][0]['byteLength']=len(b)
s=json.dumps(j,separators=(',',':')).encode()
s+=b' '*(-len(s)%4)
Path(sys.argv[2]).write_bytes(struct.pack('<4s4I',b'glTF',2,len(s)+len(b)+28,len(s),0x4e4f534a)+s+struct.pack('<I4s',len(b),b'BIN\0')+b)
