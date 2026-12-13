"""Inspect complete Hyper3D GLBs and render them with reproducible neutral lighting."""
import json
import math
from pathlib import Path
import sys
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'reference/hyper3d-user-map-20261114'
OUT = ROOT / 'output/hyper3d-map-20261114'
jobs = json.loads((OUT / 'generation-jobs.json').read_text())
selected = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for job in jobs:
    key, asset_id = job['key'], job['generation_id']
    if selected and key not in selected:
        continue
    source = SOURCE / asset_id / 'model.glb'
    if not source.exists():
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    bpy.context.view_layer.update()
    objects = [ob for ob in bpy.context.scene.objects if ob.type == 'MESH']
    points = [ob.matrix_world @ Vector(p) for ob in objects for p in ob.bound_box]
    lo = Vector([min(p[i] for p in points) for i in range(3)])
    hi = Vector([max(p[i] for p in points) for i in range(3)])
    size, center = hi-lo, (hi+lo)/2
    report = {
        'key': key, 'generation_id': asset_id, 'sourceBytes': source.stat().st_size,
        'objects': len(objects), 'triangles': sum(len(p.vertices)-2 for ob in objects for p in ob.data.polygons),
        'dimensionsBlender': list(size), 'bounds': [list(lo), list(hi)],
        'materials': [{'name': mat.name, 'textures': [n.image.name for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]}
                      for mat in bpy.data.materials],
        'images': [{'name': im.name, 'size': list(im.size)} for im in bpy.data.images],
        'finiteCoordinates': all(math.isfinite(c) for ob in objects for v in ob.data.vertices for c in v.co),
    }
    (OUT / (key+'-inspection.json')).write_text(json.dumps(report, indent=2))
    print(json.dumps(report), flush=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 760
    scene.render.resolution_y = 760
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    world = bpy.data.worlds.new('Asset review world')
    scene.world = world
    world.node_tree.nodes.get('Background').inputs[0].default_value = (.18,.22,.28,1)
    world.node_tree.nodes.get('Background').inputs[1].default_value = .7
    extent = max(size)
    focus = Vector((center.x, center.y, lo.z+size.z*.46))
    bpy.ops.object.camera_add(location=focus+Vector((extent*.9,-extent*1.7,extent*.65)))
    camera=bpy.context.object
    camera.rotation_euler=(focus-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    camera.data.ortho_scale=extent*1.4
    camera.data.clip_end=extent*30
    scene.camera=camera
    for offset,energy,color in [((-1,-1,2),160,(1,.91,.78)),((1,.3,1),100,(.65,.8,1))]:
        bpy.ops.object.light_add(type='AREA',location=focus+Vector(offset)*extent)
        lamp=bpy.context.object
        lamp.data.energy=extent*extent*energy
        lamp.data.size=extent*1.4
        lamp.data.color=color
        lamp.rotation_euler=(focus-lamp.location).to_track_quat('-Z','Y').to_euler()
    scene.view_settings.view_transform='AgX'
    scene.render.filepath=str(OUT/(key+'-review.png'))
    bpy.ops.render.render(write_still=True)
    print('RENDERED '+key,flush=True)
