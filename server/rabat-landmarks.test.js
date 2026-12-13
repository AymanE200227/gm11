import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Box3,Group,MeshBasicMaterial} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import catalog from '../web/rabat-runner-assets.json' with {type:'json'};
import {rabatLots,addRabatLandmarks} from '../web/rabat-runner-district.js';
import {createMedinaHero} from '../web/subway-clone-medina-hero.js';

test('Rabat GLBs load in Three r180 and both LODs stay within their scenery lots',async()=>{
  const loader=new GLTFLoader();
  // The browser test also exercises real image decoding and PBR lighting.
  loader.register(()=>({name:'geometry-inspection',loadMaterial:async()=>new MeshBasicMaterial()}));
  const kit=new Map();
  for(const [id,asset] of Object.entries(catalog)){
    const file=new URL('../web/games/moroccan-rail-runner/assets/rabat-landmarks/'+asset.file,import.meta.url);
    const bytes=await readFile(file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256);
    const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    assert.ok(gltf.scene.getObjectByName('Near'));
    assert.ok(gltf.scene.getObjectByName('Far'));
    kit.set(id,gltf.scene);
  }
  for(const id of ['hassan-tower','udayas-kasbah','mohammed-v-mausoleum-clean','rabat-tram','medina-corner','souk-cart','roadwork-barrier','bouregreg-quay']){
    assert.ok(kit.has(id),'Missing approved scenery: '+id);
  }
  for(const lowPower of [true,false]){
    const seen=new Set();
    for(const [district,lots] of Object.entries(rabatLots)){
      const root=new Group();
      addRabatLandmarks(root,district,kit,lowPower);
      const available=lots.filter(lot=>kit.has(lot.model));
      assert.equal(root.children.length,available.length);
      for(const [i,item] of root.children.entries()){
        const lot=available[i];
        seen.add(lot.model);
        const box=new Box3().setFromObject(item);
        assert.ok(box.max.x < -29 || box.min.x > 29,lot.model+' enters the running lane');
        assert.ok(box.min.z>=-.001&&box.max.z<=180.001,lot.model+' passes the chunk edge');
        assert.ok(Math.abs(box.min.y-(lot.base??.14))<.001,lot.model+' is not grounded');
        for(const level of ['Near','Far']){
          let triangles=0;
          item.getObjectByName(level).traverse(node=>{
            if(!node.isMesh)return;
            triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;
            assert.equal(node.userData.detailZ,lot.z);
            assert.ok(Number.isFinite(node.userData[level==='Near'?'detailNear':'detailFar']));
          });
          assert.ok(triangles>0);
        }
      }
    }
    assert.deepEqual(seen,new Set([...kit.keys()].filter(id=>id!=='courier-backpack-clean')));
  }
  const backpack=kit.get('courier-backpack-clean');
  assert.ok(backpack);
  const courier=createMedinaHero({backpack:backpack.getObjectByName('Near')});
  assert.equal(courier.diagnostics().bones,20);
  assert.equal(courier.diagnostics().backpack,true);
  assert.ok(courier.root.getObjectByName('Chest').getObjectByName('Near'));
  courier.dispose();
});
