import bpy,numpy as np,subprocess,json,math
from pathlib import Path
from mathutils import Vector
assert bpy.app.background
src=Path(bpy.data.filepath).parent
out=src.parent/'ground-final'
out.mkdir(exist_ok=True)
s=bpy.context.scene
m=next(o for o in s.objects if o.type=='MESH')
r=m.find_armature()
ad=r.animation_data
hip=r.pose.bones['Hips']
def action(a):
 ad.action=a
 ad.action_slot=a.slots[0]
def coords():
 me=m.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
 v=np.empty(len(me.vertices)*3,'f')
 me.vertices.foreach_get('co',v)
 return v.reshape(-1,3)
# Relax local compression while retaining rest shape and UVs.
mod=m.modifiers.new('Joint relaxation','CORRECTIVE_SMOOTH')
mod.factor=.38
mod.iterations=3
mod.use_pin_boundary=True
g=m.vertex_groups.new(name='BendMask')
for v in m.data.vertices:
 d=min((v.co-r.data.bones[side+k].head_local).length for side in ('Left','Right') for k in ('Arm','ForeArm','Leg','UpLeg'))
 if d<.15:g.add([v.index],min(1,(.15-d)/.065),'REPLACE')
mod.vertex_group=g.name
feet=[np.array([v.index for v in m.data.vertices if v.co.z<-.83 and v.co.x*sign>0]) for sign in (1,-1)]
feet=np.array([np.pad(f,(0,max(map(len,feet))-len(f)),mode='edge') for f in feet])
report={}
for a in list(bpy.data.actions):
 action(a)
 N=int(a.frame_range.y)+1
 vs=[]; low=[]; bases=[]
 for i in range(N):
  s.frame_set(i)
  v=coords()
  low.append(v[:,2].min())
  vs.append(v[feet])
  bases.append(hip.location.copy())
 vs=np.array(vs)
 z=vs[:,:,:,2].min(axis=2)
 floor=-.96
 gap=floor-np.array(low)
 lift=np.maximum(gap,np.minimum(0,gap)*np.clip(1+gap/.07,0,1))
 vs[:,:,:,2]+=lift[:,None,None]
 z=vs[:,:,:,2].min(axis=2)
 delta=np.zeros((N,3))
 contact=[]
 for i in range(1,N):
  if a.name=='Slide' and 5<=i<=31:continue
  samples=[]
  for j in range(2):
   h=max(z[i,j],z[i-1,j])
   if h>floor+.065:continue
   mask=(vs[i,j,:,2]<z[i,j]+.018)&(vs[i-1,j,:,2]<z[i-1,j]+.018)
   if mask.any():samples.append(np.median(vs[i-1,j,mask,:2]-vs[i,j,mask,:2],axis=0))
  if samples:
   delta[i,:2]=np.mean(samples,axis=0)
   contact.append(i)
 if a.name=='Sprint':
  delta[:,1]=np.interp(range(N),contact,delta[contact,1])
 shift=delta.cumsum(axis=0)
 gap=floor-np.array(low)
 shift[:,2]=np.maximum(gap,np.minimum(0,gap)*np.clip(1+gap/.07,0,1))
 report[a.name]=[len(contact),float(np.linalg.norm(delta[contact,:2],axis=1).mean()),float(np.max(abs(shift[:,2])))]
 inv=hip.bone.matrix_local.to_3x3().inverted()
 for i in range(N):
  hip.location=bases[i]+inv@Vector(shift[i])
  hip.keyframe_insert('location',frame=i)
 print(a.name,report[a.name],flush=True)
(out/'contact.json').write_text(json.dumps(report))
# Match left-foot strike between moving clips, overlapping five frames.
def sample(name,start,end):
 action(bpy.data.actions[name])
 poses=[]
 for i in range(start,end):
  s.frame_set(i)
  poses.append({b.name:b.matrix_basis.copy() for b in r.pose.bones})
 return poses
left=sample('Run',7,23)
right=sample('Sprint',0,20)
offset=left[-4]['Hips'].translation-right[2]['Hips'].translation
axis=hip.bone.matrix_local.to_3x3()
world=axis@offset
world.z=0
for pose in right:pose['Hips'].translation+=axis.inverted()@world
ad.action=bpy.data.actions.new('RunToSprint')
ad.action.use_fake_user=True
for i in range(30):
 t=max(0,min(1,(i-10)/5))
 t=t*t*(3-2*t)
 for b in r.pose.bones:
  b.matrix_basis=left[min(i,15)][b.name].lerp(right[max(i-10,0)][b.name],t)
  for prop in ('location','rotation_quaternion'):b.keyframe_insert(prop,frame=i)
action(bpy.data.actions['Run'])
s.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'ground.blend'))
bpy.ops.object.camera_add()
cam=s.camera=bpy.context.object
cam.data.type='ORTHO'
cam.rotation_euler=(1.38,0,1.45)
s.render.engine='BLENDER_WORKBENCH'
s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=1280,480,100
s.display.shading.color_type='MATERIAL'
s.view_settings.view_transform='Standard'
s.world=bpy.data.worlds.new('Studio')
s.world.color=(.12,.16,.19)
s.display.shading.background_type='WORLD'
s.display.render_aa='FXAA'
bpy.ops.mesh.primitive_grid_add(x_subdivisions=48,y_subdivisions=48,size=24,location=(0,-6,-.96))
grid=bpy.context.object
for color in ((.25,.32,.34,1),(.34,.43,.46,1)):
 mat=bpy.data.materials.new('Tile')
 mat.diffuse_color=color
 grid.data.materials.append(mat)
for f in grid.data.polygons:f.material_index=(math.floor(f.center.x*2)+math.floor(f.center.y*2))%2
s.display.shading.color_type='TEXTURE'
for a in bpy.data.actions:
 action(a)
 folder=out/a.name
 folder.mkdir(exist_ok=True)
 frames=range(int(a.frame_range.y)+1)
 ys=[]
 for i in frames:
  s.frame_set(i)
  ys.append(hip.head.y)
 cam.data.ortho_scale=max(7.6,max(ys)-min(ys)+2.9)
 cam.location=Vector((0,(min(ys)+max(ys))/2,0))+cam.rotation_euler.to_matrix()@Vector((0,0,25))
 for i in frames:
  s.frame_set(i)
  s.render.filepath=str(folder/f'{i:04}.png')
  bpy.ops.render.render(write_still=True)
 subprocess.run([str(next((src/'lib/imageio_ffmpeg/binaries').glob('*.exe'))),'-loglevel','error','-y','-framerate','30','-i',str(folder/'%04d.png'),'-pix_fmt','yuv420p','-crf','16',str(out/(a.name+'.mp4'))],check=True)

