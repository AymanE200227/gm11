import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createReel,addBrassFingers} from '../web/hunt-gauntlet.js';

test('Hunt return is visual, bounded and cancelled on interruption or rewind',()=>{
  const reel=createReel();
  const hand=Object.freeze({bornAt:0,reach:5,x:2.25});
  assert.equal(reel(400,hand,true).curl,0);
  assert.equal(reel(410,null,true).returning,true);
  assert.equal(reel(525,null,true).reach,2.5);
  assert.equal(reel(640,null,true),null);
  for(const [now,running,lunge,reduced] of [[350,true],[410,false],[410,true,true],[411,true,false,true],[800,true]]){
    reel(400,hand,true);
    assert.equal(reel(now,null,running,lunge,reduced),null);
  }
  assert.equal(hand.reach,5);
});

test('Fingers share one instance buffer and curl at separate joints',()=>{
  const tip=new THREE.Group(),bend=addBrassFingers(tip,new THREE.MeshStandardMaterial());
  const [mesh]=tip.children;
  assert.equal(mesh.count,10);
  bend(0);
  const a=mesh.instanceMatrix.array.slice();
  bend(1);
  const b=mesh.instanceMatrix.array;
  assert.ok(b.every(Number.isFinite));
  for(let i=0;i<10;i++)assert.notDeepEqual(a.slice(i*16,i*16+16),b.slice(i*16,i*16+16));
  const version=mesh.instanceMatrix.version;
  bend(1);
  assert.equal(mesh.instanceMatrix.version,version);
  mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
});
