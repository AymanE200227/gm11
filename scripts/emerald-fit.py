"""Run with Blender --background --factory-startup."""
import bpy, math
from pathlib import Path
from mathutils import Vector, Matrix
assert bpy.app.background and not bpy.data.filepath
out=Path(__file__).resolve().parents[1]/'output/runner-review/emeraldRig'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out.with_suffix('.glb')))
s=bpy.context.scene
rig,=[o for o in s.objects if o.type=='ARMATURE']
mesh,=[o for o in s.objects if o.type=='MESH' and o.find_armature()==rig]
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True)
bpy.context.view_layer.objects.active=mesh
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
assert all(len(v.groups)<=4 and abs(sum(g.weight for g in v.groups)-1)<.0001 for v in mesh.data.vertices)
rig.show_in_front=True
rig.data.display_type='STICK'
rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'review.glb'),use_selection=True,export_animations=False)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'review.blend'))
def flex(name,degrees):
    b=rig.pose.bones[name]
    axis=(rig.matrix_world @ b.bone.matrix_local).to_3x3().inverted() @ Vector((1,0,0))
    b.rotation_mode='QUATERNION'
    b.rotation_quaternion=Matrix.Rotation(math.radians(degrees),4,axis).to_quaternion()
for name,angle in [('LeftUpLeg',-75),('LeftLeg',110),('RightUpLeg',23),('RightLeg',40),('RightArm',-28),('RightForeArm',-90),('LeftArm',30),('LeftForeArm',-85)]:
    flex(name,angle)
bpy.context.view_layer.update()
bounds=[mesh.matrix_world @ Vector(v) for v in mesh.bound_box]
center=sum(bounds,Vector())/8
bpy.ops.object.camera_add()
cam=s.camera=bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=mesh.dimensions.z*1.35
s.render.engine='BLENDER_WORKBENCH'
s.render.resolution_x=s.render.resolution_y=950
s.render.resolution_percentage=100
s.display.shading.color_type='TEXTURE'
s.view_settings.view_transform='Standard'
for name,angle in [('flex',1.15),('bend',-1.35)]:
    cam.rotation_euler=(math.pi/2,0,angle)
    cam.location=center+cam.rotation_euler.to_matrix() @ Vector((0,0,5))
    s.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
