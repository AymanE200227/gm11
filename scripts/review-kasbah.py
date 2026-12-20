"""Run in a disposable Blender background process with factory startup."""
import sys, bmesh, bpy, json, hashlib
from pathlib import Path
from math import pi
from mathutils import Vector
root = Path(__file__).resolve().parents[1]
src = root / "web/games/subway-runner/assets/kasbah.glb"
out = root / "output/runner-review"
if "--" in sys.argv:
    src = Path(sys.argv[sys.argv.index("--")+1]).resolve(strict=True)
    out = out / src.stem
out.mkdir(parents=True, exist_ok=True)
if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Use a fresh background process")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
s = bpy.context.scene
rig = next((o for o in s.objects if o.type == 'ARMATURE'), None)
if rig: rig.data.pose_position = 'REST'
bpy.context.view_layer.update()
meshes = [o for o in s.objects if o.type == 'MESH' and o.find_armature() == rig]
assert meshes, 'No bound meshes'
stats = []
for o in meshes:
    if not rig:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
        stats.append(dict(mesh=o.name, welded_vertices=len(bm.verts),
                          nonmanifold=sum(not e.is_manifold for e in bm.edges),
                          degenerate=sum(f.calc_area()<1e-12 for f in bm.faces)))
        bm.free()
        continue
    ids = {g.index for g in o.vertex_groups if g.name in rig.data.bones}
    weights = [[g.weight for g in v.groups if g.group in ids and g.weight>0] for v in o.data.vertices]
    stats.append(dict(mesh=o.name, vertices=len(weights), badTotals=sum(abs(sum(w)-1)>.001 for w in weights),
                      overFour=sum(len(w)>4 for w in weights), rigid=sum(len(w)==1 for w in weights),
                      faces=len(o.data.polygons), quads=sum(len(f.vertices)==4 for f in o.data.polygons)))
report = dict(sha256=hashlib.sha256(src.read_bytes()).hexdigest(), meshes=stats,
              actions=[a.name for a in bpy.data.actions], bones=len(rig.data.bones) if rig else 0)
(out/'audit.json').write_text(json.dumps(report,indent=2))
bounds = [o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
lo,hi = [Vector([fn(v[i] for v in bounds) for i in range(3)]) for fn in (min,max)]
center = (lo+hi)/2
bpy.ops.object.camera_add()
cam = s.camera = bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=max(hi.z-lo.z,(hi.x-lo.x)*1.5)*1.06
s.render.engine='BLENDER_WORKBENCH'
s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=1000,1500,100
s.display.shading.color_type='TEXTURE'
s.render.film_transparent=False
s.world=bpy.data.worlds.new("Studio")
s.world.color=(.14,.17,.21)
s.display.shading.background_type='WORLD'
s.view_settings.view_transform='Standard'
for name,angle in [('front',0),('rear',pi),('side',pi/2),('wire',0)]:
    if name=='wire':
        s.display.shading.color_type='SINGLE'
        for o in meshes:
            mod=o.modifiers.new('Topology','WIREFRAME')
            mod.thickness=cam.data.ortho_scale/3800
            mod.use_even_offset=False
    cam.rotation_euler=(pi/2,0,angle)
    cam.location=center+cam.rotation_euler.to_matrix() @ Vector((0,0,5))
    s.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)

