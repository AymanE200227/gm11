"""Author and bake the Medina material sources locally with Blender 5.2."""
import json
import os
import sys
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[1]
SKILLS = ROOT / "reference/el4cteo-blender-skills/skills"
sys.path.insert(0, str(SKILLS / "blender-texture-baking/scripts"))
import bake_maps

OUT = ROOT / "web/games/subway-surfers-clone/assets/medina/materials"
OUT.mkdir(parents=True, exist_ok=True)
AUTHOR = ROOT / "reference/artwork/medina"
AUTHOR.mkdir(parents=True, exist_ok=True)

def plane(name, offset):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)], [], [(0,1,2),(0,2,3)])
    uv = mesh.uv_layers.new(name="UVMap")
    coords = [(0,0),(1,0),(1,1),(0,1)]
    for loop in mesh.loops:
        uv.data[loop.index].uv = coords[loop.vertex_index]
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.x = offset
    return obj

def material(name, cloth):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    nodes, links = tree.nodes, tree.links
    shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (.6,.6,.6,1)
    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 145 if cloth else 58
    noise.inputs["Detail"].default_value = 3.2
    noise.inputs["Roughness"].default_value = .72
    links.new(coord.outputs["UV"], noise.inputs["Vector"])
    height = noise.outputs["Fac"]
    if not cloth:
        weather = nodes.new("ShaderNodeTexNoise")
        weather.inputs["Scale"].default_value = 4.2
        weather.inputs["Detail"].default_value = 2
        links.new(coord.outputs["UV"], weather.inputs["Vector"])
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = .18
        ramp.color_ramp.elements[0].color = (.48,.48,.48,1)
        ramp.color_ramp.elements[1].position = .82
        ramp.color_ramp.elements[1].color = (.83,.83,.83,1)
        links.new(weather.outputs["Fac"],ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"],shader.inputs["Base Color"])
    if cloth:
        waves = []
        for axis in ["X","Y"]:
            node = nodes.new("ShaderNodeTexWave")
            node.bands_direction = axis
            node.inputs["Scale"].default_value = 74
            node.inputs["Distortion"].default_value = .35
            links.new(coord.outputs["UV"], node.inputs["Vector"])
            waves.append(node)
        mix = nodes.new("ShaderNodeMath")
        mix.operation = "MULTIPLY"
        links.new(waves[0].outputs["Fac"], mix.inputs[0])
        links.new(waves[1].outputs["Fac"], mix.inputs[1])
        height = mix.outputs[0]
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .65 if cloth else .55
    bump.inputs["Distance"].default_value = .006 if cloth else .023
    links.new(height, bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    rough = nodes.new("ShaderNodeMapRange")
    rough.inputs["From Min"].default_value = 0
    rough.inputs["From Max"].default_value = 1
    rough.inputs["To Min"].default_value = .52 if cloth else .72
    rough.inputs["To Max"].default_value = .78 if cloth else .96
    links.new(noise.outputs["Fac"], rough.inputs["Value"])
    links.new(rough.outputs["Result"], shader.inputs["Roughness"])
    return mat

results = {}
for name, cloth, offset in [("Sandstone",False,0),("WovenSilk",True,3)]:
    obj = plane(name, offset)
    obj.data.materials.append(material(name, cloth))
    results[name] = bake_maps.run(
        low=obj.name, maps=["basecolor","normal","roughness"] if not cloth else ["normal","roughness"], res=512, samples=16,
        margin_px=8, out=str(OUT), pack_orm=False)
bpy.ops.wm.save_as_mainfile(filepath=str(AUTHOR / "medina-surfaces.blend"))
print("MEDINA_BAKE " + json.dumps(results, default=str))
