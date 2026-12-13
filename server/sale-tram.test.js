import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Box3,Group,MeshBasicMaterial} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import catalog from '../web/sale-tram-assets.json' with {type:'json'};
import {addSaleLandmarks,saleLots} from '../web/sale-tram-district.js';

test('all six hash-pinned Salé models occupy scenery lots clear of the playable lanes in both tiers',async()=>{
  const loader=new GLTFLoader();
  // Load the shipped geometry and transforms. Node has no browser image decoder.
  loader.register(()=>({name:'geometry-inspection',loadMaterial:async()=>new MeshBasicMaterial()}));
  const kit=new Map();
  for(const [id,asset] of Object.entries(catalog)){
    const path=new URL('../web/games/moroccan-rail-runner/assets/sale-tram/'+asset.file,import.meta.url);
    const bytes=await readFile(path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256);
    const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    kit.set(id,gltf.scene);
  }
  assert.equal(kit.size,6);
  for(const low of [true,false]){
    const seen=new Set();
    for(const district of Object.keys(saleLots)){
      const root=new Group();
      addSaleLandmarks(root,district,kit,low);
      for(const item of root.children){
        seen.add(item.name);
        const bounds=new Box3().setFromObject(item);
        assert.ok(bounds.max.x < -29 || bounds.min.x > 29,`${district}/${item.name} enters the run corridor`);
        assert.ok(Math.abs(bounds.min.y-(item.name==='tram'?.28:.14))<.001);
        assert.ok(bounds.min.z>=0&&bounds.max.z<=180,`${district}/${item.name} overhangs the next chunk`);
        for(const level of ['Near','Far']){
          let meshes=0;
          item.getObjectByName(level).traverse(node=>{
            if(!node.isMesh)return;
            meshes++;
            assert.equal(node.userData[level==='Near'?'detailNear':'detailFar'],low?90:155);
          });
          assert.ok(meshes>0);
        }
      }
    }
    assert.deepEqual(seen,new Set(kit.keys()));
  }
});
