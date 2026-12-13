import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {rigMesh,createRunnerActor} from '../web/runner-characters-source.js';
import {StoreCore} from './store-core.js';
import {socialRoute} from './social.js';

test('Supplied GLBs retain attribution and expose real meshes, not invented animation clips',()=>{
  for(const name of ['moroccan-boy-teal.glb','moroccan-boy-red.glb']) {
    const bytes=fs.readFileSync(new URL('../web/games/subway-runner/assets/'+name,import.meta.url));
    assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(8),bytes.length);
    const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
    assert.equal(doc.asset.extras.license.split(' ')[0],'CC-BY-4.0');assert(doc.asset.extras.author.includes('Mrigua'));
    assert(doc.meshes.length);assert.equal(doc.animations?.length||0,0);assert.equal(doc.skins?.length||0,0);
  }
});
test('Procedural rigs have normalized weights, finite deformation and independent actor state',()=>{
  const geo=new THREE.BoxGeometry(.8,1.8,.35,5,14,3);geo.translate(0,.9,0);
  const mesh=rigMesh(geo,new THREE.MeshStandardMaterial()),root=new THREE.Group();root.add(mesh);
  const weights=geo.attributes.skinWeight,indices=geo.attributes.skinIndex;
  for(let i=0;i<weights.count;i++) {
    assert(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-6);
    for(const n of [indices.getX(i),indices.getY(i)])assert(n>=0&&n<mesh.skeleton.bones.length);
  }
  const template={id:'moroccan-teal',root,scale:1,floor:0};
  const a=createRunnerActor(template),b=createRunnerActor(template);
  a.update(.05,{running:true});b.update(.05,{running:false});assert.notDeepEqual(a.diagnostics().leg,b.diagnostics().leg);
  a.update(.05,{sliding:true});assert(a.diagnostics().hip[1]<b.diagnostics().hip[1]);
  a.root.updateMatrixWorld(true);let model;a.root.traverse(n=>{if(n.isSkinnedMesh)model=n;});model.skeleton.update();
  for(let i=0;i<geo.attributes.position.count;i++) {
    const p=new THREE.Vector3().fromBufferAttribute(geo.attributes.position,i);model.applyBoneTransform(i,p);
    assert(p.toArray().every(Number.isFinite));assert(p.length()<4);
  }
  a.dispose();b.dispose();geo.dispose();mesh.material.dispose();
});
test('Static model locomotion articulates both hands, alternates feet and preserves limb lengths through action transitions',()=>{
  const geo=new THREE.BoxGeometry(.8,1.8,.35,5,14,3);geo.translate(0,.9,0);const mesh=rigMesh(geo,new THREE.MeshStandardMaterial()),root=new THREE.Group();root.add(mesh);const actor=createRunnerActor({id:'moroccan-red',root,scale:1,floor:0});
  const first=new Map();actor.root.traverse(b=>{if(b.isBone)first.set(b.name,b.position.length());});const hands=[],feet=[];
  for(let i=0;i<180;i++){actor.update(1/60,{running:true,speed:10,y:i>=60&&i<90?1:0,sliding:i>=120&&i<150});actor.root.updateMatrixWorld(true);const d=actor.diagnostics();hands.push(d.contacts[0].hand[2]);feet.push(d.contacts.map(c=>c.foot[1]));for(const c of d.contacts)assert([...c.hand,...c.foot].every(Number.isFinite));
    actor.root.traverse(b=>{if(b.isBone&&b.name!=='pelvis')assert(Math.abs(b.position.length()-first.get(b.name))<1e-8,b.name);});assert.deepEqual(actor.root.scale.toArray(),[1,1,1]);
  }
  assert(Math.max(...hands)-Math.min(...hands)>.35);assert(feet.some(([l,r])=>l>r+.15));assert(feet.some(([l,r])=>r>l+.15));actor.dispose();geo.dispose();mesh.material.dispose();
});
test('Character preference persists, rejects paths, changes no coins and is pinned for a live match',()=>{
  let saved;const persistence={load:()=>saved,save:s=>{saved=s;}},store=new StoreCore(persistence);
  for(const username of ['alice','bobby'])store.auth({username,password:'password123'},true);
  const pick=(who,character)=>socialRoute(store,who,'/api/runner-character','POST',{character});
  assert.throws(()=>pick('alice','../../models/evil.glb'));
  pick('alice','moroccan-red');pick('bobby','classic');
  const {id}=store.create('alice',{kind:'chase',capacity:2});store.join('bobby',id);
  const g=store.state.rooms[id].game;
  assert.equal(g.members[1-g.runner].character,'classic');assert.equal(g.members[g.runner].character,g.runner===0?'moroccan-red':'rigged-pete');
  const version=store.state.rooms[id].version,balance=store.state.users.alice.coins;
  pick('alice','moroccan-teal');assert.equal(store.state.rooms[id].version,version);assert.equal(store.state.users.alice.coins,balance);
  assert.equal(store.state.rooms[id].game.members[0].runnerCharacter,'moroccan-red');
  assert.equal(new StoreCore(persistence).home('alice').user.runnerCharacter,'rigged-pete');assert.equal(store.state.users.alice.runnerCharacter,'moroccan-teal');
});
