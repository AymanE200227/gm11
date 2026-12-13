"""Editable original Medina architecture. Run with the project Blender 5.2 CLI."""
import argparse
import json
import math
from pathlib import Path
import sys
import bpy
import bmesh
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from medina_gltf import finalize

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/games/subway-surfers-clone/assets/medina"
AUTHOR = ROOT / "reference/artwork/medina"
OUT.mkdir(parents=True, exist_ok=True)
AUTHOR.mkdir(parents=True, exist_ok=True)
parts = []
materials = {}

def linear(value):
    return value/12.92 if value <= .04045 else ((value+.055)/1.055)**2.4

def material(name, color, rough=.75, metal=0, stone=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = name != "leaf"
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    rgb = [linear(int(color[i:i+2],16)/255) for i in [0,2,4]]
    bsdf.inputs["Base Color"].default_value = (*rgb,1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if stone:
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        albedo=nodes.new("ShaderNodeTexImage")
        albedo.image=bpy.data.images.load(str(OUT/"materials/T_Sandstone_BC.png"),check_existing=True)
        albedo.image.colorspace_settings.name="sRGB"
        tint=nodes.new("ShaderNodeMixRGB")
        tint.blend_type="MULTIPLY"
        tint.inputs[0].default_value=1
        tint.inputs[1].default_value=(*rgb,1)
        links.new(albedo.outputs["Color"],tint.inputs[2])
        links.new(tint.outputs[0],bsdf.inputs["Base Color"])
        for suffix, target in [("N", "Normal"), ("R", "Roughness")]:
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images.load(str(OUT / ("materials/T_Sandstone_"+suffix+".png")), check_existing=True)
            tex.image.colorspace_settings.name = "Non-Color"
            if suffix == "N":
                normal = nodes.new("ShaderNodeNormalMap")
                normal.inputs["Strength"].default_value = .44
                links.new(tex.outputs["Color"], normal.inputs["Color"])
                links.new(normal.outputs["Normal"], bsdf.inputs[target])
            else:
                links.new(tex.outputs["Color"], bsdf.inputs[target])
    materials[name] = mat
    return mat

for spec in [
    ("plaster","d79a73",.83,0,True),("limestone","f0c991",.78,0,True),
    ("recess","563c34",.96,0,False),("cedar","663d2a",.66,0,False),
    ("gold","e9b956",.27,.72,False),("teal","047e84",.27,.2,False),
    ("cobalt","124b77",.43,.12,False),("ivoryTile","efe3b8",.4,0,False),
    ("glass","173f50",.14,.35,False),("iron","33302c",.46,.45,False),
    ("leaf","3d682c",.87,0,False),("rose","b62b51",.7,0,False),
]:
    material(*spec)

def mesh(name, vertices, faces, mat, smooth=False, bevel=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(materials[mat])
    for poly in data.polygons:
        poly.use_smooth = smooth
    uv = data.uv_layers.new(name="UVMap")
    for face in data.polygons:
        axis = max(range(3), key=lambda i:abs(face.normal[i]))
        axes = [i for i in range(3) if i != axis]
        for loop_id in face.loop_indices:
            p = data.vertices[data.loops[loop_id].vertex_index].co
            uv.data[loop_id].uv = (p[axes[0]]/8,p[axes[1]]/8)
    if bevel:
        mod = obj.modifiers.new("Carved edge bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.affect = "EDGES"
        mod.harden_normals = True
    parts.append(obj)
    return obj

def box(name,x,y,z,w,d,h,mat,bevel=.06,*,pitch=0):
    cos_pitch, sin_pitch = math.cos(pitch), math.sin(pitch)
    vertices = [
        (x + dx*cos_pitch + dz*sin_pitch, y + dy, z - dx*sin_pitch + dz*cos_pitch)
        for dz in [-h/2,h/2] for dy in [-d/2,d/2] for dx in [-w/2,w/2]
    ]
    return mesh(name,vertices,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],mat,bevel=bevel)

def lathe(name,x,y,profile,mat,sides=20,flutes=0):
    vertices = []
    for radius,z in profile:
        for i in range(sides):
            a = math.tau*i/sides
            r = radius*(1+flutes*math.cos(a*8))
            vertices.append((x+r*math.cos(a),y+r*math.sin(a),z))
    faces = []
    for j in range(len(profile)-1):
        for i in range(sides):
            a=j*sides+i;b=j*sides+(i+1)%sides
            faces.append((a,b,b+sides,a+sides))
    faces += [tuple(reversed(range(sides))),tuple((len(profile)-1)*sides+i for i in range(sides))]
    return mesh(name,vertices,faces,mat,True)

def tube(name,points,radius,mat):
    data = bpy.data.curves.new(name,"CURVE")
    data.dimensions="3D"
    data.resolution_u=2
    data.bevel_depth=radius
    data.bevel_resolution=1
    spline=data.splines.new("POLY")
    spline.points.add(len(points)-1)
    for point,co in zip(spline.points,points):
        point.co=(*co,1)
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(materials[mat])
    parts.append(obj)
    return obj

def arch(span,spring,rise,steps=24):
    half=span/2
    points=[(half*(1-(i/steps)**2),spring+rise*i/steps) for i in range(steps+1)]
    return points + [(-x,z) for x,z in points[-2::-1]]

def band(name,x,y,z,span,spring,rise,width,depth,mat):
    inner=arch(span,spring,rise)
    outer=arch(span+2*width,spring,rise+width)
    vertices=[]
    for at in [y,y+depth]:
        vertices += [(x+px,at,z+pz) for px,pz in inner]
        vertices += [(x+px,at,z+pz) for px,pz in outer]
    n=len(inner)
    faces=[]
    for i in range(n-1):
        faces += [(i,i+1,n+i+1,n+i),(2*n+i,3*n+i,3*n+i+1,2*n+i+1),
                  (i,2*n+i,2*n+i+1,i+1),(n+i,n+i+1,3*n+i+1,3*n+i)]
    faces += [(0,n,3*n,2*n),(n-1,3*n-1,4*n-1,2*n-1)]
    return mesh(name,vertices,faces,mat,bevel=.025)

def opening(name,x,y,z,span,spring,rise,depth,mat):
    outline=[(-span/2,0),(span/2,0)] + arch(span,spring,rise)
    vertices=[(x+px,at,z+pz) for at in [y,y+depth] for px,pz in outline]
    n=len(outline)
    # The front cap is a concave planar polygon. Blender's glTF triangulator
    # handles it consistently, while the side faces remain explicit quads.
    faces=[tuple(reversed(range(n))),tuple(n+i for i in range(n))]
    for i in range(n):
        faces.append((i,(i+1)%n,(i+1)%n+n,i+n))
    return mesh(name,vertices,faces,mat)

def carve(body,cutter):
    bpy.context.view_layer.objects.active=body
    modifier=body.modifiers.new("True recessed opening","BOOLEAN")
    modifier.operation="DIFFERENCE"
    modifier.solver="EXACT"
    modifier.object=cutter
    with bpy.context.temp_override(object=body,active_object=body):
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    parts.remove(cutter)
    bpy.data.objects.remove(cutter,do_unlink=True)

def star(name,x,y,z,size,mat):
    outline=[]
    for i in range(16):
        a=i*math.pi/8
        r=size*(1 if i%2==0 else .58)
        outline.append((math.cos(a)*r,math.sin(a)*r))
    vertices=[(x,y,z),(x,y+.085,z)] + [(x+px,at,z+pz) for at in [y,y+.085] for px,pz in outline]
    faces=[]
    for i in range(16):
        a=2+i;b=2+(i+1)%16
        faces += [(0,b,a),(1,a+16,b+16),(a,b,b+16,a+16)]
    return mesh(name,vertices,faces,mat)

def column(x,y,height):
    profile=[(1.3,0),(1.3,.6),(1.05,.85),(1.05,1.3),(.66,1.6),(.58,height-1.8),
             (.76,height-1.55),(.76,height-1.1),(1.13,height-.8),(1.13,height-.3),(1.35,height)]
    lathe("Fluted stone column",x,y,profile,"limestone",24,.035)
    for z in [1.2,height-1.2]:
        lathe("Brass collar",x,y,[(.79,z),(.79,z+.14)],"gold",24)

def balcony(x,y,z):
    box("Balcony corbel floor",x,y-1.65,z,10.6,4.1,.48,"cedar",.12)
    for sign in [-1,1]:
        tube("Curved balcony corbel",[(x+sign*3.8,y-.2,z-2.7),(x+sign*3.8,y-1.6,z-1.8),(x+sign*3.8,y-3.1,z-.1)],.19,"cedar")
        box("Balcony side rail",x+sign*5,y-1.8,z+2.65,.18,3.8,.22,"cedar")
    box("Carved front handrail",x,y-3.5,z+2.7,10.6,.35,.25,"cedar")
    for i in range(-6,7):
        at=x+i*.76
        lathe("Turned railing baluster",at,y-3.5,[(.13,z+.26),(.13,z+.6),(.075,z+1.3),(.18,z+1.6),(.08,z+2.4),(.12,z+2.6)],"cedar",8)
    for i in range(-4,5):
        at=x+i*1.02
        tube("Open lozenge railing",[(at,y-3.53,z+.65),(at+.44,y-3.53,z+1.5),(at,y-3.53,z+2.34),(at-.44,y-3.53,z+1.5),(at,y-3.53,z+.65)],.047,"gold")

def dome(x,y,z,radius):
    lathe("Arcaded dome drum",x,y,[(radius*.95,z),(radius*.95,z+3.6),(radius,z+3.9)],"limestone",32)
    profile=[(radius,z+3.9)]
    for i in range(1,21):
        t=i/20*math.pi/2
        profile.append((max(.01,radius*math.cos(t)**.83),z+3.9+radius*1.12*math.sin(t)))
    lathe("Turquoise glazed cupola",x,y,profile,"teal",40)
    for meridian in range(12):
        angle=meridian*math.tau/12
        points=[(x+r*math.cos(angle),y+r*math.sin(angle),height+.045) for r,height in profile if r>.28]
        tube("Gilded cupola seam",points,.055,"gold")
    top=z+3.9+radius*1.12
    lathe("Turned cupola finial",x,y,[(.6,top),(.6,top+.5),(.24,top+.9),(.42,top+1.3),(.11,top+2.4),(.015,top+3.2)],"gold",16)

def planter(x,y,z=0):
    lathe("Glazed zellige planter",x,y,[(.95,z),(1.18,z+.3),(1.65,z+1.4),(1.72,z+2.3),(1.35,z+3.1),(1.5,z+3.25),(1.5,z+3.48)],"teal",24)
    for height in [z+.6,z+2.6,z+3.3]:
        lathe("Planter gilt band",x,y,[(1.51,height),(1.51,height+.12)],"gold",24)
    for i in range(12):
        angle=i*math.tau/12
        end=(x+math.cos(angle)*2.5,y+math.sin(angle)*2.5,z+3.2+(i%3)*.55)
        base=(x,y,z+3.4)
        side=(math.cos(angle+math.pi/2)*.4,math.sin(angle+math.pi/2)*.4)
        mid=((x+end[0])/2,(y+end[1])/2,z+5.2)
        mesh("Folded planter leaf",[base,(mid[0]+side[0],mid[1]+side[1],mid[2]),end,(mid[0]-side[0],mid[1]-side[1],mid[2])],[(0,1,2),(0,2,3)],"leaf")

def house(simple=False):
    height=29 if simple else 34
    body=box("Carved imperial building shell",0,0,height/2,40,14,height,"plaster",0)
    carve(body,opening("Door recess",0,-7.6,0,9.4,7.8,4.4,4.5,"recess"))
    for x in [-11,11]:
        carve(body,opening("Upper window recess",x,-7.6,16,7.2,5.7,3.3,3.9,"recess"))
        band("Sculpted window archivolt",x,-7.3,16,7.4,5.7,3.4,.75,.9,"limestone")
        for side in [-1,1]:
            box("Window jamb",x+side*4.1,-7.15,18.9,.72,.8,5.8,"limestone")
        opening("Deep blue window glass",x,-4.1,16.2,6.6,5.5,3.1,.12,"glass")
        for dx in [-1.8,0,1.8]:
            box("Window wood mullion",x+dx,-5,19.9,.17,.24,7.3,"cedar")
        box("Window transom",x,-5,19.8,6.7,.25,.18,"cedar")
        balcony(x,-7.4,15.8)
    band("Layered doorway outer arch",0,-7.55,0,10,7.8,4.7,1.35,1.4,"limestone")
    band("Blue glazed doorway inner arch",0,-7.68,0,9.4,7.8,4.45,.32,.24,"cobalt")
    for side in [-1,1]:
        column(side*5.9,-7.65,8.3)
    opening("Carved cedar double doors",0,-3.4,.2,8.9,7.6,4.1,.35,"cedar")
    for x in range(-4,5):
        box("Raised door slat",x,-3.68,4.3,.055,.07,8,"gold",.01)
    for x in [-2.1,2.1]:
        star("Door brass rosette",x,-3.79,5,.47,"gold")
    for row in range(10):
        for side in [-1,1]:
            star("Individual entrance zellige",side*7.5,-7.27,.8+row*1.12,.48,["teal","cobalt","ivoryTile"][row%3])
    for step in range(3):
        box("Stone entrance step",0,-8-step*.9,.18+step*.24,13+step,2.2,.35+step*.24,"limestone")
    for elevation in [height-2.2,height-.7,height+.1]:
        box("Layered roof cornice",0,0,elevation,41.5+(elevation-height+2.2)*.4,15.3,.7,"limestone")
    for x in range(-19,20,3):
        box("Stepped merlon base",x,0,height+1.0,2,14.3,1.6,"plaster")
        box("Stepped merlon cap",x,0,height+2.0,1.25,14.3,.75,"plaster")
    for x in [-18.5,18.5]:
        for elevation in range(2,height-3,3):
            box("Quoin stone",x,-7.12,elevation,2.6,.25,1.1,"limestone")
    for side in [-1,1]:
        planter(side*15.8,-9.1)
    if not simple:
        box("Rooftop pavilion",6,1,height+3.5,14,10,7,"plaster")
        for x in [1.7,6,10.3]:
            opening("Pavilion arcade recess",x,-4.2,height+.6,2.8,3.0,1.7,.3,"recess")
            band("Pavilion carved arcade",x,-4.4,height+.6,2.8,3,1.7,.34,.3,"limestone")
        dome(6,1,height+7,7.4)
    return "royal-house" if not simple else "carved-facade"

def gateway():
    body=box("Deep gateway masonry",0,0,40,104,20,80,"plaster",0)
    carve(body,opening("Vault passage",0,-11,0,64,22,40,22,"recess"))
    panel=box("Recessed geometric zellige spandrel",0,-10.12,42,94,.34,68,"cobalt",0)
    carve(panel,opening("Spandrel arch clearance",0,-10.5,0,77,22,45,1.2,"recess"))
    for offset in [-10.06,-4,3,9]:
        band("Stone vault structural rib",0,offset,0,63.6,21.8,39.9,1.2,.8,"limestone")
    band("Layered stone archivolt",0,-10.4,0,65,22,40,4.8,2.3,"limestone")
    band("Raised cobalt arch field",0,-10.7,.04,66.4,22,40.7,3.15,.42,"cobalt")
    for row in range(3):
        curve=arch(67.5+row*1.9,22,41.3+row*.9,34)
        for i,(x,z) in enumerate(curve[::2]):
            star("Individual vault relief tile",x,-10.74,z,.42,["teal","gold","ivoryTile"][(i+row)%3])
    for width,rise in [(66.0,40.6),(73.9,44.5)]:
        curve=arch(width,22,rise,32)
        tube("Continuous gilt arch moulding",[(x,-10.86,z) for x,z in curve],.19,"gold")
    for side in [-1,1]:
        for x in [side*34,side*38.5]:
            column(x,-10.6,22)
        for z in range(2,22,2):
            star("Pier inset zellige",side*36.3,-10.8,z,.68,"teal" if z%4 else "cobalt")
    for x in range(-43,44,6):
        for z in range(45,77,6):
            ceiling=22+40*math.sqrt(max(0,1-abs(x)/32)) if abs(x)<32 else 22
            if z<ceiling+4:
                continue
            star("Carved spandrel rosette",x,-10.35,z,1.52,"teal")
            lattice=[(x+math.cos(i*math.pi/4)*2.1,-10.37,z+math.sin(i*math.pi/4)*2.1) for i in range(9)]
            tube("Interlaced octagonal zellige border",lattice,.10,"ivoryTile")
            for sign in [-1,1]:
                scroll=[]
                for i in range(24):
                    t=i/23;angle=t*math.tau*1.2;r=1.4*(1-t)+.13
                    scroll.append((x+sign*(1.85+math.cos(angle)*r),-10.365-sign*.012,z+math.sin(angle)*r))
                tube("Sculpted gilt arabesque",scroll,.075,"gold")
    curve=arch(72,22,44.2,38)
    for i in range(1,len(curve)-1,2):
        x,z=curve[i];before=curve[i-1];after=curve[i+1]
        pitch=-math.atan2(after[1]-before[1],after[0]-before[0])
        box("Individually carved arch voussoir",x,-10.84,z,1.7,.65,.85,"limestone",.09,pitch=pitch)
    for z,w in [(77,107),(79,108.6),(80.7,110)]:
        box("Gateway stepped cornice",0,0,z,w,22,.85,"limestone",.12)
    for x in range(-51,52,4):
        box("Merlon plinth",x,0,82.1,2.8,20,2,"plaster")
        box("Merlon crown",x,0,83.5,1.65,20,1,"plaster")
    for side in [-1,1]:
        x=side*55.5
        tower=box("Gateway flanking tower",x,1,45,14,23,90,"plaster",0)
        for z in [59,76]:
            carve(tower,opening("Tower window recess",x,-11.0,z,5.0,3.5,3,3.5,"recess"))
            band("Tower carved window",x,-11.5,z,5,3.5,3,.7,.65,"limestone")
            opening("Shadowed tower window",x,-8.0,z+.1,4.8,3.3,2.9,.15,"glass")
        for z in [14,49,86,89]:
            box("Tower cornice",x,1,z,15.2,24.2,1.1,"limestone")
        for offset in [-5,0,5]:
            box("Tower crown merlon",x+offset,1,91.2,2.1,22.6,2.6,"plaster")
    return "imperial-gateway"

def train():
    global materials
    material("coachPaint","078982",.3,.22)
    material("headlamp","fff0ba",.28)
    lamp=next(n for n in materials["headlamp"].node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    lamp.inputs["Emission Color"].default_value=(1,.65,.22,1)
    lamp.inputs["Emission Strength"].default_value=.65
    # Swept carbody section with rounded shoulders, sill and roof transition.
    half_profile=[(0,2.95),(5.9,2.95),(6.84,3.19),(7.27,3.61),(7.49,4.24),
        (7.5,11.35),(7.37,12.05),(7.09,12.65),(6.62,13.14),(5.92,13.49),(0,13.69)]
    profile=half_profile + [(-x,z) for x,z in half_profile[-2:0:-1]]
    vertices=[(x,y,z) for y in [-37.92,37.92] for x,z in profile]
    n=len(profile)
    faces=[tuple(range(n)),tuple(range(n,2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    mesh("Rounded shoulder coach shell",vertices,faces,"coachPaint",True,.12)
    box("Curved coach roof crown",0,0,13.82,8.2,74,.36,"coachPaint",.07)
    box("Steel chassis",0,0,2.8,14.2,75.7,2.0,"iron",.22)
    for side in [-1,1]:
        x=side*7.53
        for y in [-29,-19.3,-9.6,.1,9.8,19.5,29.2]:
            box("Recessed window gilt frame",x,y,9.35,.22,7.1,4.5,"gold",.1)
            box("Glazed window inset",x+side*.14,y,9.35,.1,6.6,3.95,"glass",.045)
            box("Window lower sill",x+side*.18,y,7.1,.26,7.25,.18,"gold",.04)
            for direction in [-1,1]:
                points=[]
                for i in range(19):
                    t=i/18
                    theta=t*math.tau*1.18
                    r=.7*(1-t)+.1
                    points.append((x-side*.01,y+direction*(1.9+math.cos(theta)*r),5.15+math.sin(theta)*r))
                tube("Gilded coach arabesque",points,.05,"gold")
            # A real relief medallion on the center of each decorative panel.
            points=[(x,y+math.sin(i*math.pi/4)*.72,5.15+math.cos(i*math.pi/4)*.72) for i in range(9)]
            tube("Coach panel lozenge",points,.045,"gold")
        for z in [4.1,6.5,12.3]:
            box("Continuous gilt coach trim",x,0,z,.14,75.5,.2,"gold",.035)
        for y in [-28,-21,21,28]:
            vertices=[]
            for at in [side*5.8,side*7.3]:
                for i in range(20):
                    angle=math.tau*i/20
                    vertices.append((at,y+math.cos(angle)*1.4,1.45+math.sin(angle)*1.4))
            faces=[tuple(reversed(range(20))),tuple(range(20,40))]
            faces += [(i,(i+1)%20,(i+1)%20+20,i+20) for i in range(20)]
            mesh("Wheel and rim",vertices,faces,"iron",True)
            box("Suspension bogie",side*5.7,y,2.5,1.2,3.2,1.3,"iron",.14)
    for direction in [-1,1]:
        y=direction*38.01
        box("Curved driver cab face",0,y,8.2,13.1,.7,9.8,"coachPaint",.14)
        for x in [-2.75,2.75]:
            box("Rounded windshield frame",x,y+direction*.37,10.0,4.9,.18,4.8,"gold",.24)
            box("Driver windshield",x,y+direction*.49,10.0,4.42,.12,4.28,"glass",.19)
            tube("Windshield wiper arm",[(x-1.2,y+direction*.565,8.35),(x+.55,y+direction*.565,10.2),(x+1.45,y+direction*.565,10.15)],.065,"iron")
        star("Embossed cab star",0,y+direction*.61,5.9,1.4,"gold")
        for x in [-5.15,5.15]:
            circle=[(x+math.cos(i*math.tau/24)*.71,y+direction*.45,5.5+math.sin(i*math.tau/24)*.71) for i in range(25)]
            tube("Headlight brass rim",circle,.14,"gold")
            vertices=[(x,y+direction*.47,5.5)] + [(x+math.cos(i*math.tau/20)*.59,y+direction*.47,5.5+math.sin(i*math.tau/20)*.59) for i in range(20)]
            mesh("Headlight lens",vertices,[(0,i+1,(i+1)%20+1) for i in range(20)],"headlamp")
        box("Cab bumper",0,y,2.4,13.9,1.2,1.6,"iron",.25)
        box("Coupler block",0,y+direction*.57,1.7,2.3,.8,1.05,"iron",.15)
        for z in [3.35,3.64,3.93]:
            box("Recessed cab ventilation grille",0,y+direction*.64,z,5.4,.14,.12,"iron",.035)
    return "imperial-coach"

def minaret():
    shaft=box("Carved minaret shaft",0,0,32,11,11,64,"plaster",0)
    for sign in [-1,1]:
        for z in [18,37,50]:
            front=-5.6 if sign<0 else 2.0
            carve(shaft,opening("Minaret deep window",0,front,z,3.6,4.0,2.6,3.7,"recess"))
            face=-5.7 if sign<0 else 5.6
            band("Carved minaret archivolt",0,face,z,3.8,4,2.7,.65,.32,"limestone")
            opening("Minaret dark window",0,-2.1 if sign<0 else 2.1,z+.1,3.4,3.8,2.5,.13,"glass")
    for z in [2,12,45,61,64]:
        box("Minaret projecting cornice",0,0,z,12.4,12.4,.85,"limestone",.09)
    for x in [-4.9,4.9]:
        for y in [-5.1,5.1]:
            lathe("Minaret corner pilaster",x,y,[(.34,2),(.34,3),(.22,59),(.43,61)],"limestone",12,.05)
    for x in [-3.3,0,3.3]:
        for z in [8,9.6,56.5,58.2]:
            star("Minaret relief tile",x,-5.6,z,.61,"teal")
    lantern=box("Open minaret lantern",0,0,69,7.3,7.3,9,"plaster",0)
    carve(lantern,opening("Lantern open vault",0,-4,65,3.8,3.8,2.4,8,"recess"))
    for y in [-3.7,3.5]:
        band("Lantern arch frame",0,y,65,3.70,3.76,2.36,.58,.33,"limestone")
    for x in [-4.5,-1.5,1.5,4.5]:
        for y in [-4.6,4.6]:
            box("Minaret crown tooth",x,y,64.8,1.4,1.4,1.65,"plaster",.08)
    box("Lantern cornice",0,0,73.8,8.4,8.4,.7,"limestone",.08)
    dome(0,0,74,3.9)
    return "imperial-minaret"

def palm_tree():
    profile=[]
    for ring in range(33):
        z=ring*.9
        radius=.78-.009*z
        profile.extend([(radius,z),(radius+.1,z+.12)])
    lathe("Sculpted ringed palm trunk",0,0,profile,"cedar",16,.025)
    crown=29.9
    for frond in range(17):
        angle=frond*math.tau/17
        direction=Vector((math.cos(angle),math.sin(angle),0))
        side=Vector((-math.sin(angle),math.cos(angle),0))
        span=10.0+(frond%4)*1.1
        def center(t):
            return Vector((0,0,crown)) + direction*(span*t) + Vector((0,0,span*(.65*t-.92*t*t)))
        tube("Palm arched midrib",[center(i/15) for i in range(16)],.045,"leaf")
        for i in range(1,15):
            t=i/16
            base=center(t)
            width=span*.19*math.sin(math.pi*t)
            for sign in [-1,1]:
                tip=center(min(1,t+.17))+side*sign*width
                tip.z-=width*.2
                mid=(base+tip)*.5
                crease=Vector((0,0,.16))
                vertices=[tuple(base),tuple(mid+direction*.16),tuple(tip),tuple(mid-direction*.16+crease)]
                mesh("Dimensional palm leaflet",vertices,[(0,1,2),(0,2,3)],"leaf")
    return "date-palm"

def palace_dome():
    pavilion=box("Imperial dome pavilion",0,0,22,35,25,44,"plaster",0)
    for x in [-11,0,11]:
        carve(pavilion,opening("Palace arcade niche",x,-13,24,6.5,5,3.8,3.6,"recess"))
        band("Palace arcade relief",x,-12.8,24,6.3,4.9,3.7,.9,.8,"limestone")
        opening("Palace window",x,-9.9,24.1,6.2,4.8,3.6,.15,"glass")
    for z in [16,21,38,43.3]:
        box("Palace cornice",0,0,z,36.8,26.8,.9,"limestone")
    dome(0,0,44,15.5)
    for x in range(-15,16,5):
        star("Palace mosaic rosette",x,-12.7,18.5,1.1,"teal")
    return "palace-cupola"

def export_asset(name):
    bpy.context.view_layer.update()
    collection=bpy.data.collections.new("Runtime merged asset")
    bpy.context.scene.collection.children.link(collection)
    grouped={}
    depsgraph=bpy.context.evaluated_depsgraph_get()
    for obj in parts:
        if obj.type not in {"MESH","CURVE"}:
            continue
        evaluated=obj.evaluated_get(depsgraph)
        data=evaluated.to_mesh()
        bm=bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.dissolve_degenerate(bm,dist=.000001,edges=list(bm.edges))
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        bmesh.ops.dissolve_degenerate(bm,dist=.000001,edges=list(bm.edges))
        underside=[face for face in bm.faces if face.normal.z<-.99 and all(abs(vertex.co.z)<.001 for vertex in face.verts)]
        if underside:
            bmesh.ops.delete(bm,geom=underside,context="FACES")
        bm.to_mesh(data)
        bm.free()
        data.update()
        mat=obj.data.materials[0]
        bucket=grouped.setdefault(mat.name,{"vertices":[],"faces":[],"uv":[],"normals":[],"smooth":[]})
        offset=len(bucket["vertices"])
        bucket["vertices"] += [tuple(obj.matrix_world @ vertex.co) for vertex in data.vertices]
        for face in data.polygons:
            bucket["faces"].append(tuple(offset+i for i in face.vertices))
            bucket["smooth"].append(face.use_smooth)
            for loop in face.loop_indices:
                axis=max(range(3),key=lambda i:abs(face.normal[i]))
                axes=[i for i in range(3) if i!=axis]
                point=data.vertices[data.loops[loop].vertex_index].co
                bucket["uv"].append((point[axes[0]]/8,point[axes[1]]/8))
                bucket["normals"].append(tuple(data.corner_normals[loop].vector))
        evaluated.to_mesh_clear()
    exported=[]
    triangles=0
    for mat_name,bucket in grouped.items():
        data=bpy.data.meshes.new(name+"_"+mat_name)
        data.from_pydata(bucket["vertices"],[],bucket["faces"])
        data.update()
        uv=data.uv_layers.new(name="UVMap")
        for loop,coord in zip(uv.data,bucket["uv"]):
            loop.uv=coord
        for face,smooth in zip(data.polygons,bucket["smooth"]):
            face.use_smooth=smooth
        data.normals_split_custom_set(bucket["normals"])
        obj=bpy.data.objects.new(name+"_"+mat_name,data)
        collection.objects.link(obj)
        obj.data.materials.append(materials[mat_name])
        exported.append(obj)
        triangles += sum(len(face.vertices)-2 for face in data.polygons)
    for obj in parts:
        obj.hide_set(True)
        obj.hide_render=True
    bpy.ops.object.select_all(action="DESELECT")
    for obj in exported:
        obj.select_set(True)
    bpy.context.view_layer.objects.active=exported[0]
    for obj in list(bpy.context.scene.objects):
        if obj not in parts and obj not in exported:
            obj.hide_render=True
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.device="CPU"
    scene.cycles.samples=16
    scene.render.bake.target="VERTEX_COLORS"
    scene.render.bake.use_selected_to_active=False
    for obj in exported:
        color=obj.data.color_attributes.new(name="AmbientLight",type="FLOAT_COLOR",domain="CORNER")
        obj.data.color_attributes.active_color=color
    bpy.ops.object.bake(type="AO")
    for obj in exported:
        for datum in obj.data.color_attributes["AmbientLight"].data:
            value=max(.56,min(1,datum.color[0]**.55))
            datum.color=(value,value,value,1)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format="GLB",use_selection=True,
        export_animations=False,export_apply=True,export_yup=True,export_vertex_color="ACTIVE")
    finalize(OUT/(name+".glb"))
    if name in ["carved-facade","imperial-gateway"]:
        for obj in exported:
            modifier=obj.modifiers.new("Distant architectural detail","DECIMATE")
            modifier.ratio=.28 if name=="carved-facade" else .35
            modifier.use_collapse_triangulate=True
        bpy.ops.export_scene.gltf(filepath=str(OUT/(name+"-lod.glb")),export_format="GLB",use_selection=True,
            export_animations=False,export_apply=True,export_yup=True,export_vertex_color="ACTIVE")
        finalize(OUT/(name+"-lod.glb"))
        for obj in exported:
            obj.modifiers.remove(obj.modifiers["Distant architectural detail"])
    bpy.ops.wm.save_as_mainfile(filepath=str(AUTHOR/(name+".blend")))
    report={"asset":name,"triangles":triangles,"materials":len(exported),"source_parts":len(parts),
        "bytes":(OUT/(name+".glb")).stat().st_size}
    (AUTHOR/(name+"-metrics.json")).write_text(json.dumps(report,indent=2))
    print("MEDINA_ASSET "+json.dumps(report))

if __name__ == '__main__':
    builders = {
        'house': house, 'facade': lambda: house(True), 'gateway': gateway,
        'train': train, 'palm': palm_tree, 'palace': palace_dome, 'minaret': minaret,
    }
    parser = argparse.ArgumentParser()
    parser.add_argument('--asset', choices=builders, default='house')
    parser.add_argument('--review-dir', type=Path, help='Write the GLBs, master and metrics to an isolated directory.')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if args.review_dir:
        OUT = AUTHOR = args.review_dir.resolve()
        OUT.mkdir(parents=True, exist_ok=True)
    export_asset(builders[args.asset]())
