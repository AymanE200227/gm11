import bpy,math
from pathlib import Path
from mathutils import Vector
assert bpy.app.background
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
base=Path.home()/'OneDrive/Desktop/endless morccan rabat city runner/Prepared'
out=Path(__file__).resolve().parents[1]/'output/street'
out.mkdir(exist_ok=True)
assets={}
def put(name,x,y,h,angle=0,z=0):
 if name not in assets:
  path=next(base.rglob(name+'-lod1.glb'))
  bpy.ops.import_scene.gltf(filepath=str(path))
  parts=[o for o in bpy.context.selected_objects if o.type=='MESH']
  pts=[o.matrix_world@Vector(p) for o in parts for p in o.bound_box]
  lo,hi=[Vector([fn(p[i] for p in pts) for i in range(3)]) for fn in (min,max)]
  print(name,hi-lo,flush=True)
  assets[name]=[(o.data,o.matrix_world.copy()) for o in parts],Vector(((hi.x+lo.x)/2,(hi.y+lo.y)/2,lo.z)),hi.z-lo.z
  for o in parts:bpy.data.objects.remove(o,do_unlink=True)
 parts,c,height=assets[name]
 parent=bpy.data.objects.new(name,None)
 s.collection.objects.link(parent)
 parent.location=(x,y,z)
 parent.scale=(h/height,)*3
 parent.rotation_euler.z=math.radians(angle)
 for data,matrix in parts:
  o=bpy.data.objects.new(name,data)
  s.collection.objects.link(o)
  o.parent=parent
  o.matrix_local=matrix
  o.location-=c
for sign in [-1,1]:
 for i,n in enumerate(['medina-shopfront','medina-corner','balcony-apartments','medina-shopfront','medina-corner']):
  put(n,sign*(6 if n=='medina-shopfront' else 8.5),3+9*i+(sign+1)*2,9 if i==2 else 7,(-90 if n=='medina-shopfront' else 90)*sign)
 for y in [6,19,33]:put('date-palm',sign*4.7,y+sign,7+.05*y)
put('hassan-tower',3,72,17)
put('rabat-tram',2.8,26,3.3)
put('souk-cart',-4,7,1.8)
put('market-stall',-4.6,14,2.7)
put('scooter',4,3,1.4)
put('arched-door',-5,2,3.8,90)
put('lantern',-4.6,2,1,0,3.6)
put('zellige-arch',-6,23,7,90)
put('medina-corner',-4,48,10)
put('balcony-apartments',7,49,12)
put('flag',-4,15,2,0,4)
for i in range(9):put('coin',-.7,3+i*1.1,.37,30,.8)
put('crate',-2,9,1)
bpy.ops.mesh.primitive_plane_add(size=120)
floor=bpy.context.object
mat=bpy.data.materials.new('Paving')
mat.diffuse_color=(.54,.39,.28,1)
floor.data.materials.append(mat)
bpy.ops.object.camera_add(location=(0,-6,2.6))
cam=s.camera=bpy.context.object
cam.rotation_euler=(1.38,0,0)
cam.data.lens=25
s.render.engine='BLENDER_WORKBENCH'
s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=540,960,100
s.display.shading.color_type='TEXTURE'
s.display.shading.show_cavity=True
s.display.shading.show_shadows=True
s.world=bpy.data.worlds.new('Sky')
s.world.color=(.19,.57,1)
s.display.shading.background_type='WORLD'
s.view_settings.view_transform='Standard'
s.render.engine='CYCLES'
s.cycles.samples=5
s.cycles.max_bounces=3
s.cycles.use_denoising=True
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world.use_nodes=True
bg=s.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.15,.52,1,1)
bg.inputs[1].default_value=1.25
bpy.ops.object.light_add(type='SUN',location=(0,0,15),rotation=(.55,-.45,.2))
sun=bpy.context.object.data
sun.energy=6
sun.color=(1,.77,.54)
sun.angle=.09
mat.use_nodes=True
nt=mat.node_tree
brick=nt.nodes.new('ShaderNodeTexBrick')
for key,val in [('Color1',(.48,.29,.19,1)),('Color2',(.24,.15,.10,1)),('Mortar',(.13,.08,.05,1)),('Mortar Size',.009),('Mortar Smooth',.9),('Scale',1.0),('Brick Width',.48),('Row Height',.26)]:
 brick.inputs[key].default_value=val
nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'],brick.inputs[0])
bs=nt.nodes.get('Principled BSDF')
nt.links.new(brick.outputs[0],bs.inputs['Base Color'])
bump=nt.nodes.new('ShaderNodeBump')
bump.inputs['Distance'].default_value=.012
bump.invert=True
nt.links.new(brick.outputs[1],bump.inputs['Height'])
nt.links.new(bump.outputs[0],bs.inputs['Normal'])
for x in (2.05,3.55):
 curve=bpy.data.curves.new('Tram track','CURVE')
 curve.dimensions='3D'
 curve.bevel_depth=.037
 line=curve.splines.new('POLY')
 line.points.add(1)
 line.points[0].co=(x,-7,0,1)
 line.points[1].co=(x,51,0,1)
 rail=bpy.data.materials.new('Steel')
 rail.diffuse_color=(.11,.095,.08,1)
 curve.materials.append(rail)
 s.collection.objects.link(bpy.data.objects.new('Rail',curve))
s.render.filepath=str(out/'daylight.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'daylight.blend'))
bpy.ops.render.render(write_still=True)
