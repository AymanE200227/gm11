"""Preserve Blender's textured sandstone tint in standard glTF PBR factors.

Blender's MixRGB graph evaluates correctly in the source blend, but the glTF
exporter only exports its image input. The linear tint must also survive as
baseColorFactor. This step preserves the binary geometry/images unchanged.
"""
import json
import struct
from pathlib import Path

COLORS={"plaster":"d79a73","limestone":"f0c991","roseStone":"efae91","ochreStone":"e6a573"}

def finalize(path):
    path=Path(path)
    raw=path.read_bytes()
    magic,version,length=struct.unpack_from("<III",raw)
    assert magic==0x46546c67 and version==2 and length==len(raw)
    chunks=[]
    offset=12
    while offset<len(raw):
        size,kind=struct.unpack_from("<II",raw,offset)
        chunks.append((kind,raw[offset+8:offset+8+size]))
        offset+=8+size
    doc=json.loads(chunks[0][1])
    for mat in doc.get("materials",[]):
        color=COLORS.get(mat.get("name"))
        if not color:
            continue
        rgb=[int(color[i:i+2],16)/255 for i in [0,2,4]]
        factor=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]+[1]
        mat["pbrMetallicRoughness"]["baseColorFactor"]=factor
    data=json.dumps(doc,separators=(",",":")).encode()
    data+=b" "*((-len(data))%4)
    chunks[0]=(chunks[0][0],data)
    body=b"".join(struct.pack("<II",len(data),kind)+data for kind,data in chunks)
    path.write_bytes(struct.pack("<III",magic,version,len(body)+12)+body)

if __name__=="__main__":
    for path in (Path(__file__).resolve().parents[1]/"web/games/subway-surfers-clone/assets/medina").glob("*.glb"):
        finalize(path)
        print("PBR_TINT",path.name)
