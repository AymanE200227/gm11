"""Inspect user-supplied Hyper3D models and build mobile GLB derivatives in Blender."""
import json
import math
from pathlib import Path
import sys
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'reference/hyper3d-user-map-20261114'
OUT = ROOT / 'output/hyper3d-map-20261114'
ASSETS = [
    ('08e98090-dfa3-49d1-ac12-ec871c58762b', 'base.obj'),
    ('85207844-0155-41b4-bbbc-389c78b435e4', 'lod_basic_pbr.fbx'),
    ('cb44c2ae-43d4-4df1-81a1-3137d5cf86db', 'base.obj'),
]
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
selected = int(args[0]) if args else None
OUT.mkdir(parents=True, exist_ok=True)

def bounds(objects):
    points = [ob.matrix_world @ Vector(corner) for ob in objects for corner in ob.bound_box]
    return Vector([min(p[i] for p in points) for i in range(3)]), Vector([max(p[i] for p in points) for i in range(3)])

for index, (asset_id, filename) in enumerate(ASSETS):
    if selected is not None and selected != index:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = SOURCE / asset_id
    if filename.endswith('.obj'):
        bpy.ops.wm.obj_import(filepath=str(folder / filename))
    else:
        bpy.ops.import_scene.fbx(filepath=str(folder / filename), use_anim=False)
    meshes = [ob for ob in bpy.context.scene.objects if ob.type == 'MESH']
    bpy.context.view_layer.update()
    lo, hi = bounds(meshes)
    original = {'objects': len(meshes), 'triangles': sum(len(p.vertices)-2 for ob in meshes for p in ob.data.polygons),
                'bounds': [list(lo), list(hi)], 'uvLayers': [len(ob.data.uv_layers) for ob in meshes]}
    print('SOURCE', asset_id, json.dumps(original), flush=True)
    for ob in list(bpy.context.scene.objects):
        if ob.type != 'MESH':
            # Preserve world transforms when discarding importer helpers.
            for child in ob.children:
                transform = child.matrix_world.copy()
                child.parent = None
                child.matrix_world = transform
            bpy.data.objects.remove(ob, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in meshes:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    model = bpy.context.object
    model.name = 'UserHyper3D_' + str(index + 1)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    material = bpy.data.materials.new('Hyper3D_' + asset_id[:8] + '_PBR')
    if bpy.app.version < (5, 0, 0):
        material.use_nodes = True
    shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    links, nodes = material.node_tree.links, material.node_tree.nodes
    for file, socket, colorspace in [('texture_diffuse.png', 'Base Color', 'sRGB'),
                                      ('texture_metallic.png', 'Metallic', 'Non-Color'),
                                      ('texture_roughness.png', 'Roughness', 'Non-Color'),
                                      ('texture_normal.png', 'Normal', 'Non-Color')]:
        image = bpy.data.images.load(str(folder / file), check_existing=False)
        image.colorspace_settings.name = colorspace
        # Preserve high-res originals separately; bound the delivery atlas.
        if max(image.size) > 2048:
            factor = 2048 / max(image.size)
            image.scale(round(image.size[0]*factor), round(image.size[1]*factor))
        texture = nodes.new('ShaderNodeTexImage')
        texture.image = image
        if socket == 'Normal':
            normal = nodes.new('ShaderNodeNormalMap')
            links.new(texture.outputs['Color'], normal.inputs['Color'])
            links.new(normal.outputs['Normal'], shader.inputs[socket])
        else:
            links.new(texture.outputs['Color'], shader.inputs[socket])
    model.data.materials.clear()
    model.data.materials.append(material)
    for polygon in model.data.polygons:
        polygon.material_index = 0
        polygon.use_smooth = True
    triangles = sum(len(p.vertices)-2 for p in model.data.polygons)
    if triangles > 45000:
        modifier = model.modifiers.new('Mobile silhouette LOD', 'DECIMATE')
        modifier.ratio = 45000 / triangles
        modifier.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.context.view_layer.update()
    lo, hi = bounds([model])
    center = (lo + hi) / 2
    model.location -= Vector((center.x, center.y, lo.z))
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    size = hi - lo
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / (asset_id + '.blend')))
    bpy.ops.export_scene.gltf(filepath=str(OUT / (asset_id + '.glb')), export_format='GLB',
                              use_selection=True, export_animations=False, export_cameras=False,
                              export_lights=False, export_image_format='AUTO')
    report = {'asset_id': asset_id, 'source': original, 'deliveryTriangles': sum(len(p.vertices)-2 for p in model.data.polygons),
              'dimensionsBlender': list(size), 'materials': 1, 'glbBytes': (OUT / (asset_id + '.glb')).stat().st_size,
              'sourcePage': 'https://hyper3d.ai/workspace/rodin/' + asset_id}
    (OUT / (asset_id + '.json')).write_text(json.dumps(report, indent=2))
    print('DELIVERY', json.dumps(report), flush=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 720
    scene.render.resolution_y = 620
    scene.render.resolution_percentage = 100
    world = bpy.data.worlds.new('Review Studio')
    scene.world = world
    world.color = (0.35, 0.35, 0.35)
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.32, 0.38, 0.44, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.75
    extent = max(size)
    focus = Vector((0, 0, size.z * .43))
    bpy.ops.object.camera_add(location=focus + Vector((extent*.95, -extent*1.35, extent*.85)))
    camera = bpy.context.object
    camera.rotation_euler = (focus-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = extent * 1.35
    camera.data.clip_end = extent * 30
    scene.camera = camera
    bpy.ops.object.light_add(type='AREA', location=focus+Vector((-extent, -extent, extent*2)))
    lamp = bpy.context.object
    lamp.data.energy = extent*extent*180
    lamp.data.shape = 'DISK'
    lamp.data.size = extent*1.3
    lamp.rotation_euler = (focus-lamp.location).to_track_quat('-Z','Y').to_euler()
    scene.view_settings.view_transform = 'AgX'
    scene.render.filepath = str(OUT / (asset_id + '-review.png'))
    bpy.ops.render.render(write_still=True)
