import * as T from 'three';
import {actionIndex} from './catch-action.js';
import {HAZARDS,courseIndex,CHASE} from '../web/chase-simulation.js';

// Four simultaneous rows fit between the far plane (-57) and the camera,
// including the train's tail. Two hazards can share a row. Keep headroom
// for jumping and camera changes without ever expanding a pool in play.
const capacity=12;
const kinds=Object.keys(HAZARDS);

export function createStreetPool(scene,factory,actors,coins,camera){
 const batches=[],templates=Object.create(null);
 const dummy=new T.Object3D(),world=new T.Matrix4(),matrix=new T.Matrix4();
 const batchByGeometry=new Map();
 for(const kind of kinds){
  const template=factory.create(kind),parts=templates[kind]=[];
  template.updateMatrixWorld(true);
  template.traverse(n=>{
   if(!n.isMesh||n.material.transparent&&n.geometry.type==='PlaneGeometry')return;
   let batch=batchByGeometry.get(n.geometry);
   if(!batch||batch.material!==n.material){
    batch=new T.InstancedMesh(n.geometry,n.material,capacity);
    batch.name='Pool '+kind;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.frustumCulled=false;batch.count=0;
    scene.add(batch);batches.push(batch);batchByGeometry.set(n.geometry,batch);
   }
   parts.push({batch,basis:n.matrixWorld.clone()});
  });
 }
 // All character and obstacle contacts replace the dynamic shadow pass.
 const contact=new T.InstancedMesh(actors[0].shadow.geometry,
  new T.MeshBasicMaterial({map:actors[0].shadow.material.map,transparent:true,opacity:.46,depthWrite:false}),
  capacity+actors.length);
 contact.name='Street contacts';contact.frustumCulled=false;
 contact.instanceMatrix.setUsage(T.DynamicDrawUsage);
 scene.add(contact);
 for(const actor of actors)actor.shadow.visible=false;
 function blob(x,y,z,w,l){
  dummy.position.set(x,y,z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(w,l,1);
  dummy.updateMatrix();contact.setMatrixAt(contact.count++,dummy.matrix);
 }
 function place(kind,x,z){
  const parts=templates[kind],spec=HAZARDS[kind];
  world.makeTranslation(x,0,z);
  for(let i=0;i<parts.length;i++){
   const part=parts[i],b=part.batch;
   b.setMatrixAt(b.count++,matrix.multiplyMatrices(world,part.basis));
  }
  blob(x,.055,z,spec.width*1.1,Math.max(.8,spec.depth*1.2));
 }
 function clear(){
  for(let i=0;i<batches.length;i++)batches[i].count=0;
  contact.count=0;
 }
 function commit(){
  for(let i=0;i<batches.length;i++){
   const b=batches[i];b.visible=b.count>0;
   if(b.visible)b.instanceMatrix.needsUpdate=true;
  }
  contact.visible=contact.count>0;contact.instanceMatrix.needsUpdate=true;
 }
 // Seed every batch and the coin shader for the loading-screen draw.
 clear();
 for(let i=0;i<kinds.length;i++)place(kinds[i],0,-6-i*5);
 commit();
 coins.set(0,matrix.makeTranslation(0,1,-4));coins.commit(1);
 return {
  hide(){clear();commit();coins.commit(0)},
  update(g,own,seat,distance,alpha=1){
   clear();
   const first=g.action?actionIndex(distance):courseIndex(distance),back=camera.position.z+.25;
   let count=0;
   for(let i=Math.max(0,first-1);i<=first+4;i++){
    const row=g.track[i],z=distance-row.distance;
    if(z<(g.action?-78:-57))break;
    for(let j=0;j<row.obstacles.length;j++){
     const hazard=row.obstacles[j];
     const depth=g.action?distance-T.MathUtils.lerp(hazard.previousDistance,hazard.distance,alpha):z;
     if((!g.action||depth>=-64)&&depth-HAZARDS[hazard.kind].depth*.5<=back)place(hazard.kind,hazard.lane*CHASE.lane,depth);
    }
    if(seat===0||own.caught||i<first)continue;
    for(let j=0;j<5;j++){
     const depth=z-7-j*1.4;
     if(i*5+j<=own.lastCoin||depth<(g.action?-64:-52)||depth>back)continue;
     matrix.makeRotationY(g.elapsed*.003).setPosition(row.safeLane*CHASE.lane,1.05,depth);
     coins.set(count++,matrix);
    }
   }
   for(let i=0;i<actors.length;i++){
    const actor=actors[i],p=g.members[i];
    if(!actor.root.visible)continue;
    const size=Math.max(.48,1-(p.y-(p.support||0))*.23);
    blob(actor.root.position.x+(g.action?.16:0),(p.support||0)+.062,actor.root.position.z+(g.action?.32:0),size*(g.action?1.35:1),size*(g.action?1.8:1));
   }
   coins.commit(count);commit();
  }
 };
}
