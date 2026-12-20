import bpy,json,hashlib
from pathlib import Path
from mathutils import Matrix
assert bpy.app.background
src=Path(bpy.data.filepath)
out=src.parent/'modules'
out.mkdir(exist_ok=True)
layout=dict(master=hashlib.sha256(src.read_bytes()).hexdigest(),objects=[],assets={})
for o in list(bpy.context.scene.objects):
    if o.type!='EMPTY' or not any(c.type=='MESH' for c in o.children):continue
    key=o.name.split('.')[0]
    layout['objects'].append(dict(id=key,xyz=list(o.location),yaw=o.rotation_euler.z,scale=list(o.scale)))
    if key in layout['assets']:continue
    mat=o.matrix_world.copy()
    bpy.ops.object.select_all(action='DESELECT')
    o.matrix_world=Matrix.Identity(4)
    o.select_set(True)
    for child in o.children:child.select_set(True)
    bpy.context.view_layer.update()
    path=out/(key+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_animations=False,export_image_format='JPEG',export_jpeg_quality=86)
    o.matrix_world=mat
    bpy.context.view_layer.update()
    layout['assets'][key]=dict(hash=hashlib.sha256(path.read_bytes()).hexdigest(),materials=[slot.name for c in o.children for slot in c.material_slots])
(out/'layout.json').write_text(json.dumps(layout,indent=2))
