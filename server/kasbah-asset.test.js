import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('Kasbah shared mesh has four normalized influences, complete rig and four motion clips',()=>{
  const f=readFileSync(new URL('../web/games/subway-runner/assets/kasbah.glb',import.meta.url));
  assert.equal(f.toString('ascii',0,4),'glTF');
  assert.equal(f.readUInt32LE(8),f.length);
  const end=20+f.readUInt32LE(12);
  const gltf=JSON.parse(f.toString('utf8',20,end));
  const mesh=gltf.meshes[0].primitives[0];
  const attr=mesh.attributes;
  const view=index=>{
    const a=gltf.accessors[index],v=gltf.bufferViews[a.bufferView];
    const start=end+8+(v.byteOffset||0)+(a.byteOffset||0);
    assert.ok(start+v.byteLength<=f.length);
    return f.subarray(start,start+v.byteLength);
  };
  assert.deepEqual(gltf.animations.map(a=>a.name).sort(),['human_000047','human_000048','human_000093','human_000118']);
  assert.equal(gltf.skins[0].joints.length,52);
  const joints=view(attr.JOINTS_0),weights=view(attr.WEIGHTS_0);
  assert.equal(attr.WEIGHTS_1,undefined);
  for(let i=0;i<gltf.accessors[attr.POSITION].count;i++){
    let sum=0;
    for(let j=0;j<4;j++){
      assert.ok(joints[4*i+j]<gltf.skins[0].joints.length);
      const w=weights.readFloatLE(16*i+4*j);
      assert.ok(w>=0 && w<=1);sum+=w;
    }
    assert.ok(Math.abs(sum-1)<1e-5);
  }
  for(const a of gltf.animations){
    const hip=a.channels.find(c=>c.target.path==='translation'&&gltf.nodes[c.target.node].name==='Hips');
    const v=view(a.samplers[hip.sampler].output);
    for(let i=12;i<v.length;i+=12){
      assert.equal(v.readFloatLE(i),v.readFloatLE(0));
      assert.equal(v.readFloatLE(i+8),v.readFloatLE(8));
    }
  }
});
