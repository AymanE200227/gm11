import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {limbIK} from '../web/character-ik-source.js';
import {pickupWindow,GameAudio} from '../web/game-audio-source.js';
import {arenaPose} from '../web/arena-animation.js';
import {arenaWeapons} from '../web/arena-simulation.js';
import {practiceRunnerCharacters,runnerSkin} from '../web/runner-character-catalog.js';
test('Free character choices include Dark Knight without changing competitive role casting',()=>{assert(practiceRunnerCharacters.some(c=>c.id==='classic'));assert(practiceRunnerCharacters.some(c=>c.id==='atlas-knight'));assert(!practiceRunnerCharacters.some(c=>c.id==='moroccan-teal'));assert.notEqual(runnerSkin('classic'),'classic');});
test('Pickup skips silence, stops within .32 seconds and limits simultaneous sample voices',()=>{
  const data=new Float32Array(4000);data[800]=.5;data[2400]=1;
  const buffer={sampleRate:1000,duration:4,getChannelData:()=>data};assert.deepEqual(pickupWindow(buffer),{offset:.792,duration:.32});
  const starts=[],stops=[],gain={setValueAtTime(){},linearRampToValueAtTime(){}},a=new GameAudio();a.context={state:'running',currentTime:10,createBufferSource:()=>({connect(){},start:(...args)=>starts.push(args),stop:t=>stops.push(t)}),createGain:()=>({gain,connect(){}})};a.samples.set('coin',buffer);a.master={};for(let i=0;i<5;i++)a.play('coin');assert.equal(a.voices.length,3);assert(starts.every(s=>s[2]===.32&&s[1]===.792));assert.equal(stops.filter(t=>t===undefined).length,2);
});
test('Analytic rig correction preserves bone lengths under rotated import parents and cannot overextend',()=>{
  const root=new THREE.Group();root.rotation.set(.4,.8,.2);root.scale.setScalar(.1);const arm=new THREE.Bone(),elbow=new THREE.Bone(),hand=new THREE.Bone();root.add(arm);arm.add(elbow);elbow.add(hand);elbow.position.set(0,-3,0);hand.position.set(0,-2.5,0);root.updateMatrixWorld(true);const solve=limbIK(arm,elbow,hand),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),goal=new THREE.Vector3(.2,-.35,.1),pole=new THREE.Vector3(0,0,1);
  for(let i=0;i<120;i++){solve(goal,pole);arm.getWorldPosition(a);elbow.getWorldPosition(b);hand.getWorldPosition(c);assert(Math.abs(a.distanceTo(b)-.3)<1e-6);assert(Math.abs(b.distanceTo(c)-.25)<1e-6);assert(c.distanceTo(goal)<.001);assert(arm.quaternion.toArray().every(Number.isFinite));}
  solve(new THREE.Vector3(10,0,0),pole);hand.getWorldPosition(c);assert(c.distanceTo(a)<.55);assert.equal(elbow.scale.y,1);
});
test('Muting and microphone/background suspension discard active samples instead of replaying them after resume',()=>{
  let stopped=0,disconnected=0,level=1;const a=new GameAudio();a.voices=[{stop(){stopped++;},disconnect(){disconnected++;}}];a.context={currentTime:0,suspend(){this.state='suspended';},resume(){this.state='running';}};a.master={gain:{setTargetAtTime(value){level=value;}}};
  a.enabled=false;assert.equal(a.voices.length,0);assert.equal(stopped,1);assert.equal(disconnected,1);assert.equal(level,0);
  a.enabled=true;assert.equal(level,.14);a.voices.push({stop(){stopped++;},disconnect(){disconnected++;}});a.setActive(false);assert.equal(a.voices.length,0);assert.equal(a.context.state,'suspended');a.setActive(true);assert.equal(a.context.state,'running');assert.equal(stopped,2);
});
test('Arena weapon animation contacts on the authoritative hit clock and finishes recovery for every weapon',()=>{
  for(const weapon of Object.values(arenaWeapons)){const p={attackAt:0,vx:0,y:0,dodgeUntil:0,stunUntil:0,hp:100};assert.equal(arenaPose(p,0,weapon).strike,0);assert.equal(arenaPose(p,weapon.windup,weapon).strike,1);assert.equal(arenaPose(p,weapon.windup+weapon.recovery,weapon).strike,0);for(let i=0;i<1000;i+=10){const pose=arenaPose(p,i,weapon);assert(pose.shoulder>=-1.64&&pose.shoulder<.6);assert(pose.elbow>=-1&&pose.elbow<=-.45);}}
});
