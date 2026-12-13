import test from 'node:test';
import assert from 'node:assert/strict';
import {arcadeAsset} from '../cloudflare/arcade-assets.js';
test('Arcade assets isolate named games and do not expose release or account objects',async()=>{
  let calls=0;const bucket={head:async()=>{calls++;return null;}};
  for(const path of ['/games/unknown/game.js','/games/subway-surfers-clone/index.html','/downloads/game11.apk','/games/gladihoppers/../../../private','/games/subway-runner'])assert.equal((await arcadeAsset(new Request('https://games.test'+path),bucket)).status,404);
  assert.equal(calls,0);
  assert.equal((await arcadeAsset(new Request('https://games.test/games/subway-runner/game.js',{method:'POST'}),bucket)).status,405);
});
test('Arcade serves wasm MIME, conditional requests, HEAD and bounded ranges',async()=>{
  const bytes=new Uint8Array([0,97,115,109,1,0,0,0]);let fetched=0;
  const bucket={head:async()=>({size:8,httpEtag:'"game"',etag:'game'}),get:async(key,options)=>{fetched++;const r=options.range;return {body:r?bytes.slice(r.offset,r.offset+r.length):bytes};}};
  const url='https://games.test/games/gladihoppers/Build/Gladihoppers.wasm.code.unityweb';
  const full=await arcadeAsset(new Request(url),bucket);assert.equal(full.status,200);assert.equal(full.headers.get('Content-Type'),'application/wasm');assert.deepEqual(new Uint8Array(await full.arrayBuffer()),bytes);
  assert.match(full.headers.get('Content-Security-Policy'),/frame-ancestors https:\/\/broad-hall/);
  const head=await arcadeAsset(new Request(url,{method:'HEAD'}),bucket);assert.equal(head.headers.get('Content-Length'),'8');assert.equal(await head.text(),'');assert.equal(fetched,1);
  assert.equal((await arcadeAsset(new Request(url,{headers:{'If-None-Match':'"game"'}}),bucket)).status,304);
  const partial=await arcadeAsset(new Request(url,{headers:{Range:'bytes=0-3'}}),bucket);assert.equal(partial.status,206);assert.equal(partial.headers.get('Content-Range'),'bytes 0-3/8');assert.equal((await partial.arrayBuffer()).byteLength,4);
  for(const range of ['bytes=20-30','bytes=2-1','bytes=0-2,4-6'])assert.equal((await arcadeAsset(new Request(url,{headers:{Range:range}}),bucket)).status,416);
});

test('Runner character resources use GLB MIME and retain public credit access',async()=>{
  const bucket={head:async()=>({size:4,httpEtag:'"model"',etag:'model'}),get:async()=>({body:new Uint8Array([103,108,84,70])})};
  const base='https://games.test/games/subway-runner/assets/';
  const model=await arcadeAsset(new Request(base+'moroccan-boy-teal.glb'),bucket);
  assert.equal(model.status,200);assert.equal(model.headers.get('Content-Type'),'model/gltf-binary');
  const credits=await arcadeAsset(new Request(base+'MOROCCAN_CHARACTERS.txt'),bucket);
  assert.equal(credits.headers.get('Content-Type'),'text/plain; charset=utf-8');
  const medina=await arcadeAsset(new Request('https://games.test/games/moroccan-rail-runner/assets/imperial-medina/blue-cargo.glb'),bucket);
  assert.equal(medina.status,200);
  assert.equal(medina.headers.get('Content-Type'),'model/gltf-binary');
});
