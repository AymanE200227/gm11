import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,BoxGeometry,Group,Mesh,MeshBasicMaterial,PerspectiveCamera,Scene,SphereGeometry,Vector3} from 'three';
import {readFile} from 'node:fs/promises';
import {medinaLayout,SubwayMedinaAssets} from '../web/subway-clone-medina.js';
import {createMedinaHero} from '../web/subway-clone-medina-hero.js';
import {SubwayWorld} from '../web/subway-clone-world.js';
import {newSubwayRun,stepSubway,subwayInput} from '../web/subway-clone-simulation.js';

test('Medina meshes and shared collision route agree at the train, barrier and cycle seam',async()=>{
  // Canvas artwork does not need to be painted to verify geometry and physics.
  const noop=()=>{};
  const ctx={fillRect:noop,beginPath:noop,lineTo:noop,moveTo:noop,closePath:noop,fill:noop,stroke:noop,scale:noop,bezierCurveTo:noop,arc:noop};
  const originalDocument=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const shared={preload:noop,dispose:noop,prefab:()=>({root:new Group()})};
  const assets=new SubwayMedinaAssets(shared,{loadAsync:async()=>({scene:new Group()})});
  globalThis.document=originalDocument;
  const layout=medinaLayout();
  const scene=new Scene(),world=new SubwayWorld(scene,assets,layout);
  try{
    await world.prepare();
    assert.equal(world.rejected,0);
    assert.equal(layout.items.filter(item=>item.layer==='track').length,30);
    for(const name of ['royalTeal','royalCrimson','cargoBlue','railRamp']){
      const {root,bounds,surface}=assets.prefab(name);
      const actual=new Box3().setFromObject(root,true);
      assert.ok(actual.min.x>=bounds.min.x-.2&&actual.max.x<=bounds.max.x+.2,name);
      assert.ok(Math.abs(actual.max.y-bounds.max.y)<.2,name);
      assert.ok(Math.abs(actual.min.z-surface[0][0])<1.05,name);
      assert.ok(Math.abs(actual.max.z-surface.at(-1)[0])<1.05,name);
    }
    const sample=(state,end)=>{
      while(state.distance<end&&state.phase==='playing'){
        stepSubway(state,1/60,world.contacts(state,state.speed/60),world.nearbyPickups(state));
      }
    };
    const start=(distance=90,x=0)=>Object.assign(newSubwayRun(),{
      phase:'playing',distance,x,fromX:x,lane:x/20,
    });
    const run=start();
    sample(run,366);
    assert.ok(run.coins>0);
    sample(run,390);
    assert.equal(run.phase,'over');
    assert.equal(run.reason,'ضربتي فالحاجز');

    const jumper=start(152,20);
    assert.ok(subwayInput(jumper,'jump'));
    sample(jumper,248);
    assert.equal(jumper.phase,'playing');
    assert.ok(jumper.grounded&&Math.abs(jumper.ground-14)<.01);

    const ramp=start(465,-20);
    sample(ramp,585);
    assert.equal(ramp.phase,'playing');
    assert.ok(ramp.grounded&&Math.abs(ramp.ground-14)<.01);

    const slide=start(600,20);
    assert.ok(subwayInput(slide,'roll'));
    sample(slide,650);
    assert.equal(slide.phase,'playing');

    const seam=start(layout.length-2);
    const track=assets.prefab('rails').root;
    const ground=track.children[0];
    const trackBatch=world.batches.get(ground.uuid);
    for(const distance of [layout.length-2,layout.length,layout.length+2]){
      seam.distance=distance;
      world.update(seam,0);
      assert.ok(trackBatch.count>=5);
      const origins=[];
      for(let i=0;i<trackBatch.count;i++){
        trackBatch.mesh.getMatrixAt(i,world.matrix);
        origins.push(world.matrix.elements[14]);
      }
      origins.sort((a,b)=>a-b);
      assert.ok(origins.every((z,i)=>!i||z-origins[i-1]===180));
      assert.ok(origins.some(z=>z<=0&&z+180>0));
    }
    assert.ok(world.nearbyPickups(seam).some(p=>p.id.endsWith(':1')));
    const colliders=world.colliders,pickups=world.pickups;
    const previousGate=assets.prefab('gate').root;
    let batchDisposed=false;
    trackBatch.mesh.addEventListener('dispose',()=>{batchDisposed=true;});
    assets.applyDeferred(world);
    assert.ok(batchDisposed);
    assert.equal(world.colliders,colliders);
    assert.equal(world.pickups,pickups);
    assert.equal(assets.prefab('rails').root,track);
    assert.notEqual(assets.prefab('gate').root,previousGate);
    world.update(seam,0);
    assert.ok(world.batches.get(ground.uuid).count>=5);
  }finally{
    world.dispose();
    await assets.dispose();
  }
  assert.equal(scene.children.length,0);
});

test('Medina low-power layout keeps the course but reduces visual quality',()=>{
  const standard=medinaLayout(),lowPower=medinaLayout({shadows:false,lowPower:true});
  assert.equal(standard.shadows,true);
  assert.equal(lowPower.shadows,false);
  assert.equal(standard.lowPower,false);
  assert.equal(lowPower.lowPower,true);
  assert.equal(lowPower.length,standard.length);
  assert.deepEqual(lowPower.items,standard.items);
});

test('Medina courier has normalized skin weights, intact limb lengths and changing action poses',()=>{
  const hero=createMedinaHero();
  const standing={grounded:true,speed:110};
  try{
    const {root}=hero;
    const deformBounds=()=>{
      root.updateMatrixWorld(true);
      const bounds=new Box3();
      for(const mesh of root.children.filter(child=>child.isSkinnedMesh)){
        mesh.computeBoundingBox();
        bounds.union(mesh.boundingBox);
      }
      return bounds;
    };
    const knee=root.getObjectByName('Knee1'),hip=root.getObjectByName('Hip1');
    const point=new Vector3();
    const initial=hip.getWorldPosition(point).distanceTo(knee.getWorldPosition(new Vector3()));
    for(const mesh of root.children.filter(child=>child.isSkinnedMesh)){
      const weights=mesh.geometry.attributes.skinWeight;
      for(let i=0;i<weights.count;i++){
        assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-6);
      }
    }
    const hair=[];
    for(let i=0;i<48;i++){
      hero.update(1/60,standing);
      const {pose}=hero.diagnostics();
      assert.equal(pose,'run');
      hair.push(hero.diagnostics().hair);
      assert.ok(Math.abs(hip.getWorldPosition(point).distanceTo(knee.getWorldPosition(new Vector3()))-initial)<1e-6);
      if(i%4===0)assert.ok(deformBounds().min.y>-.22);
    }
    assert.ok(Math.max(...hair)-Math.min(...hair)>.2);
    for(const [patch,pose] of [
      [{stumble:true},'stumble'],[{grounded:false,vy:20},'jump'],
      [{grounded:false,vy:-20},'hang'],[{},'land'],[{roll:true},'slide'],
      [{board:true},'board'],[{flight:true},'flight'],[{crashed:true},'fall'],
    ]){
      hero.update(.04,{...standing,...patch});
      assert.equal(hero.diagnostics().pose,pose);
    }
    hero.reset();
    assert.equal(hero.diagnostics().pose,'idle');
    for(let i=0;i<30;i++){
      hero.update(1/60,{...standing,roll:true});
      if(i>=6){
        const transition=deformBounds();
        assert.ok(transition.min.y>-.2,'Slide transition keeps the body above the rails');
        assert.ok(transition.max.y<4.6,'Slide transition fits below the barrier');
      }
    }
    const slideBounds=deformBounds();
    assert.ok(slideBounds.max.y<4.6,'Hair clears the underside of the overhead barrier');
    assert.ok(slideBounds.min.y>-.2,'Limbs and trailing fabric clear the track');
  }finally{hero.dispose();}
});

test('Medina camera culling changes submitted instances without changing collision contacts',async()=>{
  const geometry=new BoxGeometry(5,5,5),material=new MeshBasicMaterial();
  const bounds=new Box3(new Vector3(-2.5,0,-2.5),new Vector3(2.5,5,2.5));
  const assets={prefab:name=>{
    if(name!=='prop'&&name!=='remote')return {root:new Group()};
    const root=new Group();root.add(new Mesh(geometry,material));
    return {root,bounds,visualBounds:bounds};
  }};
  const world=new SubwayWorld(new Scene(),assets,{length:1000,visualAhead:500,startClearance:0,items:[
    {prefab:'prop',layer:'train',pos:[0,0,50]},
    {prefab:'remote',layer:'train',pos:[500,0,50]},
  ]});
  try{
    await world.prepare();
    const state={...newSubwayRun(),distance:0},contacts=world.contacts(state,40);
    const contactSnapshot=contacts.map(contact=>({id:contact.id,z:contact.z,kind:contact.kind}));
    const pickups=world.nearbyPickups(state),pickupSnapshot=pickups.map(pickup=>({id:pickup.id,z:pickup.z,kind:pickup.kind}));
    world.update(state,0);
    assert.equal(world.diagnostics().instances,2);
    const batches=[...world.batches.values()];
    assert.ok(batches.every(batch=>batch.mesh.visible&&batch.mesh.frustumCulled));
    const camera=new PerspectiveCamera(60,390/844,.2,800);
    camera.position.set(0,12.8,-26);camera.lookAt(0,8.5,42);
    world.update(state,0,camera);
    assert.equal(world.diagnostics().instances,1);
    assert.equal(world.diagnostics().culledParts,1);
    assert.ok(batches.some(batch=>batch.mesh.visible&&batch.count===1&&!batch.mesh.frustumCulled));
    assert.ok(batches.some(batch=>!batch.mesh.visible&&batch.count===0&&!batch.mesh.frustumCulled));
    assert.equal(world.contacts(state,40),contacts,'contact results reuse their backing array');
    assert.deepEqual(contacts.map(contact=>({id:contact.id,z:contact.z,kind:contact.kind})),contactSnapshot);
    assert.equal(world.nearbyPickups(state),pickups,'pickup results reuse their backing array');
    assert.deepEqual(pickups.map(pickup=>({id:pickup.id,z:pickup.z,kind:pickup.kind})),pickupSnapshot);
    camera.position.x=500;camera.lookAt(500,8.5,42);
    world.update(state,0,camera);
    assert.equal(world.diagnostics().instances,1);
    assert.deepEqual(world.contacts(state,40),contacts);
    // The runner can have cleared the vehicle while its camera is still inside.
    state.distance=66;
    assert.equal(world.cameraClearance(state,0,-26),11);
    assert.equal(world.cameraClearance(state,20,-26),0);
    assert.equal(world.cameraClearance(state,0,-9),0);
    state.cleared.add('world-0:0');
    assert.equal(world.cameraClearance(state,0,-26),0);
  }finally{world.dispose();geometry.dispose();material.dispose();}
});

test('Medina groups compatible architecture into recycled BatchedMesh instances',async()=>{
  const firstGeometry=new SphereGeometry(2,8,6),secondGeometry=new SphereGeometry(3,8,6),material=new MeshBasicMaterial();
  const bounds=new Box3(new Vector3(-3,-3,-3),new Vector3(3,3,3));
  const assets={prefab:name=>{
    const root=new Group();
    if(name==='house-a')root.add(new Mesh(firstGeometry,material));
    if(name==='house-b')root.add(new Mesh(secondGeometry,material));
    return {root,bounds,visualBounds:bounds};
  }};
  const world=new SubwayWorld(new Scene(),assets,{length:1000,visualAhead:500,startClearance:0,items:[
    {prefab:'house-a',layer:'environment',pos:[-20,0,50]},
    {prefab:'house-b',layer:'environment',pos:[20,0,100]},
  ]},{useBatchedMesh:true});
  try{
    await world.prepare();
    assert.equal(world.batches.size,1);
    const batch=[...world.batches.values()][0];
    assert.equal(batch.type,'batched');
    assert.equal(batch.parts.length,2);
    assert.equal(batch.mesh.isBatchedMesh,true);
    assert.equal(batch.mesh.frustumCulled,false);
    assert.equal(batch.mesh.perObjectFrustumCulled,true);
    const state={...newSubwayRun(),distance:0};
    world.update(state,0);
    assert.equal(world.diagnostics().batches,1);
    assert.equal(world.diagnostics().instances,2);
    const recycled=batch.parts[0].instances[1];
    state.distance=1050;
    world.update(state,0);
    assert.equal(recycled.cycle,1);
    assert.equal(recycled.visible,true);
    assert.equal(batch.mesh.getVisibleAt(recycled.instanceId),true);
  }finally{world.dispose();firstGeometry.dispose();secondGeometry.dispose();material.dispose();}
});

test('authored Medina GLBs retain sandstone color factors, texture relief and baked ambient shading',async()=>{
  const glb=async name=>{
    const bytes=await readFile(new URL('../web/games/subway-surfers-clone/assets/medina/'+name+'.glb',import.meta.url));
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    return JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
  };
  for(const name of ['royal-house','imperial-gateway','carved-facade','carved-facade-far','palace-cupola']){
    const asset=await glb(name);
    const plaster=asset.materials.find(m=>m.name==='plaster');
    assert.ok(plaster.pbrMetallicRoughness.baseColorFactor[0]>.6);
    assert.ok(plaster.pbrMetallicRoughness.baseColorFactor[2]<.3,'Export must retain warm sandstone, not white');
    assert.ok(plaster.normalTexture);
    assert.ok(plaster.pbrMetallicRoughness.baseColorTexture);
    assert.ok(asset.meshes.every(m=>m.primitives.every(p=>p.attributes.COLOR_0!==undefined)));
  }
});
