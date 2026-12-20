import bpy,numpy as np,subprocess,json,math
from pathlib import Path
from mathutils import Vector
assert bpy.app.background
src=Path(bpy.data.filepath).parent
out=src.parent/'ground'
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

 report[a.name]={}
 for j,side in enumerate(('left','right')):
  rows=[]
  for i in range(1,N):
   if a.name=='Slide' and 5<=i<=31:continue
   if max(z[i,j],z[i-1,j])>floor+.025:continue
   mask=(vs[i,j,:,2]<floor+.028)&(vs[i-1,j,:,2]<floor+.028)
   if mask.sum()<3:continue
   speed=np.linalg.norm(vs[i,j,mask,:2]-vs[i-1,j,mask,:2],axis=1)
   rows.append((i,float(np.percentile(speed,90))))
  report[a.name][side]=dict(count=len(rows),worst=max(rows,key=lambda row:row[1],default=None))
(src/'feet.json').write_text(json.dumps(report,indent=2))
