"""Bake distant silhouettes from the editable authored kit, retaining near assets."""
import argparse
from pathlib import Path
import sys
import bpy
import bmesh
sys.path.insert(0,str(Path(__file__).resolve().parent))
from medina_gltf import finalize
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument("targets",nargs="*")
parser.add_argument("--review-dir",type=Path,help="Read masters and write GLBs in an isolated directory.")
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
masters=args.review_dir.resolve() if args.review_dir else ROOT/"reference/artwork/medina"
out=masters if args.review_dir else ROOT/"web/games/subway-surfers-clone/assets/medina"
for name,ratio,suffix in [("carved-facade",.08,"far"),("carved-facade",.28,"lod"),("imperial-gateway",.35,"lod"),("date-palm",.28,"far"),("imperial-minaret",.22,"far")]:
    if args.targets and name+'-'+suffix not in args.targets:continue
    bpy.ops.wm.open_mainfile(filepath=str(masters/(name+".blend")))
    objects=list(bpy.data.collections["Runtime merged asset"].objects)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.hide_set(False)
        obj.select_set(True)
        if name=="carved-facade" and suffix=="far" and obj.data.materials[0].name in {"gold","teal","ivoryTile"}:
            # Sub-pixel rosettes and gilt railing insets are omitted only in
            # the >280-unit silhouette. Near/medium assets retain every piece.
            obj.select_set(False)
            continue
        # Boolean-cut masonry and layered limestone need their exact mating
        # surfaces; collapsing them introduced coplanar overlaps in native QA.
        protected=((suffix=="lod" or name=="imperial-minaret") and obj.data.materials[0].name in
            ({"plaster","limestone","ivoryTile"} if name=="imperial-gateway" else {"plaster"}))
        coarse_rail=name=="carved-facade" and suffix=="far" and obj.data.materials[0].name=="cedar"
        protected=protected or coarse_rail
        if not protected:
            modifier=obj.modifiers.new("Distant silhouette","DECIMATE")
            modifier.ratio=ratio
            modifier.use_collapse_triangulate=True
            bpy.context.view_layer.objects.active=obj
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        if suffix=="far":
            # Single-triangle remnants no longer connect to the distant model.
            bm=bmesh.new();bm.from_mesh(obj.data)
            seen=set();remove=[];baluster=0
            for vertex in bm.verts:
                if vertex in seen:continue
                component=set();todo=[vertex]
                while todo:
                    current=todo.pop()
                    if current in component:continue
                    component.add(current);seen.add(current)
                    todo.extend(edge.other_vert(current) for edge in current.link_edges)
                faces={face for v in component for face in v.link_faces}
                if len(faces)==1:remove.extend(component)
                if coarse_rail:
                    lo=[min(v.co[i] for v in component) for i in range(3)]
                    hi=[max(v.co[i] for v in component) for i in range(3)]
                    if hi[0]-lo[0]<.6 and hi[1]-lo[1]<.6 and 2<hi[2]-lo[2]<3 and hi[1]<-9:
                        if baluster%3:remove.extend(component)
                        baluster+=1
            bmesh.ops.delete(bm,geom=remove,context="VERTS")
            bm.to_mesh(obj.data);bm.free();obj.data.update()
    bpy.context.view_layer.objects.active=objects[0]
    target=out/(name+"-"+suffix+".glb")
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,
        export_animations=False,export_apply=True,export_yup=True,export_vertex_color="ACTIVE")
    finalize(target)
    print("MEDINA_LOD",name,target.stat().st_size,flush=True)
