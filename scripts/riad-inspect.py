"""Isolated Blender 5.1 inspection and rigid asset preparation."""
import bpy, bmesh, sys, json, math
from pathlib import Path
from mathutils import Vector
assert bpy.app.background
out=Path(__file__).resolve().parents[1]/'output/riad'
for key in sys.argv[sys.argv.index('--')+1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(out/(key+'.glb')))
    s=bpy.context.scene
    meshes=[o for o in s.objects if o.type=='MESH']
    stats=[]
    for o in meshes:
        bm=bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
        bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.000001)
        stats.append(dict(uv=bool(o.data.uv_layers),openEdges=sum(not e.is_manifold for e in bm.edges),faces=len(bm.faces)))
        if not o.find_armature():
            bm.to_mesh(o.data)
        bm.free()
    pts=[o.matrix_world@Vector(x) for o in meshes for x in o.bound_box]
    lo,hi=[Vector([fn(x[i] for x in pts) for i in range(3)]) for fn in (min,max)]
    mid=(lo+hi)/2
    (out/(key+'.json')).write_text(json.dumps(dict(meshes=stats,dimensions=list(hi-lo),center=list(mid))))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(key+'.blend')))
    if not any(o.find_armature() for o in meshes):
        bpy.ops.export_scene.gltf(filepath=str(out/(key+'-clean.glb')),export_animations=False)
    bpy.ops.object.camera_add()
    cam=s.camera=bpy.context.object
    cam.data.type='ORTHO'
    cam.data.ortho_scale=max(hi-lo)*1.26
    s.render.engine='BLENDER_WORKBENCH'
    s.render.resolution_x=s.render.resolution_y=480
    s.render.resolution_percentage=100
    s.display.shading.color_type='TEXTURE'
    s.view_settings.view_transform='Standard'
    for name,angle in [('front',0),('quarter',.67),('side',math.pi/2)]:
        cam.rotation_euler=(1.45,0,angle)
        cam.location=mid+cam.rotation_euler.to_matrix()@Vector((0,0,6))
        s.render.filepath=str(out/(key+'-'+name+'.png'))
        bpy.ops.render.render(write_still=True)
