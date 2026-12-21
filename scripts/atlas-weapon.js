// Optional local presentation extension. The original axe remains the parent and
// controls visibility, timing and motion. No second attack or hit test.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {dressRing as dressBase} from '../web/atlas-gallery.js';

function buildHaft(){
 const parts=[];
 function finish(g,tint){
  const rgb=new T.Color(tint),v=g.index?g.toNonIndexed():g;
  if(v!==g)g.dispose();
  const a=new Float32Array(v.attributes.position.count*3);
  for(let k=0;k<a.length;k+=3)rgb.toArray(a,k);
  v.setAttribute('color',new T.BufferAttribute(a,3));
  parts.push(v);
 }
 const brass=0xffbb49,iron=0x324453,edge=0xc0dadf;
 // Distances measured from the hand socket in the host's weapon frame.
 const profile=[[.037,-.88],[.049,-.84],[.047,-.56],[.033,-.49],[.036,-.18],[.048,-.10],[.043,.045]];
 finish(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),12),0x69311f);
 for(const y of [-.85,-.525,-.49,-.19,-.14,-.095,-.05]){
  finish(new T.TorusGeometry(.045,.011,5,14).rotateX(Math.PI/2).translate(0,y,0),brass);
 }
 function blade(shape,width,color){
  const bevel=.006;
  finish(new T.ExtrudeGeometry(shape,{depth:width,curveSegments:8,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel})
    .translate(0,0,-width/2).rotateY(-Math.PI/2).translate(0,-.7,0),color);
 }
 const head=new T.Shape();
 head.moveTo(-.115,-.09);head.lineTo(.045,-.11);
 head.quadraticCurveTo(.16,-.127,.255,-.196);
 head.quadraticCurveTo(.352,0,.245,.215);
 head.bezierCurveTo(.19,.11,.12,.08,.04,.085);
 head.lineTo(-.115,.09);head.closePath();blade(head,.092,iron);
 const bevel=new T.Shape();bevel.moveTo(.255,-.196);
 bevel.quadraticCurveTo(.352,0,.245,.215);bevel.lineTo(.215,.165);
 bevel.quadraticCurveTo(.303,0,.22,-.17);bevel.closePath();blade(bevel,.099,edge);
 const inlay=new T.Shape();
 for(let j=0;j<16;j++){
  const r=j%2?.032:.064,a=j*Math.PI/8;
  inlay[j?'lineTo':'moveTo'](.142+Math.cos(a)*r,Math.sin(a)*r);
 }
 inlay.closePath();blade(inlay,.104,brass);
 for(const sign of [-1,1]){
  finish(new T.CylinderGeometry(.053,.053,.014,12).rotateZ(Math.PI/2).translate(sign<0?-.071:.271,-.7,0),brass);
 }
 const merged=mergeGeometries(parts);parts.forEach(p=>p.dispose());
 return new T.Mesh(merged,new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.49}));
}
export function dressRing(scene,fighters,low){
 dressBase(scene,fighters,low);
 const haft=buildHaft();
 for(const f of fighters){
  const detail=haft.clone();detail.name='Atlas axe haft';
  detail.position.copy(f.axe.position).negate();
  f.axe.add(detail);
 }
}
