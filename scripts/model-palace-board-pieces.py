"""Author board pieces and bake one transparent atlas for the mobile board UI."""
from pathlib import Path
import math
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.render.film_transparent = True
scene.render.resolution_x = 768
scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'Standard'
shading = scene.display.shading
shading.light = 'STUDIO'
shading.color_type = 'MATERIAL'
shading.show_cavity = True
shading.cavity_type = 'BOTH'
shading.show_shadows = False
shading.show_specular_highlight = True

def material(name, color):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    return mat

gold = material('Brushed gold', (.85,.52,.12))
bright = material('Gold inlay', (1,.75,.31))
emerald = material('Glazed emerald', (.018,.31,.19))
silver = material('Ivory', (.89,.78,.53))
red = material('Carmine', (.50,.055,.035))
blue = material('Cobalt', (.032,.20,.61))
green = material('Jade', (.04,.49,.17))
ink = material('Cedar', (.13,.07,.036))

def part(mat, smooth=False):
    obj = bpy.context.object
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = smooth
    return obj

def lathe(points, mat, sides=36):
    vertices = [(r*math.cos(i*math.tau/sides), r*math.sin(i*math.tau/sides), z) for r,z in points for i in range(sides)]
    faces = [(i+j*sides, (i+1)%sides+j*sides, (i+1)%sides+(j+1)*sides, i+(j+1)*sides)
             for j in range(len(points)-1) for i in range(sides)]
    faces += [tuple(reversed(range(sides))), tuple(range(len(vertices)-sides,len(vertices)))]
    mesh = bpy.data.meshes.new('Turned piece')
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj = bpy.data.objects.new('Turned piece',mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = len(poly.vertices)==4
    return obj

def sphere(radius, z, mat, scale=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=radius, location=(0,0,z))
    obj = part(mat, True)
    obj.scale = scale
    return obj

def box(location, dimensions, mat, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location, rotation=(0,0,angle))
    obj = part(mat)
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bevel = obj.modifiers.new('Soft edges','BEVEL')
    bevel.width = .047
    bevel.segments = 3
    obj.modifiers.new('Consistent faces','WEIGHTED_NORMAL')
    return obj

def chess(symbol, mat, trim):
    neck = {'p':.65,'r':.79,'n':.69,'b':.83,'q':.89,'k':.99}[symbol]
    lathe([(.35,.05),(.42,.10),(.43,.16),(.37,.22),(.30,.27),(.23,.31),
           (.17,neck-.12),(.25,neck-.05),(.25,neck),(.18,neck+.04)], mat)
    lathe([(.37,.115),(.435,.123),(.435,.146),(.37,.15)],trim)
    if symbol == 'p':
        sphere(.21,neck+.18,mat)
    elif symbol == 'r':
        lathe([(.25,neck-.04),(.32,neck),(.34,neck+.18),(.32,neck+.22)],mat)
        for step in range(6):
            a=step*math.tau/6
            box((.26*math.cos(a),.26*math.sin(a),neck+.27),(.21,.17,.16),trim,a)
    elif symbol == 'n':
        outline=[(-.27,.62),(-.28,.80),(-.14,1.02),(-.23,.94),(-.36,.94),
                 (-.40,1.02),(-.26,1.22),(-.05,1.24),(.02,1.38),(.11,1.21),(.27,1.03),(.27,.69)]
        vertices=[(x,y,z) for y in [-.14,.14] for x,z in outline]
        count=len(outline)
        mesh=bpy.data.meshes.new('Knight profile')
        mesh.from_pydata(vertices,[],[tuple(range(count)),tuple(reversed(range(count,count*2)))]+
                      [(i,i+count,(i+1)%count+count,(i+1)%count) for i in range(count)])
        obj=bpy.data.objects.new('Knight',mesh);scene.collection.objects.link(obj)
        mesh.materials.append(mat)
        bevel=obj.modifiers.new('Beveled profile','BEVEL');bevel.width=.035;bevel.segments=3
    elif symbol == 'b':
        sphere(.25,neck+.17,mat,(.85,.85,1.27))
        sphere(.075,neck+.46,trim)
    else:
        lathe([(.18,neck),(.23,neck+.08),(.30,neck+.22),(.29,neck+.24)],mat)
        if symbol=='q':
            for step in range(8):
                a=step*math.tau/8
                obj=sphere(.067,neck+.27,trim);obj.location.x=.267*math.cos(a);obj.location.y=.267*math.sin(a)
        else:
            box((0,0,neck+.34),(.12,.13,.43),trim)
            box((0,0,neck+.42),(.33,.13,.12),trim)

def mark(is_x):
    mat = gold if is_x else emerald
    if is_x:
        for angle in (-math.pi/4,math.pi/4):
            box((0,0,.17),(1.05,.22,.25),mat,angle)
    else:
        bpy.ops.mesh.primitive_torus_add(major_segments=40,minor_segments=10,location=(0,0,.17),major_radius=.39,minor_radius=.11)
        part(mat,True)

def disc(mat, crowned=False):
    lathe([(.46,.03),(.51,.09),(.51,.23),(.47,.27),(.39,.29),(.18,.31),(.005,.31)],mat)
    lathe([(.5,.13),(.52,.15),(.52,.18),(.50,.19)],bright)
    if crowned:
        lathe([(.37,.27),(.43,.34),(.44,.43),(.35,.47),(.005,.49)],mat)
        for step in range(8):
            a=step*math.tau/8
            box((math.cos(a)*.26,math.sin(a)*.26,.49),(.13,.1,.09),bright,a)

def token(mat):
    lathe([(.31,.03),(.4,.105),(.40,.15),(.26,.21),(.15,.38),(.16,.53),(.22,.63),(.13,.69),(.01,.7)],mat)
    lathe([(.38,.1),(.41,.115),(.41,.145),(.36,.15)],bright)

camera_data=bpy.data.cameras.new('Piece atlas')
camera_data.type='ORTHO'
camera_data.ortho_scale=11.4
camera=bpy.data.objects.new('Piece atlas',camera_data);scene.collection.objects.link(camera)
direction=Vector((3,-6,6))
basis=(-direction).to_track_quat('-Z','Y')
camera.rotation_euler=basis.to_euler()
camera.location=direction.normalized()*25
scene.camera=camera
recipes=[(symbol,mat,trim) for mat,trim in [(gold,bright),(emerald,bright)] for symbol in 'prnbqk']
for index in range(22):
    before=set(scene.objects)
    if index<12:
        chess(*recipes[index])
    elif index<14:
        mark(index==12)
    elif index<18:
        disc(red if index<16 else silver,index%2==1)
    else:
        token([red,blue,gold,green][index-18])
    objects=set(scene.objects)-before
    bpy.context.view_layer.update()
    bounds=[basis.inverted() @ (obj.matrix_world @ Vector(v)) for obj in objects for v in obj.bound_box]
    center=Vector(tuple((min(p[i] for p in bounds)+max(p[i] for p in bounds))*.5 for i in (0,1,2)))
    offset=basis @ (Vector(((index%6-2.5)*1.9,(1.5-index//6)*1.9,0))-center)
    for obj in objects:
        obj.location+=offset

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'output/palace-board-pieces.blend'))
scene.render.filepath=str(ROOT/'web/images/palace/pieces-3d.png')
bpy.ops.render.render(write_still=True)
