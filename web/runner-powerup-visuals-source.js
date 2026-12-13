import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const KINDS=['boots','magnet','jetpack','multiplier','board','boost'];
const LIMIT=12;
const GOLD=0xf3c66b,EMERALD=0x078d72,PURPLE=0x743bc4,INK=0x162b35;
const WARM=0xffdc8e,MINT=0x77ffe0;

// Every piece is authored here. Bake color and transforms once, then merge to
// one metal/enamel draw and one luminous draw per kind, shared by all instances.
export function sculptRunnerPowerups(low) {
  const models=new Map(),sources=new Map();
  const source=(key,make)=>{if(!sources.has(key))sources.set(key,make());return sources.get(key);};
  // One bevel segment keeps the many small gold inlays inexpensive on phones.
  const box=()=>source('box',()=>new RoundedBoxGeometry(1,1,1,1,.12));
  const cylinder=()=>source('cylinder',()=>new THREE.CylinderGeometry(1,1,1,low?8:12));
  const gem=()=>source('gem',()=>new THREE.OctahedronGeometry(1));
  const sphere=()=>source('sphere',()=>new THREE.SphereGeometry(1,low?8:12,low?6:8));
  const torus=(arc=Math.PI*2)=>source('torus'+arc,()=>new THREE.TorusGeometry(1,.1,low?4:6,low?16:24,arc));
  const matrix=new THREE.Matrix4(),quaternion=new THREE.Quaternion();
  const position=new THREE.Vector3(),scale=new THREE.Vector3(),euler=new THREE.Euler();
  function model(name,draw) {
    const pieces=[[],[]];
    const part=(geometry,color,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,lit=false)=>{
      let g=geometry.clone();
      if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
      position.set(x,y,z);scale.set(sx,sy,sz);quaternion.setFromEuler(euler.set(rx,ry,rz));
      matrix.compose(position,quaternion,scale);g.applyMatrix4(matrix);
      const c=new THREE.Color(color),colors=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3){colors[i]=c.r;colors[i+1]=c.g;colors[i+2]=c.b;}
      g.setAttribute('color',new THREE.BufferAttribute(colors,3));pieces[lit?1:0].push(g);
    };
    draw(part);
    const merged=pieces.map(list=>{if(!list.length)return null;const g=mergeGeometries(list);list.forEach(p=>p.dispose());g.computeBoundingSphere();return g;});
    models.set(name,merged);
  }
  const shoe=source('shoe',()=>{
    // A curved babouche toe, deep sole and upright ankle are visible in profile.
    const s=new THREE.Shape();s.moveTo(-.32,0);s.lineTo(.33,0);
    s.quadraticCurveTo(.58,.04,.52,.24);s.quadraticCurveTo(.40,.10,.20,.14);
    s.lineTo(.10,.39);s.lineTo(-.29,.39);s.closePath();
    const g=new THREE.ExtrudeGeometry(s,{depth:.30,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.025,curveSegments:low?4:8});
    g.rotateY(-Math.PI/2);g.translate(.15,0,0);return g;
  });
  function boot(p,x) {
    p(shoe,EMERALD,x,0,0);p(box(),GOLD,x,.035,.08,.39,.075,.87);
    p(box(),PURPLE,x,.34,-.10,.39,.13,.38);
    p(box(),GOLD,x,.405,-.10,.41,.04,.40);
    p(gem(),MINT,x,.25,.18,.09,.11,.06,0,0,0,true);
    for(const side of [-1,1])p(box(),GOLD,x+side*.23,.20,-.10,.11,.07,.34,0,0,side*.42);
  }
  function lantern(p,x,y,z) {
    for(const side of [-1,1])p(cylinder(),GOLD,x,y+side*.28,z,.22,.12,.22);
    p(cylinder(),WARM,x,y,z,.175,.46,.175,0,0,0,true);
    for(let n=0;n<4;n++){const a=n*Math.PI/2;p(box(),GOLD,x+Math.cos(a)*.19,y,z+Math.sin(a)*.19,.035,.58,.035);}
    p(sphere(),EMERALD,x,y+.37,z,.24,.17,.24);
    p(cylinder(),GOLD,x,y-.40,z,.14,.15,.14);
    p(gem(),MINT,x,y-.57,z,.10,.20,.10,0,0,0,true);
  }
  model('boot',p=>boot(p,0));
  model('boots',p=>{boot(p,-.27);boot(p,.27);});
  model('magnet',p=>{
    // Genuine U silhouette: open upper mouth, two chunky luminous pole faces.
    p(torus(Math.PI),PURPLE,0,.08,0,.47,.47,1.5,0,0,Math.PI);
    for(const side of [-1,1]){
      p(box(),EMERALD,side*.47,.30,0,.18,.46,.30);
      p(box(),GOLD,side*.47,.48,0,.23,.13,.34);
      p(box(),side<0?MINT:WARM,side*.47,.56,0,.18,.06,.26,0,0,0,true);
      p(gem(),GOLD,side*.47,.22,.18,.07,.10,.05);
    }
    p(gem(),GOLD,0,-.38,.06,.15,.16,.11);
  });
  model('jetpack',p=>{
    p(box(),PURPLE,0,.07,0,.42,.74,.30);p(box(),GOLD,0,.07,.17,.29,.60,.07);
    for(const x of [-.36,.36]){lantern(p,x,.03,0);p(box(),EMERALD,x*.52,.28,.08,.24,.09,.17,0,0,x<0?-.3:.3);}
    p(torus(),GOLD,0,.56,0,.18,.18,.65);
    p(gem(),MINT,0,.10,.24,.13,.20,.06,0,0,0,true);
    for(const x of [-.14,.14])p(box(),INK,x,.08,-.20,.07,.61,.07);
  });
  model('multiplier',p=>{
    // The icon itself is extruded geometry: a large X followed by an angular 2.
    p(torus(),GOLD,0,.03,-.10,.76,.76,1.4);
    p(gem(),PURPLE,0,.03,-.13,.60,.60,.12,0,0,Math.PI/4);
    for(const angle of [-.64,.64])p(box(),WARM,-.31,.02,.10,.10,.53,.15,0,0,angle,true);
    const points=[[.05,.31],[.46,.31],[.46,.08],[.08,-.23],[.49,-.23]];
    for(let i=1;i<points.length;i++){
      const [ax,ay]=points[i-1],[bx,by]=points[i],length=Math.hypot(bx-ax,by-ay);
      p(box(),MINT,(ax+bx)/2,(ay+by)/2,.12,.105,length+.045,.15,0,0,-Math.atan2(bx-ax,by-ay),true);
    }
    for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])p(gem(),EMERALD,Math.cos(a)*.76,.03+Math.sin(a)*.76,0,.10,.10,.10);
  });
  model('board',p=>{
    // Thick flying carpet, upturned ends, woven rails and inset eight-point tile.
    p(box(),PURPLE,0,0,0,.84,.09,1.35);
    for(const x of [-.42,.42])p(box(),GOLD,x,.035,0,.05,.045,1.38);
    for(const side of [-1,1]){
      p(box(),EMERALD,0,.065,side*.69,.86,.09,.26,side*.22);
      for(const x of [-.32,-.16,0,.16,.32])p(box(),GOLD,x,.02,side*.89,.045,.05,.22,side*.20);
    }
    for(const angle of [0,Math.PI/4])p(box(),GOLD,0,.075,0,.43,.035,.43,0,angle);
    p(gem(),MINT,0,.10,0,.22,.045,.30,0,0,0,true);
    for(const z of [-.43,.43])p(box(),EMERALD,0,.07,z,.55,.035,.15);
    for(const x of [-.30,.30])p(box(),MINT,x,-.075,0,.04,.035,.93,0,0,0,true);
  });
  const spring=source('spring',()=>{
    const points=[],turns=low?4:5,steps=turns*(low?10:14);
    for(let i=0;i<=steps;i++){const t=i/steps,a=t*turns*Math.PI*2;points.push(new THREE.Vector3(Math.cos(a)*.21,t*.63-.34,Math.sin(a)*.21));}
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),steps,.045,low?4:5,false);
  });
  model('boost',p=>{
    p(cylinder(),PURPLE,0,-.43,0,.34,.12,.28);
    p(spring,GOLD);p(cylinder(),EMERALD,0,.36,0,.35,.12,.28);
    p(box(),GOLD,0,.44,0,.74,.08,.30);
    p(cylinder(),GOLD,0,.63,0,.055,.35,.055);
    p(box(),PURPLE,0,.80,0,.62,.10,.14);
    p(gem(),MINT,0,-.56,0,.17,.13,.17,0,0,0,true);
  });
  for(const g of sources.values())g.dispose();
  return models;
}

/** Visuals only; caller owns collection, durations, collision and movement.
 * sync: known kinds, finite lane/distance/y, milliseconds. First 12 visible valid
 * items win; no item mutation. actor must run AFTER mixer/IK each frame.
 * Actor roots may coexist; call releaseActor before removing/replacing a root.
 */
export function createRunnerPowerupVisuals(scene,{low=false}={}) {
  const models=sculptRunnerPowerups(low),metal=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.62,roughness:.31});
  const glow=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const materials=[metal,glow],group=new THREE.Group();group.name='runner-powerup-pickups';scene.add(group);
  const batches=new Map(),actors=new Map(),dummy=new THREE.Object3D();
  const rootInverse=new THREE.Matrix4(),frame=new THREE.Matrix4(),frameInverse=new THREE.Matrix4(),relative=new THREE.Matrix4();
  const position=new THREE.Vector3(),scale=new THREE.Vector3(),quaternion=new THREE.Quaternion();
  const unit=new THREE.Vector3(1,1,1),up=new THREE.Vector3(0,1,0),forward=new THREE.Vector3(),right=new THREE.Vector3(),footUp=new THREE.Vector3(),toePosition=new THREE.Vector3();
  let disposed=false;
  for(const kind of KINDS){
    const meshes=models.get(kind).map((g,i)=>{
      if(!g)return null;const mesh=new THREE.InstancedMesh(g,materials[i],LIMIT);
      mesh.name='powerup-'+kind+(i?'-glow':'');mesh.count=0;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mesh);return mesh;
    });batches.set(kind,{meshes,count:0});
  }
  function sync(items,reference,elapsed) {
    if(disposed)return;
    for(const batch of batches.values())batch.count=0;
    const time=Number.isFinite(elapsed)?elapsed*.001:0;
    let count=0;
    if(Number.isFinite(reference)&&Array.isArray(items))for(const item of items){
      if(count===LIMIT)break;
      if(!item||!batches.has(item.kind)||!Number.isFinite(item.lane)||Math.abs(item.lane)>1||!Number.isFinite(item.distance))continue;
      const z=reference-item.distance,y=Number.isFinite(item.y)?item.y:1.05;
      if(z < -112||z>12)continue;
      const batch=batches.get(item.kind),phase=item.distance*.37+item.lane;
      dummy.position.set(item.lane*2.25,y+Math.sin(time*2.7+phase)*.10,z);
      dummy.rotation.set(item.kind==='board'?.22:0,.25+Math.sin(time*1.1+phase)*.55,Math.sin(time*1.9+phase)*.06);
      dummy.scale.setScalar(1.08);dummy.updateMatrix();
      for(const mesh of batch.meshes)mesh?.setMatrixAt(batch.count,dummy.matrix);
      batch.count++;count++;
    }
    for(const {meshes,count:visible} of batches.values())for(const mesh of meshes)if(mesh){mesh.count=visible;mesh.instanceMatrix.needsUpdate=true;}
  }
  function accessory(name,model,parent) {
    const root=new THREE.Group();root.name='powerup-accessory-'+name;root.visible=false;
    models.get(model).forEach((g,i)=>{if(g){const mesh=new THREE.Mesh(g,materials[i]);mesh.frustumCulled=false;root.add(mesh);}});
    parent.add(root);return root;
  }
  function inScene(root){for(let node=root;node;node=node.parent)if(node===scene)return true;return false;}
  function prepare(root) {
    const layer=new THREE.Group();layer.name='runner-powerup-accessories';layer.matrixAutoUpdate=false;
    const feet=[['foot_l','LeftFoot'],['foot_r','RightFoot']].map(names=>names.map(n=>root.getObjectByName(n)).find(n=>n?.isBone));
    const toes=[['toe_l','ball_l','LeftToeBase'],['toe_r','ball_r','RightToeBase']].map(names=>names.map(n=>root.getObjectByName(n)).find(n=>n?.isBone));
    const findBone=names=>names.map(n=>root.getObjectByName(n)).find(n=>n?.isBone);
    const chest=findBone(['chest','spine_05','Spine2','spine_03','spine_02']);
    const neck=findBone(['neck','neck_01','Neck']);
    const shoulders=[findBone(['clavicle_l','LeftShoulder']),findBone(['clavicle_r','RightShoulder'])];
    const pelvis=findBone(['pelvis','Hips']);
    const boots=feet.map((_,i)=>accessory('boot-'+i,'boot',layer));
    const springs=feet.map((_,i)=>accessory('spring-'+i,'boost',layer));
    const magnet=accessory('magnet','magnet',layer),jetpack=accessory('jetpack','jetpack',layer),board=accessory('board','board',layer);
    root.add(layer);
    const state={layer,feet,toes,chest,neck,shoulders,pelvis,boots,springs,magnet,jetpack,board,mounted:inScene(root)};
    actors.set(root,state);return state;
  }
  function footPose(attachment,bone,toe,index,size,offsetY) {
    if(bone){
      relative.multiplyMatrices(frameInverse,bone.matrixWorld);relative.decompose(position,quaternion,scale);quaternion.normalize();
      // Toe direction removes incompatible FBX/glTF bind-axis conventions while
      // retaining pitch. Do not inherit raw centimetre-scale bone matrices.
      if(toe){
        toePosition.setFromMatrixPosition(toe.matrixWorld).applyMatrix4(frameInverse);
        forward.subVectors(toePosition,position);
        if(forward.lengthSq()>1e-8){
          forward.normalize();right.crossVectors(up,forward);
          if(right.lengthSq()>1e-6){right.normalize();footUp.crossVectors(forward,right);relative.makeBasis(right,footUp,forward);quaternion.setFromRotationMatrix(relative);}
        }
      }
    }else{position.set(index===0?-.16:.16,.10,0);quaternion.identity();}
    attachment.position.copy(position);attachment.quaternion.copy(quaternion);attachment.scale.setScalar(size);
    // Translation is in the shoe's frame, expressed in normalized metres.
    attachment.translateY(offsetY);attachment.translateZ(-.045);
  }
  function actor(root,effects={},elapsed=0) {
    if(disposed||!root?.isObject3D)return;
    // Safety net for previously mounted, now detached actor replacements. Two
    // live scene actors are retained independently; explicit release is preferred.
    for(const [old,state] of actors)if(old!==root&&state.mounted&&!inScene(old))releaseActor(old);
    const state=actors.get(root)||prepare(root),time=Number.isFinite(elapsed)?elapsed*.001:0;
    state.mounted=state.mounted||inScene(root);
    root.updateWorldMatrix(true,true);
    if(Math.abs(root.matrixWorld.determinant())<1e-12){state.layer.visible=false;return;}
    root.matrixWorld.decompose(position,quaternion,scale);quaternion.normalize();
    // This layer is unit scale in world space, including when root itself or a
    // parent has a tiny/nonuniform scale. Original root/bone transforms stay intact.
    frame.compose(position,quaternion,unit);frameInverse.copy(frame).invert();
    rootInverse.copy(root.matrixWorld).invert();state.layer.matrix.multiplyMatrices(rootInverse,frame);
    state.layer.matrixWorldNeedsUpdate=true;state.layer.visible=true;
    for(let i=0;i<2;i++){
      state.boots[i].visible=!!effects.boots;state.springs[i].visible=!!effects.boost;
      if(effects.boots)footPose(state.boots[i],state.feet[i],state.toes[i],i,.60,-.065);
      if(effects.boost)footPose(state.springs[i],state.feet[i],state.toes[i],i,.25,-.12);
    }
    state.magnet.visible=!!effects.magnet;state.jetpack.visible=!!effects.jetpack;state.board.visible=!!effects.board;
    position.set(0,1.20,0);
    if(state.chest)position.setFromMatrixPosition(state.chest.matrixWorld).applyMatrix4(frameInverse);
    quaternion.identity();
    if(state.chest&&state.neck){
      toePosition.setFromMatrixPosition(state.neck.matrixWorld).applyMatrix4(frameInverse);
      footUp.subVectors(toePosition,position);right.set(1,0,0);
      if(state.shoulders[0]&&state.shoulders[1]){
        right.setFromMatrixPosition(state.shoulders[1].matrixWorld).applyMatrix4(frameInverse);
        toePosition.setFromMatrixPosition(state.shoulders[0].matrixWorld).applyMatrix4(frameInverse);right.sub(toePosition);
      }
      forward.crossVectors(right,footUp);
      if(right.lengthSq()>1e-8&&forward.lengthSq()>1e-8){
        // Imported rigs can label left/right along opposite bind X axes. The
        // normalized runner model faces +Z; keep its pack on the rear side.
        if(forward.z<0){right.negate();forward.negate();}
        right.normalize();forward.normalize();footUp.crossVectors(forward,right).normalize();
        relative.makeBasis(right,footUp,forward);quaternion.setFromRotationMatrix(relative);
      }
    }
    // Anatomical axes keep the pack on a bending torso without inheriting the
    // model-specific chest bind axes or modifying an authored animation pose.
    state.jetpack.position.copy(position);state.jetpack.quaternion.copy(quaternion);
    state.jetpack.translateY(-.08);state.jetpack.translateZ(-.28);state.jetpack.rotateY(Math.PI);state.jetpack.scale.setScalar(.68);
    position.set(0,.86,0);
    if(state.pelvis)position.setFromMatrixPosition(state.pelvis.matrixWorld).applyMatrix4(frameInverse);
    state.magnet.position.set(position.x+.31,position.y,position.z+.15);state.magnet.scale.setScalar(.40);state.magnet.rotation.z=-.15;
    state.board.position.set(0,-.04,0);state.board.scale.set(1.25,1,1.15);state.board.rotation.z=Math.sin(time*3)*.025;
    state.layer.updateWorldMatrix(false,true);
  }
  function releaseActor(root) {
    const state=actors.get(root);if(!state)return;
    state.layer.removeFromParent();state.layer.clear();actors.delete(root);
  }
  function dispose() {
    if(disposed)return;disposed=true;
    for(const root of actors.keys())releaseActor(root);
    group.removeFromParent();
    for(const {meshes} of batches.values())for(const mesh of meshes)mesh?.dispose();
    group.clear();batches.clear();
    for(const pair of models.values())for(const geometry of pair)geometry?.dispose();
    models.clear();materials.forEach(m=>m.dispose());
  }
  return {sync,actor,releaseActor,dispose};
}
