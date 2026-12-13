"""Build the six archived Salé assets. Run python scripts/prepare-sale-tram.py <blender executable>."""
import hashlib
import io
import json
import math
from pathlib import Path
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
STAGING = ROOT / "output/sale-tram-review/export"
ASSETS = [
    ("apartment", "08e98090-dfa3-49d1-ac12-ec871c58762b", 14000, 7500),
    ("tiled-gate", "85207844-0155-41b4-bbbc-389c78b435e4", 16000, 7200),
    ("tram", "cb44c2ae-43d4-4df1-81a1-3137d5cf86db", 14000, 4000),
    ("imperial-arch", "61ff87c1-8814-42cd-8663-279d64d83024", 21500, 3500),
    ("rose-arcade", "816963b4-5f90-4802-93af-4d6a3441cfb0", 19000, 8500),
    ("royal-riad", "88a69e60-d868-4821-a212-0812dbe03b24", 24000, 4000),
]


def export_geometry():
    import bmesh
    import bpy
    from mathutils import Vector

    for key, source_id, near, far in ASSETS:
        derivative = ROOT / f"output/hyper3d-map-20261114/{source_id}.glb"
        source = derivative if derivative.exists() else ROOT / f"reference/hyper3d-user-map-20261114/{source_id}/model.glb"
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(source))
        objects = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:
            world = obj.matrix_world.copy()
            obj.parent = None
            obj.matrix_world = world
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.join()
        model = bpy.context.object
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        coords = [Vector(p) for p in model.bound_box]
        center = Vector([(min(p[i] for p in coords) + max(p[i] for p in coords)) / 2 for i in range(3)])
        center.z = min(p.z for p in coords)
        model.location = -center
        bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
        model.name = "Near"
        for mat in model.data.materials:
            if mat:
                mat.name = key + "-" + mat.name
        lod = model.copy()
        lod.data = model.data.copy()
        lod.name = "Far"
        bpy.context.collection.objects.link(lod)
        for mesh, budget in [(model, near), (lod, far)]:
            bpy.context.view_layer.objects.active = mesh
            if mesh == lod and key == 'tiled-gate':
                # The scanned arch and its backing wall overlap. Further
                # collapse seals the doorway. Reuse its verified near mesh.
                lod.data = model.data
                continue
            if mesh == lod:
                bm = bmesh.new()
                bm.from_mesh(mesh.data)
                # glTF splits positions at UV and normal seams. Reconnect those
                # corners before collapse so complete wall faces survive.
                bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=max(mesh.dimensions) * .000001)
                bm.to_mesh(mesh.data)
                bm.free()
            if not derivative.exists():
                if mesh == lod:
                    # Stone joints, individual tiles and balcony spindles are
                    # disconnected shells. At street distance they merge into
                    # the wall. Edge collapse alone leaves a triangle per shell.
                    bm = bmesh.new()
                    bm.from_mesh(mesh.data)
                    threshold = max(mesh.dimensions) * (.035 if key == 'rose-arcade' else .09)
                    visited = set()
                    discard = []
                    for vertex in bm.verts:
                        if vertex in visited:
                            continue
                        stack, shell = [vertex], []
                        visited.add(vertex)
                        while stack:
                            v = stack.pop()
                            shell.append(v)
                            for edge in v.link_edges:
                                other = edge.other_vert(v)
                                if other not in visited:
                                    visited.add(other)
                                    stack.append(other)
                        span = max(max(v.co[i] for v in shell) - min(v.co[i] for v in shell) for i in range(3))
                        if span < threshold:
                            discard.extend(shell)
                    bmesh.ops.delete(bm, geom=discard, context='VERTS')
                    bm.to_mesh(mesh.data)
                    bm.free()
                planar = mesh.modifiers.new("Preserve architectural edges", 'DECIMATE')
                planar.decimate_type = 'DISSOLVE'
                planar.angle_limit = math.radians(1)
                planar.delimit = {'MATERIAL', 'UV', 'SHARP'}
                bpy.ops.object.modifier_apply(modifier=planar.name)
            mesh.data.calc_loop_triangles()
            triangles = len(mesh.data.loop_triangles)
            if triangles > budget:
                collapse = mesh.modifiers.new("Screen-space detail", 'DECIMATE')
                collapse.ratio = budget / triangles
                collapse.use_collapse_triangulate = True
                bpy.ops.object.modifier_apply(modifier=collapse.name)
        bpy.ops.object.select_all(action='DESELECT')
        model.select_set(True)
        lod.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(STAGING / (key + ".glb")), export_format='GLB',
                                  use_selection=True, export_animations=False, export_yup=True)


def mobile_file(source):
    from PIL import Image

    data = source.read_bytes()
    json_len = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + json_len])
    binary = memoryview(data)[28 + json_len:]
    images = {image['bufferView']: image for image in doc.get('images', [])}
    packed = bytearray()
    for index, view in enumerate(doc['bufferViews']):
        begin = view.get('byteOffset', 0)
        blob = binary[begin:begin + view['byteLength']]
        if index in images:
            image = Image.open(io.BytesIO(blob))
            image.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
            alpha = 'A' in image.getbands() and image.getchannel('A').getextrema()[0] < 255
            stream = io.BytesIO()
            if alpha:
                image.save(stream, format='PNG', optimize=True)
            else:
                image.convert('RGB').save(stream, format='JPEG', quality=88, subsampling=0, optimize=True)
            blob = stream.getvalue()
            images[index]['mimeType'] = 'image/png' if alpha else 'image/jpeg'
        packed.extend(b'\0' * (-len(packed) % 4))
        view['byteOffset'], view['byteLength'] = len(packed), len(blob)
        packed.extend(blob)
    doc['buffers'][0]['byteLength'] = len(packed)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    packed.extend(b'\0' * (-len(packed) % 4))
    return (struct.pack('<4sIIII', b'glTF', 2, 28 + len(header) + len(packed), len(header), 0x4E4F534A)
            + header + struct.pack('<II', len(packed), 0x004E4942) + packed)


if '--inside-blender' in sys.argv:
    export_geometry()
else:
    STAGING.mkdir(parents=True, exist_ok=True)
    subprocess.run([sys.argv[1], '--background', '--python-exit-code', '1', '--python', str(Path(__file__).resolve()),
                    '--', '--inside-blender'], check=True)
    dest = ROOT / 'web/games/moroccan-rail-runner/assets/sale-tram'
    dest.mkdir(parents=True, exist_ok=True)
    index = ROOT / 'web/sale-tram-assets.json'
    previous = json.loads(index.read_text(encoding='utf-8')) if index.exists() else {}
    catalog = {}
    for key, source_id, _, _ in ASSETS:
        content = mobile_file(STAGING / (key + '.glb'))
        digest = hashlib.sha256(content).hexdigest()
        filename = f'{key}-{digest[:16]}.glb'
        (dest / filename).write_bytes(content)
        catalog[key] = dict(file=filename, sha256=digest, source=source_id)
    index.write_text(json.dumps(catalog, indent=2) + '\n', encoding='utf-8')
    archive = STAGING.parent / 'previous-derivatives'
    for key, entry in previous.items():
        if key in catalog and entry['file'] != catalog[key]['file']:
            old = (dest / entry['file']).resolve()
            if old.parent != dest.resolve():
                raise ValueError("Invalid previous catalog path")
            if old.exists() and hashlib.sha256(old.read_bytes()).hexdigest() == entry['sha256']:
                archive.mkdir(exist_ok=True)
                old.replace(archive / old.name)
