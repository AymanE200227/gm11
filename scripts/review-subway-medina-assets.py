"""Multi-angle asset review using the installed Blender QA skill."""
from pathlib import Path
import sys
import bpy
import inspect
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"reference/el4cteo-blender-skills/skills/blender-asset-qa/scripts"))
import review_shots
review_source=inspect.getsource(review_shots.run).replace('"wire": "OBJECT"','"wire": "OBJECT", "vertex": "VERTEX"')
review_scope=dict(review_shots.__dict__)
exec(review_source,review_scope)
bpy.ops.wm.open_mainfile(filepath=str(ROOT/"reference/artwork/medina/courier.blend"))
meshes=[]
for obj in bpy.context.scene.objects:
    if obj.type!="MESH" or not any(mod.type=="ARMATURE" for mod in obj.modifiers):
        continue
    meshes.append(obj.name)
    for material in obj.data.materials:
        for node in material.node_tree.nodes:
            if node.type=="BSDF_PRINCIPLED":
                material.diffuse_color=node.inputs["Base Color"].default_value
result=review_scope['run'](objects=meshes,out=str(ROOT/"output/playwright/medina-courier-turnaround.png"),
    views=["front","back","right","three_quarter"],mode="vertex",res=512)
print("MEDINA_REVIEW",result)
