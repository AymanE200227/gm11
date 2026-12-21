"""Separate the actual trunk from both floating planter islands."""
import bpy, bmesh
from pathlib import Path
from mathutils import Vector
assert bpy.app.background
root = Path(__file__).resolve().parents[1] / 'output'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'riad/palm-hi.glb'))
tree, = [o for o in bpy.context.scene.objects if o.type=='MESH']
world = tree.matrix_world.copy()
bm = bmesh.new()
bm.from_mesh(tree.data)
bm.transform(world)
bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=Vector((0,0,2.22)),plane_no=Vector((0,0,1)),clear_inner=True,dist=.00001)
bottom = [v for v in bm.verts if v.co.z<2.23]
assert bottom and len(bm.faces)>500
center = sum((v.co for v in bottom),Vector())/len(bottom)
bmesh.ops.translate(bm,verts=list(bm.verts),vec=-center)
# Keep the UVs on the bark. The source was sculpted for a planter, not a tall street palm.
# Taper the trunk, preserve the crown silhouette, and retain a slight natural lean.
for v in bm.verts:
    u = max(0.,min(1.,(v.co.z-2.05)/.95))
    radial = .37 + .43*u*u*(3.-2.*u)
    v.co.x *= radial
    v.co.y *= radial
    v.co.z += .56 * min(1.,v.co.z/2.)
bm.normal_update()
bm.to_mesh(tree.data)
bm.free()
tree.parent=None
tree.matrix_world=world.__class__.Identity(4)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(root/'riad/date-palm-clean.glb'),export_format='GLB')
