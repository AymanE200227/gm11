"""Fold additional Rodin influence sets before the original Kasbah exporter."""
import json, struct, subprocess, sys, tempfile
from pathlib import Path

base = Path(__file__).resolve().parents[1]
out = base / 'output/riad'
for key in ('blue', 'yellow', 'guard'):
    src = out / (key + '.glb')
    raw = src.read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    binary = bytearray(raw[28+size:])
    attrs = doc['meshes'][0]['primitives'][0]['attributes']
    sets = sum(k.startswith('JOINTS_') for k in attrs)
    def stream(name, fmt):
        ac = doc['accessors'][attrs[name]]
        view = doc['bufferViews'][ac['bufferView']]
        assert ac['type'] == 'VEC4' and ac['componentType'] == (5121 if fmt == 'B' else 5126)
        assert not view.get('byteStride') and not ac.get('byteOffset')
        return memoryview(binary)[view['byteOffset']:view['byteOffset']+view['byteLength']].cast(fmt)
    joints = [stream('JOINTS_'+str(i), 'B') for i in range(sets)]
    weights = [stream('WEIGHTS_'+str(i), 'f') for i in range(sets)]
    assert sets >= 2
    for i in range(0, len(joints[0]), 4):
        ordered = sorted(((w[k], j[k]) for j,w in zip(joints,weights) for k in range(i,i+4)), reverse=True)
        for k,(w,j) in enumerate(ordered[:8]):
            weights[k//4][i+k%4] = w
            joints[k//4][i+k%4] = j
    for i in range(2,sets):
        del attrs['JOINTS_'+str(i)],attrs['WEIGHTS_'+str(i)]
    data = json.dumps(doc,separators=(',',':')).encode()
    data += b' '*(-len(data)%4)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        reduced = Path(tmp)/'reduced.glb'
        reduced.write_bytes(struct.pack('<4s4I',b'glTF',2,len(data)+len(binary)+28,len(data),0x4e4f534a)+data+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
        subprocess.run([sys.executable,base/'scripts/prepare-kasbah.py',reduced,out/(key+'-runtime.glb')],check=True)
