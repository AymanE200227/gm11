import bpy,bmesh,math,subprocess
from pathlib import Path
from mathutils import Vector
out=Path(__file__).resolve().parents[1]/'output/emerald-v2'
assert bpy.app.background
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.fps=30
bpy.ops.import_scene.gltf(filepath=str(out/'motion.glb'))
r,=[o for o in s.objects if o.type=='ARMATURE']
m,=[o for o in s.objects if o.type=='MESH' and o.find_armature()==r]
print('actions',[(a.name,list(a.frame_range)) for a in bpy.data.actions],flush=True)
ad=r.animation_data
for tr in ad.nla_tracks:tr.mute=True
ad.action=None
def select(o):
 bpy.ops.object.select_all(action='DESELECT')
 o.select_set(True)
 bpy.context.view_layer.objects.active=o
select(r)
bpy.ops.object.mode_set(mode='EDIT')
joints=[]
for side in ['Left','Right']:
 for joint in ['Leg','ForeArm','Foot','Hand']:
  b=r.data.edit_bones[side+joint]
  p=b.head.copy()
  axis=(b.tail-p).normalized()
  pts=[v.co for v in m.data.vertices if (v.co-p).length<.115 and abs((v.co-p).dot(axis))<.018]
  assert len(pts)>10
  mid=sum(pts,Vector())/len(pts)
  shift=mid-p
  shift-=axis*shift.dot(axis)
  shift=shift.normalized()*min(.009,shift.length*.5)
  print(b.name,len(pts),shift,flush=True)
  b.translate(shift)
  if joint in ('Leg','ForeArm'):joints.append((b.head.copy(),axis))
bpy.ops.object.mode_set(mode='OBJECT')
select(m)
bm=bmesh.new()
bm.from_mesh(m.data)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1e-6)
bmesh.ops.join_triangles(bm,faces=list(bm.faces),angle_face_threshold=.5,angle_shape_threshold=.8,cmp_uvs=True)
for p,axis in joints:
 for offset in (-.027,0,.027):
  fs=[f for f in bm.faces if (f.calc_center_median()-p).length<.135]
  geom=set(fs)
  for f in fs:geom.update(f.edges);geom.update(f.verts)
  bmesh.ops.bisect_plane(bm,geom=list(geom),dist=.0001,plane_co=p+axis*offset,plane_no=axis)
for v in bm.verts:v.select=any((v.co-p).length<.10 for p,_ in joints)
print('faces',len(bm.faces),'quads',sum(len(f.verts)==4 for f in bm.faces),flush=True)
bm.to_mesh(m.data)
bm.free()
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
m.data.use_paint_mask_vertex=True
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=.35,repeat=2)
m.data.use_paint_mask_vertex=False
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
assert all(len(v.groups)<=4 and abs(sum(g.weight for g in v.groups)-1)<.001 for v in m.data.vertices)
for a in bpy.data.actions:a.use_fake_user=True
r.show_in_front=True
r.data.display_type='STICK'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'athlete.blend'))
bpy.ops.object.camera_add()
cam=s.camera=bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=2.75
cam.rotation_euler=(1.46,0,1.05)
s.render.engine='BLENDER_WORKBENCH'
s.render.resolution_x=s.render.resolution_y=512
s.render.resolution_percentage=100
s.display.shading.color_type='TEXTURE'
s.view_settings.view_transform='Standard'
s.world=bpy.data.worlds.new('Studio')
s.world.color=(.12,.16,.19)
s.display.shading.background_type='WORLD'
s.display.render_aa='FXAA'
for a in bpy.data.actions:
 name=a.name.split('_')[0]
 ad.action=a
 ad.action_slot=a.slots[0]
 folder=out/name
 folder.mkdir(exist_ok=True)
 for i in range(int(a.frame_range.y)+1):
  s.frame_set(i)
  hip=r.matrix_world@r.pose.bones['Hips'].head
  cam.location=Vector((hip.x,hip.y,0))+cam.rotation_euler.to_matrix()@Vector((0,0,5))
  s.render.filepath=str(folder/f'{i:04}.png')
  bpy.ops.render.render(write_still=True)
 subprocess.run([str(next((out/'lib/imageio_ffmpeg/binaries').glob('*.exe'))),'-loglevel','error','-y','-framerate','30','-i',str(folder/'%04d.png'),'-pix_fmt','yuv420p','-crf','16',str(out/(name+'.mp4'))],check=True)
