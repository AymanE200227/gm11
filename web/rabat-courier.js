import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const courier={id:'rabat-courier',name:'ساعي الرباط',practiceOnly:true};
const red=0xe63335,wine=0x991932,navy=0x152744,teal=0x00967c,amber=0xff9616,lemon=0xffd452;
const skin=0xb95f38,ink=0x221c2c,white=0xfff3d6;

// Rigidly weighted low-poly parts. The one skinned draw follows the same foot,
// shoulder and chest attachment conventions as the original power-up layer.
export function createCourier(outfit){
  const kit={'kasbah-guard':0x821935,'kasbah-jade':0x006759,'kasbah-blue':0x224c97,'kasbah-saffron':0xffb438}[outfit];
  const red=kit||0xe63335,navy=kit||0x152744,amber=kit||0xff9616,teal=kit?0xe7ad47:0x00967c;

  const root=new T.Group(),bones=[],parts=[],limbs=[];
  function bone(parent,name,x,y,z){
    const b=new T.Bone();b.name=name;b.position.set(x,y,z);
    parent.add(b);bones.push(b);return b;
  }
  function add(b,color,geometry,x,y,z,tilt=0){
    b.updateWorldMatrix(true,false);
    const g=geometry.index?geometry.toNonIndexed():geometry;
    if(g!==geometry)geometry.dispose();
    g.rotateZ(tilt).translate(x,y,z).applyMatrix4(b.matrixWorld);
    g.deleteAttribute('uv');
    const count=g.attributes.position.count,ids=new Uint16Array(count*4),weights=new Float32Array(count*4);
    const rgb=new Float32Array(count*3),c=new T.Color(color),index=bones.indexOf(b);
    for(let i=0;i<count;i++){c.toArray(rgb,3*i);ids[i*4]=index;weights[i*4]=1}
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));parts.push(g);
  }
  const oval=(b,c,x,y,z,w,h,d)=>add(b,c,new T.SphereGeometry(1,10,7).scale(w,h,d),x,y,z);
  const box=(b,c,x,y,z,w,h,d,a)=>add(b,c,new T.BoxGeometry(w,h,d),x,y,z,a);
  const band=(b,c,y,r,t,h)=>add(b,c,new T.CylinderGeometry(r,t,h,10),0,y,0);
  const hips=bone(root,'Hips',0,.82,0),chest=bone(hips,'Spine2',0,.08,0);
  const neck=bone(chest,'Neck',0,.445,0),head=bone(neck,'Head',0,.14,.026);
  oval(hips,navy,0,0,0,.217,.14,.15);
  oval(chest,amber,0,.185,0,.246,.305,.162);
  oval(chest,teal,0,.015,0,.23,.082,.162);
  box(chest,white,0,.22,.16,.018,.35,.015);
  oval(chest,red,0,.415,-.053,.25,.094,.203);
  // The courier bag has a woven eight-pointed brass clasp and leather edging.
  if(kit){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      box(chest,lemon,.081*Math.sin(a),.21+.081*Math.cos(a),-.164,.067,.017,.018,-a);
      box(chest,lemon,.118*Math.sin(a),.21+.118*Math.cos(a),-.152,.03,.03,.021,a+.785);
    }
    box(chest,lemon,0,.21,-.173,.074,.074,.013,.785);
  }else{
  box(chest,navy,0,.19,-.19,.38,.41,.16);
  box(chest,teal,0,.21,-.23,.353,.361,.127);
  box(chest,0x065b55,0,.14,-.293,.294,.165,.037);
  box(chest,lemon,0,.217,-.316,.29,.02,.016);
  for(const angle of [0,Math.PI/4])box(chest,lemon,0,.285,-.307,.084,.084,.02,angle);
  box(chest,red,0,.285,-.321,.057,.057,.012,Math.PI/4);
  }
  oval(head,skin,0,0,0,.24,.235,.229);
  oval(head,ink,0,.058,-.055,.258,.234,.218);
  oval(head,red,0,.18,-.012,.286,.16,.274);
  oval(head,wine,0,.138,.172,.267,.034,.247);
  oval(head,red,0,.15,.178,.267,.03,.245);
  box(head,lemon,0,.236,.235,.083,.081,.025,Math.PI/4);
  oval(head,lemon,0,.338,0,.036,.017,.036);
  box(head,wine,0,.118,-.269,.16,.053,.02);
  box(head,lemon,0,.118,-.284,.057,.047,.02);
  oval(head,0x9d492e,0,-.049,.224,.039,.033,.03);
  oval(head,ink,0,-.114,.192,.06,.018,.012);
  oval(head,white,0,-.109,.198,.041,.009,.01);
  for(const s of [-1,1]){
    const prefix=s===1?'Left':'Right';
    oval(head,white,s*.091,.003,.202,.054,.072,.023);
    oval(head,ink,s*.088,.003,.224,.033,.052,.014);
    oval(head,white,s*.08,.028,.237,.012,.015,.007);
    box(head,ink,s*.101,.087,.209,.104,.022,.022,s*.12);
    oval(head,navy,s*.24,.006,-.012,.054,.104,.101);
    oval(head,lemon,s*.267,.006,-.012,.048,.084,.084);
    box(chest,teal,s*.147,.25,.106,.059,.38,.071,s*-.12);
    const arm=bone(chest,prefix+'Shoulder',s*.247,.353,0);
    const elbow=bone(arm,prefix+'ForeArm',0,-.265,0);
    const hand=bone(elbow,prefix+'Hand',0,-.235,0);
    oval(arm,amber,0,-.109,0,.106,.193,.109);
    band(arm,white,-.16,.101,.098,.04);
    oval(elbow,amber,0,-.087,0,.088,.172,.089);
    band(elbow,teal,-.191,.083,.077,.06);
    oval(hand,skin,0,-.052,.006,.078,.096,.074);
    oval(hand,skin,-s*.057,-.033,.049,.035,.058,.044);
    const thigh=bone(hips,prefix+'UpLeg',s*.113,0,0);
    const knee=bone(thigh,prefix+'Leg',0,-.36,0);
    const foot=bone(knee,prefix+'Foot',0,-.351,0);
    bone(foot,prefix+'ToeBase',0,-.046,.161);
    oval(thigh,navy,0,-.152,0,.118,.244,.128);
    box(thigh,teal,s*.107,-.178,0,.023,.183,.102);
    band(knee,navy,-.12,.102,.074,.33);
    band(knee,white,-.286,.073,.067,.115);
    band(knee,red,-.277,.076,.073,.025);
    oval(foot,red,0,-.015,.06,.108,.088,.184);
    box(foot,white,0,-.08,.061,.194,.055,.324);
    box(foot,lemon,0,-.023,-.095,.164,.032,.028);
    box(foot,white,0,.046,.129,.139,.024,.047);
    limbs.push({s,arm,elbow,thigh,knee,foot});
  }
  if(kit)head.scale.setScalar(.69);
  const geometry=mergeGeometries(parts);for(const g of parts)g.dispose();
  const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.78});
  const mesh=new T.SkinnedMesh(geometry,material);
  root.add(mesh);root.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));mesh.frustumCulled=false;mesh.castShadow=true;
  let phase=0,clock=0,stride=0,slide=0,air=0,board=0,fly=0;
  const {damp,lerp}=T.MathUtils;
  function update(dt,p){
    clock+=dt;
    const airborne=p.y>.06;
    const active=p.running&&!p.sliding&&!airborne&&!p.riding&&!p.flying;
    stride=damp(stride,active?1:0,21,dt);
    slide=damp(slide,p.sliding?1:0,32,dt);
    air=damp(air,airborne&&!p.flying?1:0,19,dt);
    board=damp(board,p.riding?1:0,18,dt);
    fly=damp(fly,p.flying?1:0,16,dt);
    phase=(phase+dt*Math.min(17,8+(p.speed||10)*.52)*stride)%(Math.PI*2);
    const beat=Math.sin(phase)*stride;
    const height=.811-.045*Math.cos(2*phase);
    hips.position.y=lerp(lerp(.819,height,stride)-.051*board,.204,slide);
    chest.position.y=.08+.009*Math.sin(clock*3)*(1-stride);
    hips.rotation.y=.12*beat+board*.86;
    chest.rotation.set(.21*stride-.76*slide+.18*air+.34*fly+(p.hit?.22:0),-.28*beat-board*.65,-.065*beat);
    head.rotation.set(-.12*stride+.42*slide-.23*fly,.12*beat+.13*(1-stride)*Math.sin(clock*1.7),.035*Math.sin(clock*2));
    for(const {s,arm,elbow,thigh,knee,foot} of limbs){
      const swing=s*beat,fold=Math.max(0,-s*Math.cos(phase))*stride;
      // Solve the sagittal two-link chain for an ankle target. The inside
      // portion of stance stays planted while the other foot folds behind.
      const forward=lerp(-.035+.41*swing,s>0?.694:.482,slide);
      const lift=(.36*fold+.065*Math.max(0,Math.abs(swing)-.65))*(1-slide);
      const down=hips.position.y-.109-lift;
      const bend=Math.acos(T.MathUtils.clamp((down*down+forward*forward-.36**2-.351**2)/(.72*.351),-1,1));
      thigh.rotation.x=-Math.atan2(forward,down)-Math.atan2(.351*Math.sin(bend),.36+.351*Math.cos(bend));
      knee.rotation.x=bend;
      thigh.rotation.x+=-air*(s>0?1.31:.41)+.26*fly;
      knee.rotation.x+=air*(s>0?.84:1.33)+.25*fly;
      foot.rotation.x=-thigh.rotation.x-knee.rotation.x+.67*fold*(1-slide)+air*.32;
      arm.rotation.set(.32*stride+.93*swing-.28*air-.39*slide,0,s*(.15+.88*board+1.09*fly+.29*air));
      elbow.rotation.x=-.16-1.16*stride-.74*air-.35*slide;
    }
  }
  return {id:outfit||courier.id,root,hips,floor:0,ownedMaterials:new Set([material]),update,
    diagnostics:()=>({id:courier.id,bones:bones.length,slide,air,stride}),
    dispose(){mesh.skeleton.dispose();geometry.dispose();material.dispose()}};
}
