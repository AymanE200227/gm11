"""Author the city blocks and cargo on the existing Medina scale and export pipeline."""
import argparse
import importlib.util
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

spec = importlib.util.spec_from_file_location('medina_kit', Path(__file__).with_name('model-subway-medina-kit.py'))
kit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kit)
box, mesh, tube, lathe = kit.box, kit.mesh, kit.tube, kit.lathe
opening, band, carve, star = kit.opening, kit.band, kit.carve, kit.star

for surface in [
    ('roseStone', 'efae91', .82, 0, True), ('ochreStone', 'e6a573', .87, 0, True),
    ('terracotta', 'b75437', .75, 0), ('maroonCloth', 'b32342', .76, 0),
    ('creamCloth', 'f0c89a', .76, 0), ('flagGreen', '09613a', .69, 0),
    ('lampAmber', 'ffd272', .31, 0), ('petal', 'd73880', .62, 0),
    ('cargoBlue', '15699c', .42, .38), ('cargoOak', '98603a', .83, 0),
]:
    kit.material(*surface)
lamp_bsdf = next(node for node in kit.materials['lampAmber'].node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
lamp_bsdf.inputs['Emission Color'].default_value = (1, .48, .10, 1)
lamp_bsdf.inputs['Emission Strength'].default_value = .85


def diagonal_brace(name, center, width, depth, height, material, angle):
    brace = box(name, *center, width, depth, height, material, .025)
    pivot = Vector(center)
    brace.data.transform(Matrix.Translation(pivot) @ Matrix.Rotation(angle,4,'Y') @ Matrix.Translation(-pivot))
    return brace


def window(body, x, front, elevation, width=5.4, spring=4.6, rise=2.8):
    carve(body, opening('Deep window opening', x, front-.06, elevation, width, spring, rise, 3.2, 'recess'))
    band('Carved window surround', x, front-.43, elevation, width-.18, spring-.02, rise-.04, .58, .68, 'limestone')
    opening('Recessed window pane', x, front+2.98, elevation+.05, width-.22, spring-.16, rise-.07, .15, 'glass')
    for offset in [-width/4, 0, width/4]:
        box('Window cedar mullion', x+offset, front+2.85, elevation+spring*.61, .18, .19, spring*1.22, 'cedar', .025)
    box('Window projecting sill', x, front-.32, elevation-.16, width+1.7, 1.26, .43, 'limestone', .09)


def lantern(x, y, top):
    tube('Forged lantern bracket', [(x,y+.73,top+.35),(x,y-.9,top+.48),(x,y-1.34,top-.13)], .14, 'iron')
    y -= 1.25
    lathe('Lantern pierced cap', x, y, [(0.84,top-1.1),(.77,top-.94),(.23,top-.32),(.16,top-.18)], 'gold', 8)
    lathe('Amber lantern panes', x, y, [(.54,top-3.07),(.72,top-2.84),(.69,top-1.09)], 'lampAmber', 8)
    for index in range(8):
        angle = index*math.tau/8
        x_offset, y_offset = math.cos(angle), math.sin(angle)
        tube('Lantern brass rib', [(x+.56*x_offset,y+.56*y_offset,top-3.04),
            (x+.75*x_offset,y+.75*y_offset,top-2.84),(x+.72*x_offset,y+.72*y_offset,top-1.08)], .06, 'gold')
    lathe('Lantern turned foot', x, y, [(.13,top-3.54),(.3,top-3.26),(.57,top-3.12),(.6,top-3.02)], 'gold', 8)


def flowers(x, y, z, radius, seed):
    rng = random.Random(seed)
    # A continuous vine and leaf canopy. Petals intersect their stems at the base.
    for branch in range(12):
        angle = branch*math.tau/12
        end = (x+math.cos(angle)*radius, y+math.sin(angle)*radius, z+rng.uniform(.6,2.4))
        tube('Bougainvillea stem', [(x,y,z-.52),((x+end[0])*.5,(y+end[1])*.5,z+.73),end], .06, 'leaf')
        for leaf in range(4):
            t = (leaf+1)/4
            at = ((1-t)*x+t*end[0], (1-t)*y+t*end[1], z+t*(end[2]-z))
            for petal in range(3):
                a = angle+petal*math.tau/3
                r = rng.uniform(.31,.63)
                dx,dy = math.cos(a)*r, math.sin(a)*r
                mesh('Folded bougainvillea bract', [at,(at[0]+dx*.52-dy*.45,at[1]+dy*.52+dx*.45,at[2]+.13),
                    (at[0]+dx,at[1]+dy,at[2]+.21),(at[0]+dx*.52+dy*.45,at[1]+dy*.52-dx*.45,at[2]+.13)],
                    [(0,1,2),(0,2,3)], 'petal' if leaf>0 else 'leaf')


def flag(x, y, top):
    def flag_depth(z):
        return y + .19*math.sin((top-z)*.74)
    vertices = []
    for row in range(17):
        z = top-row*.49
        for side in [-1,1]:
            vertices.append((x+side*2.25,flag_depth(z),z))
    faces = [(i,i+1,i+3,i+2) for i in range(0,len(vertices)-2,2)]
    mesh('Folded red Moroccan flag', vertices, faces, 'maroonCloth', True)
    points = []
    for i in range(6):
        angle = math.pi/2+i*math.tau*2/5
        z = top-3.78+math.sin(angle)*1.38
        points.append((x+math.cos(angle)*1.38,flag_depth(z)-.025,z))
    tube('Green embroidered pentagram', points, .085, 'flagGreen')
    tube('Flag support', [(x-2.8,y+.02,top+.12),(x+2.8,y+.02,top+.12)], .13, 'gold')


def awning(x, front, top, width):
    for strip in range(9):
        left = x-width/2+width*strip/9
        vertices = []
        for row in range(8):
            t = row/7
            z = top-2.9*t-.48*math.sin(t*math.pi)
            for dx in [0,width/9]:
                vertices.append((left+dx,front-5.7*t,z))
        faces = [(i,i+2,i+3,i+1) for i in range(0,len(vertices)-2,2)]
        mesh('Tensioned striped awning', vertices, faces, 'maroonCloth' if strip%2==0 else 'creamCloth', True)
    for side in [-1,1]:
        tube('Awning angled support', [(x+side*width*.48,front,top-2.7),
            (x+side*width*.48,front-5.7,top-2.9)], .12, 'iron')
    tube('Awning front rod', [(x-width/2,front-5.7,top-2.9),(x+width/2,front-5.7,top-2.9)], .13, 'cedar')


def souq():
    front = -8.7
    body = box('Rose plaster souq block',0,0,16.8,39,17.4,33.6,'roseStone',0)
    for x in [-11.1,0,11.1]:
        carve(body, opening('Arcaded shop recess',x,front-.1,.1,8.4,7.0,3.5,5.3,'recess'))
        band('Cobalt shop archivolt',x,front-.33,.08,8.15,6.96,3.41,.78,.68,'cobalt')
        opening('Recessed carved cedar shutter',x,front+5.0,.16,7.96,6.72,3.38,.24,'cedar')
    for x in [-11.1,11.1]:
        window(body,x,front,18.1,6.6,5.1,2.9)
        kit.balcony(x,front-.21,17.92)
        lantern(x-4.7,front-.16,16.25)
    awning(0,front-.52,14.1,18)
    flag(.2,front-.67,31.3)
    for x in [-15.3,15.3]:
        kit.planter(x,front-4.1)
        flowers(x,front-4.1,3.55,2.18,int(x+30))
    for z in [31.3,33.5]:
        box('Souq stone cornice',0,0,z,40.2,18.7,.72,'limestone',.1)
    for x in range(-18,19,4):
        box('Crenellated roof tooth',x,.2,34.46,2.15,17.6,1.5,'roseStone',.07)
    for x in [-5.8,6.4]:
        box('Cedar market crate',x,front-3.8,1.26,3.2,2.65,2.52,'cedar',.09)
        for side in [-1,1]:
            diagonal_brace('Crate diagonal brace',(x,front-5.18,1.28),3.65,.13,.25,'cargoOak',side*.55)
    return 'souq-corner'


def terrace():
    front = -9.0
    base = box('Ochre corner residence',0,0,20,35,18,40,'ochreStone',0)
    for x in [-9.2,8.2]:
        window(base,x,front,16.2,6.4,5.0,2.9)
    window(base,5,front,28.6,5.3,4.9,3.0)
    carve(base,opening('Carved entrance recess',-6.7,front-.08,.1,8.2,7.2,4.1,4.4,'recess'))
    opening('Terrace cedar entry',-6.7,front+4.0,.24,7.9,7.03,3.98,.22,'cedar')
    band('Carved stone terrace entry',-6.7,front-.47,.11,8.02,7.16,4.04,1.2,.82,'limestone')
    kit.balcony(-9.2,front-.26,15.94)
    lantern(9.5,front-.07,12.4)
    roof = box('Asymmetric rooftop pavilion',-6.2,3.8,46.6,18.6,10.4,13.4,'roseStone',0)
    window(roof,-6.2,-1.4,44.5,5.2,4.8,2.45)
    for x in [-13.1,-7.5,-1.9]:
        box('Terracotta roof cap',x,3.8,54.14,5.9,11.1,1.65,'terracotta',.12)
    for y in [-8.4,8.5]:
        box('Roof terrace parapet',.2,y,41.3,35.6,1.05,2.4,'ochreStone',.1)
        box('Parapet coping',.2,y,42.59,35.9,1.28,.37,'limestone',.07)
    for z in [13.5,26.7,39.9]:
        box('Residence projecting string course',0,0,z,35.8,18.7,.57,'limestone',.10)
    return 'roof-terrace'


def courtyard():
    # The open end faces the railway. The alley continues behind its flanking wings.
    front = -3.5
    body=box('Riad back arcade wall',0,4.4,14.9,38,15.8,29.8,'roseStone',0)
    for x in [-11.2,0,11.2]:
        carve(body,opening('Riad deep horseshoe bay',x,front-.12,.16,8.35,7.0,4.3,5.1,'recess'))
        band('Riad carved bay trim',x,front-.38,.15,8.18,6.94,4.22,1.1,.77,'limestone')
        opening('Riad recessed blue pane',x,front+4.71,.22,7.95,6.82,4.07,.2,'cobalt')
    for side in [-1,1]:
        box('Riad courtyard side wing',side*17.5,-8.1,9.3,7.4,10.3,18.6,'ochreStone',.2)
        box('Riad terrace coping',side*17.5,-8.1,18.86,8.1,10.7,.47,'limestone',.07)
        kit.column(side*13.8,-9.1,13.2)
        lantern(side*13.4,-5.0,14.8)
    box('Riad limestone paving',0,-8.95,.07,43.6,14.7,.14,'limestone',.02)
    lathe('Riad fountain stone basin',0,-10,[(3.1,.12),(3.3,.39),(3.45,1.2),(3.29,1.52),(2.82,1.5),(2.75,.76)],'teal',24)
    lathe('Fountain water surface',0,-10,[(2.78,1.16),(2.78,1.2)],'glass',24)
    lathe('Fountain ornamental stem',0,-10,[(.59,.68),(.67,1.08),(.27,1.7),(.31,2.65),(.58,2.91)],'limestone',18)
    for x in [-9.5,10]:
        kit.planter(x,-11.15,.17)
        flowers(x,-11.15,3.72,2.18,int(x+40))
    box('Riad roof cornice',0,4.4,29.85,39.2,16.66,.75,'limestone',.08)
    return 'riad-court'


def kasbah():
    # Irregular silhouette and battered tower walls. This sits behind a street.
    wall = box('Fortified kasbah curtain',0,0,15.6,47,16.38,31.2,'ochreStone',.15)
    front = -8.19
    for x in [-10.6,10.6]:
        window(wall,x,front,19.4,4.0,4.1,2.65)
    for x,z,base_width in [(-16.4,47.0,12.5),(18.1,53.4,11.6)]:
        shape=[]
        for height,width in [(0,base_width),(32,base_width*.88),(z,base_width*.78)]:
            shape.extend((x+sx*width/2,2.1+sy*width/2,height) for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)])
        faces=[(0,3,2,1),(8,9,10,11)]
        for ring in [0,4]:
            faces.extend((ring+i,ring+(i+1)%4,ring+(i+1)%4+4,ring+i+4) for i in range(4))
        mesh('Tapered kasbah tower',shape,faces,'roseStone',bevel=.13)
        box('Kasbah tower crown coping',x,2.1,z+.06,base_width*.88,base_width*.88,.66,'limestone',.07)
        for offset in [-1,0,1]:
            box('Kasbah tower merlon',x+offset*base_width*.27,2.1,z+1.36,1.8,base_width*.77,2.0,'roseStone',.07)
    for x in range(-13,14,4):
        box('Fortification stepped merlon',x,0,32.4,2.1,16.4,2.05,'ochreStone',.08)
    return 'kasbah-wall'


def bridge():
    body=box('Raised sandstone alley bridge',0,0,27.1,38,8.5,17.8,'roseStone',0)
    carve(body,opening('Open alley crossing',0,-4.47,18.01,28,2.9,11.5,9,'recess'))
    band('Bridge dimensional archivolt',0,-4.54,18.06,27.7,2.89,11.42,1.08,.71,'limestone')
    for side in [-1,1]:
        box('Bridge footing pier',side*16.25,0,9.2,6.5,9.6,18.4,'ochreStone',.1)
        box('Bridge pier cornice',side*16.25,0,17.86,7.12,10.2,.85,'limestone',.09)
    for y in [-4,4]:
        box('Bridge railing cap',0,y,39.2,38.4,.47,.57,'limestone',.08)
        for x in range(-17,18,3):
            box('Open bridge baluster',x,y,37.44,.53,.58,3.0,'ochreStone',.07)
    return 'alley-bridge'


def cargo():
    # Body fits the existing x ±7.7, roof 14, z ±38 support proxy.
    box('Cargo painted metal body',0,0,8.02,14.8,74.7,10.58,'cargoBlue',.48)
    box('Raised cargo roof',0,0,13.59,13.72,74.2,.82,'cargoBlue',.31)
    box('Cargo iron chassis',0,0,2.78,14.3,75.3,1.48,'iron',.13)
    for direction in [-1,1]:
        end=direction*37.39
        for x in [-5.7,5.7]:
            box('Cargo door outer steel jamb',x,end,8.06,.6,.72,9.0,'iron',.07)
        for i in range(10):
            x=-4.95+i*1.1
            box('Separate cargo oak plank',x,end+direction*.26,8.06,1.067,.41,8.44,'cargoOak',.035)
        for z in [3.86,12.26]:
            box('Cargo metal lintel',0,end+direction*.28,z,11.1,.61,.54,'iron',.04)
        for x in [-5.12,5.12]:
            for z in [5.54,10.61]:
                box('Raised cargo hinge',x,end+direction*.48,z,1.1,.23,.58,'gold',.055)
        for side in [-1,1]:
            diagonal_brace('Cargo door diagonal brace',(side*2.54,end+direction*.50,8.11),8.12,.11,.26,'cedar',side*.9)
        box('Door locking bar',0,end+direction*.50,8.1,.19,.12,7.7,'iron',.025)
    for side in [-1,1]:
        for y in [-27,-20,20,27]:
            wheel=lathe('Cargo steel wheel',0,0,[(1.43,-.5),(1.43,.4),(1.05,.59)],'iron',16)
            wheel.rotation_euler[1]=math.pi/2
            wheel.location=(side*6.49,y,1.46)
        for y in range(-32,33,8):
            box('Cargo side reinforcement',side*7.42,y,8.5,.21,.39,8.15,'cargoBlue',.06)
    return 'blue-cargo'


assets={
    'souq-corner':souq, 'roof-terrace':terrace, 'riad-court':courtyard,
    'kasbah-wall':kasbah, 'alley-bridge':bridge, 'blue-cargo':cargo,
}
parser=argparse.ArgumentParser()
parser.add_argument('--asset',required=True,choices=assets)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
kit.export_asset(assets[args.asset]())
