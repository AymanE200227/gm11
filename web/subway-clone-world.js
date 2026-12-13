import * as THREE from 'three';

const PICKUP_KINDS=['Coin','Magnet','SuperSneakers','2xScore','Jetpack'];
const CYCLE_SLOTS=3;

function cycleId(item,cycle){
  const index=cycle%CYCLE_SLOTS;
  let slot=item.cycleIds[index];
  if(slot.cycle!==cycle){
    slot.cycle=cycle;
    slot.id=item.id+':'+cycle;
  }
  return slot.id;
}

function geometryLayout(geometry){
  const attributes=Object.keys(geometry.attributes).sort();
  let layout=geometry.index?.array.constructor.name??'unindexed';
  for(const name of attributes){
    const attribute=geometry.attributes[name];
    layout+='|'+name+':'+attribute.itemSize+':'+attribute.normalized+':'+attribute.array.constructor.name;
  }
  return layout;
}

// Geometry is native APK data. This streaming/instancing renderer is Game11 code.
export class SubwayWorld{
  constructor(scene,assets,layout,{useBatchedMesh=false}={}){Object.assign(this,{scene,assets,layout,useBatchedMesh});this.entries=[];this.batches=new Map();this.matrix=new THREE.Matrix4();this.translation=new THREE.Matrix4();this.temp=new THREE.Object3D();this.frustum=new THREE.Frustum();this.visibilityBox=new THREE.Box3();this.visibilityOffset=new THREE.Vector3();this.pickups=[];this.colliders=[];this.contactResults=[];this.contactPool=[];this.pickupResults=[];this.pickupPool=[];this.pickupCounts=Object.fromEntries(PICKUP_KINDS.map(kind=>[kind,0]));this.visible=0;this.culledParts=0;}
  visualEntry(item,prefab){
    const parts=[];
    prefab.root.updateMatrixWorld(true);
    prefab.root.traverse(node=>{
      if(!node.isMesh)return;
      for(let ancestor=node;ancestor;ancestor=ancestor.parent)if(!ancestor.visible)return;
      if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
      const {detailNear,detailFar,detailZ=0}=node.userData;
      const castShadow=!!this.layout.shadows&&item.layer!=='track'&&detailFar===undefined&&!/glass|trainShadow/.test(node.name);
      parts.push({geometry:node.geometry,material:node.material,instanceKey:node.userData.instanceKey||node.uuid,castShadow,matrix:node.matrixWorld.clone(),box:node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld),detailNear,detailFar,detailZ});
    });
    return {parts,visualMinZ:prefab.visualBounds?.min.z??0,visualMaxZ:prefab.visualBounds?.max.z??0};
  }
  buildBatches(){
    const groups=new Map();
    for(const entry of this.entries)for(const part of entry.parts){
      const canBatch=this.useBatchedMesh&&part.material?.isMaterial&&!part.geometry.groups.length&&!Object.keys(part.geometry.morphAttributes).length;
      const key=canBatch
        ?'batched:'+part.material.uuid+':'+geometryLayout(part.geometry)+':'+Number(part.castShadow)
        :part.instanceKey;
      part.key=key;
      let group=groups.get(key);
      if(!group){
        group={type:canBatch?'batched':'instanced',parts:[],count:0,castShadow:part.castShadow};
        if(canBatch)group.geometries=new Map();
        else group.geometry=part.geometry,group.material=part.material;
        groups.set(key,group);
      }
      group.parts.push(part);
      if(canBatch&&!group.geometries.has(part.geometry.uuid))group.geometries.set(part.geometry.uuid,part.geometry);
    }
    for(const [key,group] of groups){
      if(group.type==='batched'){
        let vertexCount=0,indexCount=0,indexed=false;
        for(const geometry of group.geometries.values()){
          vertexCount+=geometry.attributes.position.count;
          if(geometry.index){indexed=true;indexCount+=geometry.index.count;}
        }
        const mesh=new THREE.BatchedMesh(
          Math.max(1,group.parts.length*CYCLE_SLOTS),
          Math.max(1,vertexCount),
          indexed?Math.max(1,indexCount):0,
          group.parts[0].material,
        );
        mesh.castShadow=group.castShadow;
        mesh.receiveShadow=!!this.layout.shadows;
        mesh.frustumCulled=false;
        mesh.perObjectFrustumCulled=true;
        group.mesh=mesh;
        group.geometryIds=new Map();
        for(const [id,geometry] of group.geometries)group.geometryIds.set(id,mesh.addGeometry(geometry));
        for(const part of group.parts){
          const geometryId=group.geometryIds.get(part.geometry.uuid);
          part.instances=new Array(CYCLE_SLOTS);
          part.batch=group;
          for(let index=0;index<CYCLE_SLOTS;index++){
            const instanceId=mesh.addInstance(geometryId);
            mesh.setVisibleAt(instanceId,false);
            part.instances[index]={instanceId,cycle:-1,visible:false,activeNow:false};
          }
        }
        group.geometries.clear();
        group.active=[];
        group.nextActive=[];
      }else{
        const mesh=new THREE.InstancedMesh(group.geometry,group.material,Math.max(1,group.parts.length*CYCLE_SLOTS));
        mesh.instanceMatrix.setUsage(THREE.StreamDrawUsage);
        mesh.frustumCulled=true;
        mesh.count=0;
        mesh.receiveShadow=!!this.layout.shadows;
        mesh.castShadow=group.castShadow;
        group.mesh=mesh;
        for(const part of group.parts)part.batch=group;
      }
      this.batches.set(key,group);
      this.scene.add(group.mesh);
    }
  }
  replaceVisuals(prefab){
    let entries;
    try{
      entries=this.entries.map(entry=>({...entry,...this.visualEntry(entry,prefab(entry.prefab,entry.trackType))}));
    }catch(error){
      throw error;
    }
    const previousEntries=this.entries,previousBatches=this.batches;
    this.entries=entries;
    this.batches=new Map();
    try{this.buildBatches();}
    catch(error){
      for(const {mesh} of this.batches.values()){this.scene.remove(mesh);mesh.dispose();}
      this.entries=previousEntries;this.batches=previousBatches;
      throw error;
    }
    for(const {mesh} of previousBatches.values()){this.scene.remove(mesh);mesh.dispose();}
  }
  async prepare(){
    for(let i=0;i<this.layout.items.length;i++){const item=this.layout.items[i],p=await this.assets.prefab(item.prefab,item.trackType);
      const entry={...item,id:'world-'+i,cycleIds:Array.from({length:CYCLE_SLOTS},()=>({cycle:-1,id:''})),...this.visualEntry(item,p),bounds:p.bounds,surface:p.surface,moving:/moving/i.test(item.prefab)&&item.pos[2]>600};this.entries.push(entry);
      if(['train','obstacle'].includes(item.layer)&&!p.bounds.isEmpty()){const b=p.bounds,kind=/roll/i.test(item.prefab)?'roll':/pillar/i.test(item.prefab)?'pillar':item.layer==='train'?'train':'jump';this.colliders.push({id:entry.id,cycleIds:entry.cycleIds,x:item.pos[0]+(b.min.x+b.max.x)/2,z:item.pos[2],halfX:Math.min(9,(b.max.x-b.min.x)/2),minZ:b.min.z,maxZ:b.max.z,maxY:b.max.y,kind,roof:item.layer==='train',ramp:/ramp/i.test(item.prefab),surface:p.surface,moving:entry.moving});}
    }
    // The recovered prefab layout is NOT the original IL2CPP route generator.
    // Reject combinations which wall off all three ground lanes. Rendering and
    // collision use the same admitted entries, including moving-train envelopes.
    const accepted=[],rejected=new Set();for(const c of [...this.colliders].sort((a,b)=>(a.z+a.minZ)-(b.z+b.minZ))){if(c.z+c.minZ<(this.layout.startClearance??450)){rejected.add(c.id);continue;}if(c.kind==='roll'||c.maxY<=20||c.ramp){accepted.push(c);continue;}const lo=c.z+c.minZ-(c.moving?650:0),hi=c.z+c.maxZ;
      const others=accepted.filter(b=>b.kind!=='roll'&&b.maxY>20&&!b.ramp&&Math.abs(b.x-c.x)>12&&b.z+b.maxZ>lo&&b.z+b.minZ-(b.moving?650:0)<hi);let sealed=false;for(const a of others)for(const b of others)if(Math.abs(a.x-b.x)>12&&Math.max(lo,a.z+a.minZ-(a.moving?650:0),b.z+b.minZ-(b.moving?650:0))<Math.min(hi,a.z+a.maxZ,b.z+b.maxZ))sealed=true;if(sealed)rejected.add(c.id);else accepted.push(c);}
    this.colliders=accepted;this.entries=this.entries.filter(e=>!rejected.has(e.id));this.rejected=rejected.size;
    this.buildBatches();
    // Safe coin streams are independent local collectibles; no wallet mutation.
    for(let z=145,index=0;z<this.layout.length-100;z+=24,index++){const x=[0,20,-20][Math.floor(index/12)%3],near=this.colliders.filter(c=>Math.abs(c.x-x)<12&&z>c.z+c.minZ-12&&z<c.z+c.maxZ+12);if(near.some(c=>!c.roof||c.moving))continue;let y=6;if(near.length)y=Math.max(...near.map(c=>c.maxY))+6;this.pickups.push({id:'coin-'+index,cycleIds:Array.from({length:CYCLE_SLOTS},()=>({cycle:-1,id:''})),kind:'coin',x,y,z});}
    for(let z=850,i=0;z<this.layout.length-100;z+=1050,i++){const kind=['Magnet','SuperSneakers','2xScore','Jetpack'][i%4];const x=[0,20,-20][i%3];if(!this.colliders.some(c=>Math.abs(c.x-x)<15&&z>c.z+c.minZ-20&&z<c.z+c.maxZ+20)){this.pickups.push({id:'power-'+i,cycleIds:Array.from({length:CYCLE_SLOTS},()=>({cycle:-1,id:''})),kind,x,y:7,z});if(kind==='Jetpack')for(let j=1;j<=34;j++)this.pickups.push({id:'air-'+i+'-'+j,cycleIds:Array.from({length:CYCLE_SLOTS},()=>({cycle:-1,id:''})),kind:'coin',x:[-20,0,20][Math.floor(j/10)%3],y:126,z:z+j*26});}}
    this.pickupParts={};for(const kind of PICKUP_KINDS){const name=kind==='Coin'?'Coin':kind,p=await this.assets.prefab(name),parts=[];p.root.traverse(n=>{if(!n.isMesh)return;for(let v=n;v;v=v.parent)if(!v.visible)return;const mesh=new THREE.InstancedMesh(n.geometry,n.material,128);mesh.instanceMatrix.setUsage(THREE.StreamDrawUsage);mesh.frustumCulled=false;mesh.count=0;this.scene.add(mesh);parts.push({mesh,matrix:n.matrixWorld.clone()});});this.pickupParts[name]=parts;}
  }
  offset(e,distance,cycle=0){return e.moving?-Math.max(0,distance-(e.pos?.[2]??e.z)-cycle*this.layout.length+700)*.6:0;}
  contacts(s,advance=0){
    const at=s.distance+advance,cycle=Math.floor(at/this.layout.length),out=this.contactResults;
    out.length=0;
    let slotIndex=0;
    for(let n=cycle-1;n<=cycle+1;n++)if(n>=0)for(const c of this.colliders){
      const z=c.z+n*this.layout.length+this.offset(c,at,n);
      if(z+c.maxZ<=at-12||z+c.minZ>=at+30)continue;
      let result=this.contactPool[slotIndex];
      if(!result){result={};this.contactPool[slotIndex]=result;}
      if(result.source!==c||result.cycle!==n){
        Object.assign(result,c);
        result.source=c;result.cycle=n;result.id=cycleId(c,n);
      }
      result.z=z;
      out.push(result);
      slotIndex++;
    }
    return out;
  }
  cameraClearance(s,x,depth){
    const cycle=Math.floor(s.distance/this.layout.length);
    const back=s.distance+depth-3,front=s.distance-2;
    let height=0;
    for(let n=Math.max(0,cycle-1);n<=cycle;n++)for(const c of this.colliders){
      if(!c.roof||Math.abs(x-c.x)>c.halfX+2.5||s.cleared.has(cycleId(c,n)))continue;
      const z=c.z+n*this.layout.length+this.offset(c,s.distance,n);
      if(z+c.maxZ>=back&&z+c.minZ<=front)height=Math.max(height,c.maxY+6);
    }
    return height;
  }
  nearbyPickups(s){
    const cycle=Math.floor(s.distance/this.layout.length),out=this.pickupResults;
    out.length=0;
    let slotIndex=0;
    for(let n=cycle-1;n<=cycle+1;n++)if(n>=0)for(const p of this.pickups){
      const z=p.z+n*this.layout.length;
      if(z<=s.distance-12||z>=s.distance+800)continue;
      let result=this.pickupPool[slotIndex];
      if(!result){result={};this.pickupPool[slotIndex]=result;}
      if(result.source!==p||result.cycle!==n){
        Object.assign(result,p);
        result.source=p;result.cycle=n;result.id=cycleId(p,n);
      }
      result.z=z;
      out.push(result);
      slotIndex++;
    }
    return out;
  }
  update(s,time,camera){
    for(const batch of this.batches.values()){
      batch.count=0;
      if(batch.type==='batched'){
        for(let i=0;i<batch.active.length;i++)batch.active[i].activeNow=false;
        batch.nextActive.length=0;
      }
    }
    this.visible=0;this.culledParts=0;
    if(camera){camera.updateMatrixWorld();this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);this.frustum.setFromProjectionMatrix(this.matrix);}
    const cycle=Math.floor(s.distance/this.layout.length);
    const back=this.layout.backBuffer??260,ahead=this.layout.visualAhead??1000;
    for(let n=cycle-1;n<=cycle+1;n++){
      if(n<0)continue;
      for(const entry of this.entries){
        const z=entry.pos[2]+n*this.layout.length-s.distance+this.offset(entry,s.distance,n);
        if(z+entry.visualMaxZ< -back||z+entry.visualMinZ>ahead||s.cleared.has(cycleId(entry,n)))continue;
        this.visible++;
        this.translation.makeTranslation(entry.pos[0],entry.pos[1],z);
        for(const part of entry.parts){
          const detailZ=z+part.detailZ;
          if((part.detailNear!==undefined||part.detailFar!==undefined)&&detailZ< -45)continue;
          if(part.detailNear!==undefined&&detailZ>part.detailNear)continue;
          if(part.detailFar!==undefined&&detailZ<=part.detailFar)continue;
          if(camera){
            this.visibilityOffset.set(entry.pos[0],entry.pos[1],z);
            this.visibilityBox.copy(part.box).translate(this.visibilityOffset).expandByScalar(12);
            // Retain a margin for edge silhouettes and their near-field shadows.
            // This affects submitted visuals only; collision admission is unchanged.
            if(!this.frustum.intersectsBox(this.visibilityBox)){this.culledParts++;continue;}
          }
          this.matrix.multiplyMatrices(this.translation,part.matrix);
          const batch=part.batch;
          if(batch.type==='batched'){
            const instance=part.instances[n%CYCLE_SLOTS];
            if(instance.cycle!==n){
              if(instance.visible){batch.mesh.setVisibleAt(instance.instanceId,false);instance.visible=false;}
              instance.cycle=n;
            }
            batch.mesh.setMatrixAt(instance.instanceId,this.matrix);
            if(!instance.visible){batch.mesh.setVisibleAt(instance.instanceId,true);instance.visible=true;}
            instance.activeNow=true;
            batch.nextActive.push(instance);
            batch.count++;
          }else batch.mesh.setMatrixAt(batch.count++,this.matrix);
        }
      }
    }
    for(const b of this.batches.values()){
      b.mesh.visible=b.count>0;
      if(b.type==='batched'){
        for(let i=0;i<b.active.length;i++){
          const instance=b.active[i];
          if(!instance.activeNow&&instance.visible){b.mesh.setVisibleAt(instance.instanceId,false);instance.visible=false;}
        }
        const previous=b.active;b.active=b.nextActive;b.nextActive=previous;b.nextActive.length=0;
        continue;
      }
      b.mesh.count=b.count;
      b.mesh.frustumCulled=!camera;
      if(!b.count)continue;
      b.mesh.instanceMatrix.clearUpdateRanges();
      b.mesh.instanceMatrix.addUpdateRange(0,b.count*16);
      b.mesh.instanceMatrix.needsUpdate=true;
      if(!camera)b.mesh.computeBoundingSphere();
    }
    for(let i=0;i<PICKUP_KINDS.length;i++)this.pickupCounts[PICKUP_KINDS[i]]=0;
    for(const p of this.nearbyPickups(s)){
      if(s.collected.has(p.id))continue;
      // Draw distance is presentation only. The fixed-step simulation still
      // receives the complete pickup stream and its original IDs.
      if(this.layout.coinVisualAhead&&p.kind==='coin'&&p.z-s.distance>this.layout.coinVisualAhead)continue;
      const kind=p.kind==='coin'?'Coin':p.kind,index=this.pickupCounts[kind];
      this.pickupCounts[kind]=index+1;
      if(index>=128)continue;
      this.temp.position.set(p.x,p.y+Math.sin(time*3+p.z)*.6,p.z-s.distance);
      this.temp.rotation.set(0,time*2,0);this.temp.scale.setScalar(kind==='Coin'?.55:1);this.temp.updateMatrix();
      const parts=this.pickupParts[kind];
      for(let i=0;i<parts.length;i++){this.matrix.multiplyMatrices(this.temp.matrix,parts[i].matrix);parts[i].mesh.setMatrixAt(index,this.matrix);}
    }
    for(let i=0;i<PICKUP_KINDS.length;i++){
      const kind=PICKUP_KINDS[i],parts=this.pickupParts[kind],count=Math.min(this.pickupCounts[kind],128);
      for(let j=0;j<parts.length;j++){
        const mesh=parts[j].mesh;mesh.count=count;mesh.visible=count>0;
        if(count){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16);mesh.instanceMatrix.needsUpdate=true;}
      }
    }
  }
  diagnostics(){
    let instances=0,batches=0,coinTriangles=0;
    for(const batch of this.batches.values())if(batch.count){instances+=batch.count;batches++;}
    for(const {mesh} of this.pickupParts.Coin??[]){
      coinTriangles+=mesh.count*(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
    }
    return {culledParts:this.culledParts,instances,batches,batchMode:this.useBatchedMesh?'batched':'instanced',coinsDrawn:Math.min(this.pickupCounts.Coin||0,128),coinTriangles};
  }
  dispose(){for(const b of this.batches.values()){this.scene.remove(b.mesh);b.mesh.dispose();}for(const parts of Object.values(this.pickupParts||{}))for(const p of parts){this.scene.remove(p.mesh);p.mesh.dispose();}this.batches.clear();}
}
