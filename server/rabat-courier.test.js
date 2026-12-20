import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {courier,createCourier} from '../web/rabat-courier.js';
import {runnerSkin,validRunnerCharacter} from '../web/runner-character-catalog.js';

test('Dawn is local, one skinned draw with normalized rigid weights and real attachments',()=>{
  const a=createCourier();
  try{
    assert.equal(validRunnerCharacter(courier.id),false);
    assert.notEqual(runnerSkin(courier.id),courier.id);
    const meshes=[];a.root.traverse(o=>{if(o.isMesh)meshes.push(o)});
    assert.equal(meshes.length,1);
    const [mesh]=meshes;
    const {skinIndex,skinWeight}=mesh.geometry.attributes;
    for(let i=0;i<skinIndex.count;i++){
      assert.ok(skinIndex.getX(i)<mesh.skeleton.bones.length);
      assert.equal(skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i),1);
    }
    for(const name of ['LeftFoot','RightFoot','LeftToeBase','RightToeBase','Hips','Spine2','Neck','LeftShoulder','RightShoulder'])
      assert.ok(a.root.getObjectByName(name)?.isBone,name);
  }finally{a.dispose()}
});

test('Courier stride plants soles, folds into slide without scaling and returns to standing',()=>{
  const a=createCourier();
  const bounds=new Box3();
  function step(p){
    a.update(1/60,p);bounds.setFromObject(a.root,true);
    assert.deepEqual(a.root.scale.toArray(),[1,1,1]);
    assert.ok(Number.isFinite(bounds.max.y));
    assert.ok(bounds.min.y>=-.015,'shoe penetration '+bounds.min.y);
  }
  try{
    let plants=0;
    for(let i=0;i<70;i++){step({running:true,speed:10});if(bounds.min.y<.01)plants++}
    assert.ok(plants>12);
    for(let i=0;i<25;i++)step({sliding:true,running:true});
    assert.ok(bounds.max.y<1.3);
    for(let i=0;i<30;i++)step({});
    assert.ok(bounds.max.y>1.75&&bounds.min.y<.01);
    for(let i=0;i<25;i++)step({y:1,vy:4,running:true});
    assert.ok(bounds.min.y>.05);
  }finally{a.dispose()}
});
