"""Run the cloned Blender asset and rig QA on the authored runtime GLBs."""
import json
import sys
from pathlib import Path
import bpy
import inspect
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
SKILLS=ROOT/"reference/el4cteo-blender-skills/skills"
sys.path.insert(0,str(SKILLS/"blender-asset-qa/scripts"))
sys.path.insert(0,str(SKILLS/"blender-character-rigging/scripts"))
import qa_check
import rig_check

# Blender 5.2 collection slices do not accept a step. Preserve the upstream
# sampling/checks and only materialize its sampled vertex collection as a list.
rig_source=inspect.getsource(rig_check.run)
legacy_slice='verts[:: max(1, len(verts) // 2000)]'
if legacy_slice in rig_source:
    scope=dict(rig_check.__dict__)
    exec(rig_source.replace(legacy_slice,'list(verts)[:: max(1, len(verts) // 2000)]'),scope)
    rig_check.run=scope['run']

report={}
original_point_check=qa_check._point_in_tri
locations=Counter()
def trace_point(*args):
    result=original_point_check(*args)
    if result:
        state=inspect.currentframe().f_back.f_locals
        if state.get("d",0)>.999 and "tri_meta" in state:
            names=state["obs"]
            meta=state["tri_meta"]
            pair=tuple(sorted([names[meta[state["ti"]][0]].name,names[meta[state["tj"]][0]].name]))
            point=tuple(round(float(value),2) for value in args[0])
            locations[(pair,point)]+=1
    return result
qa_check._point_in_tri=trace_point
targets=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else sorted(path.stem for path in (ROOT/"web/games/subway-surfers-clone/assets/medina").glob("*.glb"))
for asset in targets:
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj,do_unlink=True)
    path=ROOT/"web/games/subway-surfers-clone/assets/medina"/(asset+".glb")
    bpy.ops.import_scene.gltf(filepath=str(path))
    meshes=[obj.name for obj in bpy.context.scene.objects if obj.type=="MESH" and
        (asset!="courier" or any(mod.type=="ARMATURE" for mod in obj.modifiers))]
    locations.clear()
    result=qa_check.run(objects=meshes,profile="game")
    result["coplanar_samples"]=[{"pair":key[0],"point":key[1],"hits":count} for key,count in locations.most_common(100)]
    result["material_names"]={name:[mat.name for mat in bpy.data.objects[name].data.materials] for name in meshes}
    report[asset]=result
    (ROOT/"output/medina-native-qa.json").write_text(json.dumps(report,indent=2,default=str))
    if asset=="courier":
        rig=next(obj for obj in bpy.context.scene.objects if obj.type=="ARMATURE")
        result["rig"]=rig_check.run(armature=rig.name,meshes=meshes,profile="game")
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"reference/artwork/medina/courier.blend"))
    report[asset]=result
    (ROOT/"output/medina-native-qa.json").write_text(json.dumps(report,indent=2,default=str))
    print("MEDINA_QA "+json.dumps({"asset":asset,"pass":result.get("pass"),"errors":len(result.get("errors",[])),"warnings":len(result.get("warnings",[]))}),flush=True)
