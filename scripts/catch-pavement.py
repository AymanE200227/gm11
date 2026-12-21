"""Author one street bay in metres with baked stone tint, edge bevels and recessed grout."""
import bpy, random
from pathlib import Path
assert bpy.app.background
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(1937)
verts,faces,tints=[],[],[]
# Two weathered limestone courses and a brighter chamfered curb.
for col,(x,w,count) in enumerate([(-.85,.22,13),(-.32,.84,11),(.53,.85,11)]):
    for j in range(count):
        y=7.25*((j+.5)/count-.5)
        h=7.25/count
        a,b=w/2-.003,h/2-.003
        k=len(verts)
        top=.151+rng.uniform(-.002,.002)
        v=rng.uniform(.70,.94) if col==0 else rng.uniform(.53,.79)
        for inset,z in [(0,0),(0,top-.012),(.014,top)]:
            for i,l in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                verts.append((x+i*(a-inset),y+l*(b-inset),z))
        for ring,f in [(0,.54),(1,1.03)]:
            for i in range(4):
                u=k+i+ring*4
                t=k+(i+1)%4+ring*4
                faces.append((u,t,t+4,u+4));tints.append(v*f)
        faces.append(tuple(range(k+8,k+12)));tints.append(v)
mesh=bpy.data.meshes.new('Limestone course')
mesh.from_pydata(verts,[],faces);mesh.update()
col=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='CORNER')
for p,v in zip(mesh.polygons,tints):
    for idx in p.loop_indices:
        col.data[idx].color=(v,v*.83,v*.71,1)
obj=bpy.data.objects.new('Riad sidewalk',mesh)
bpy.context.collection.objects.link(obj)
mat=bpy.data.materials.new('Tumbled limestone')
mat.use_nodes=True
nodes=mat.node_tree.nodes
color=nodes.new('ShaderNodeVertexColor');color.layer_name='Tint'
bs=nodes.get('Principled BSDF')
bs.inputs['Roughness'].default_value=.86
mat.node_tree.links.new(color.outputs[0],bs.inputs['Base Color'])
mesh.materials.append(mat)
bpy.context.view_layer.update()
assert abs(obj.dimensions.y-7.244)<.001
bpy.ops.export_scene.gltf(filepath=str(root/'output/riad/sidewalk-clean.glb'),export_format='GLB')
print('Sidewalk metres',tuple(obj.dimensions))
