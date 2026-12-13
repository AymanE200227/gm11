import gzip
import json
import shutil
import struct
import sys
import tempfile
from pathlib import Path

import bpy


args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
source = Path(args[0] if args else "web/games/moroccan-rail-runner/assets/character/medina-runner.glb.gz").resolve()
output = Path(args[1] if len(args) > 1 else "output/medina-runner-lod.glb.gz").resolve()
ratio = float(args[2]) if len(args) > 2 else 0.18
if source == output:
    raise ValueError("Output must not overwrite the source asset.")
if not 0.05 <= ratio < 1:
    raise ValueError("Decimation ratio must be between 0.05 and 1.")

raw = gzip.decompress(source.read_bytes())
if raw[:4] != b"glTF":
    raise RuntimeError("The source is not a GLB file.")
source_json_length = struct.unpack_from("<I", raw, 12)[0]
source_doc = json.loads(raw[20:20 + source_json_length])
expected_animations = {clip["name"] for clip in source_doc.get("animations", [])}
expected_bones = len(source_doc["skins"][0]["joints"])
expected_images = {image["uri"] for image in source_doc.get("images", []) if image.get("uri")}
temp_source = source.with_name(".medina-runner-source.glb")
temp_source.write_bytes(raw)

try:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=str(temp_source), import_pack_images=False)
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH" and any(mod.type == "ARMATURE" for mod in obj.modifiers)]
    if len(meshes) != 1:
        raise RuntimeError(f"Expected one skinned runner mesh; found {len(meshes)}.")
    mesh = meshes[0]
    original_triangles = sum(len(poly.vertices) - 2 for poly in mesh.data.polygons)
    original_bones = len(next(mod.object for mod in mesh.modifiers if mod.type == "ARMATURE").data.bones)
    if original_triangles < 100_000 or original_bones < 20:
        raise RuntimeError("The input is not the expected animated runner source.")

    modifier = mesh.modifiers.new(name="Runner mobile LOD", type="DECIMATE")
    modifier.ratio = ratio
    modifier.use_collapse_triangulate = True
    mesh.modifiers.move(mesh.modifiers.find(modifier.name), 0)
    bpy.context.view_layer.objects.active = mesh
    mesh.select_set(True)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    optimized_triangles = sum(len(poly.vertices) - 2 for poly in mesh.data.polygons)
    if optimized_triangles >= original_triangles * 0.45:
        raise RuntimeError(f"Decimation only reduced triangles to {optimized_triangles}.")
    print(f"Runner mesh: {original_triangles:,} -> {optimized_triangles:,} triangles before glTF export.")

    with tempfile.TemporaryDirectory(prefix="game11-medina-runner-") as directory:
        export_root = Path(directory)
        gltf_path = export_root / "medina-runner.gltf"
        bpy.ops.object.select_all(action="DESELECT")
        for obj in bpy.context.scene.objects:
            obj.select_set(True)
        result = bpy.ops.export_scene.gltf(
            filepath=str(gltf_path),
            export_format="GLTF_SEPARATE",
            export_image_format="AUTO",
            export_keep_originals=True,
            export_animations=True,
            export_animation_mode="ACTIONS",
            export_force_sampling=True,
            export_skins=True,
            export_influence_nb=4,
            export_yup=True,
            use_selection=True,
        )
        if "FINISHED" not in result:
            raise RuntimeError("Blender glTF export did not finish.")

        doc = json.loads(gltf_path.read_text(encoding="utf-8"))
        buffers = doc.get("buffers", [])
        if len(buffers) != 1 or not buffers[0].get("uri"):
            raise RuntimeError("Expected one external glTF binary buffer.")
        binary_path = export_root / buffers[0]["uri"]
        binary = binary_path.read_bytes()
        buffers[0]["byteLength"] = len(binary)
        del buffers[0]["uri"]

        for image in doc.get("images", []):
            uri = image.get("uri")
            if not uri:
                raise RuntimeError("Expected exported textures to remain external.")
            image_path = (gltf_path.parent / uri).resolve()
            if export_root not in image_path.parents and source.parent not in image_path.parents:
                raise RuntimeError("Unexpected texture path in exported model.")
            target = source.parent / image_path.name
            if target.exists() and target.read_bytes() != image_path.read_bytes():
                target = source.parent / ("runner-lod-" + image_path.name)
            if not target.exists():
                shutil.copyfile(image_path, target)
            elif target.read_bytes() != image_path.read_bytes():
                raise RuntimeError(f"Texture output conflicts with existing file: {target.name}")
            image["uri"] = target.name

        json_chunk = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
        json_chunk += b" " * ((4 - len(json_chunk) % 4) % 4)
        binary += b"\0" * ((4 - len(binary) % 4) % 4)
        header = struct.pack("<III", 0x46546C67, 2, 28 + len(json_chunk) + len(binary))
        glb = header + struct.pack("<II", len(json_chunk), 0x4E4F534A) + json_chunk
        glb += struct.pack("<II", len(binary), 0x004E4942) + binary
        if struct.unpack_from("<I", glb, 8)[0] != len(glb):
            raise RuntimeError("GLB container length does not match the output.")
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(gzip.compress(glb, compresslevel=6, mtime=0))

        mesh_count = sum(len(mesh["primitives"]) for mesh in doc.get("meshes", []))
        triangles = sum(
            (doc["accessors"][primitive["indices"]]["count"] if "indices" in primitive
             else doc["accessors"][primitive["attributes"]["POSITION"]]["count"]) // 3
            for mesh in doc.get("meshes", [])
            for primitive in mesh["primitives"]
        )
        animation_names = [clip["name"] for clip in doc.get("animations", [])]
        image_names = {image["uri"] for image in doc.get("images", []) if image.get("uri")}
        if (set(animation_names) != expected_animations
                or len(doc.get("skins", [{}])[0].get("joints", [])) != expected_bones
                or image_names != expected_images
                or triangles >= original_triangles * 0.45
                or mesh_count == 0):
            raise RuntimeError("Export validation failed.")
        print(json.dumps({
            "source": str(source),
            "output": str(output),
            "ratio": ratio,
            "sourceTriangles": original_triangles,
            "optimizedTriangles": triangles,
            "reduction": round(1 - triangles / original_triangles, 4),
            "bones": original_bones,
            "exportedAnimations": animation_names,
            "compressedBytes": output.stat().st_size,
        }, indent=2))
finally:
    temp_source.unlink(missing_ok=True)
