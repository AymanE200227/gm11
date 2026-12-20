import bpy,bmesh
from pathlib import Path
p=Path(bpy.data.filepath).parent
m=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bm=bmesh.new()
bm.from_mesh(m.data)
print('audit',sum(not e.is_manifold for e in bm.edges),sum(f.calc_area()<1e-12 for f in bm.faces))
r=m.find_armature()
r.animation_data.action=bpy.data.actions['Run']
r.animation_data.action_slot=r.animation_data.action.slots[0]
bpy.ops.export_scene.gltf(filepath=str(p/'emerald.glb'),export_animation_mode='ACTIONS',export_frame_range=False,export_force_sampling=True)
