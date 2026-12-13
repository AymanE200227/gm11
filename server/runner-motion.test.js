import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {inPlaceClip} from '../web/runner-animation-source.js';

test('Actual runner and strafe clips keep physics-owned X/Z, preserve vertical motion and original files',()=>{
  const bind={x:0,y:112.56,z:-.67};
  for(const asset of ['running','strafe-left','strafe-right']){
    const bytes=fs.readFileSync(new URL(`../web/games/subway-runner/assets/${asset}.fbx`,import.meta.url));
    const fbx=new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const clip=fbx.animations.find(c=>c.tracks.length),source=clip.tracks.find(t=>t.name==='mixamorigHips.position');
    const original=source.values.slice(),fixed=inPlaceClip(clip,bind),track=fixed.tracks.find(t=>t.name==='Hips.position');
    assert(track);assert.equal(fixed.duration,clip.duration);assert.deepEqual(source.values,original);
    for(let i=0;i<track.values.length;i+=3){assert.equal(track.values[i],0);assert(Math.abs(track.values[i+2]-bind.z)<.00001);assert(Math.abs(track.values[i+1]-(bind.y+original[i+1]-original[1]))<.0001);}
    assert(fixed.tracks.every(t=>!t.name.startsWith('mixamorig')));
  }
});
