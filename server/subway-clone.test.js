import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newSubwayRun,subwayInput,stepSubway} from '../web/subway-clone-simulation.js';
import {runnerCharacters,selectableRunnerCharacters} from '../web/runner-character-catalog.js';
const run=()=>({...newSubwayRun(),phase:'playing'}),tick=(s,n=1,cs=[],ps=[])=>{for(let i=0;i<n;i++)stepSubway(s,1/60,cs,ps);return s;};
const train={id:'train',x:0,z:100,minZ:0,maxZ:80,halfX:8,maxY:26,kind:'train',roof:true,surface:[[0,26],[80,26]]};
test('clone: lane changes settle in .27 seconds and cannot leave the three road lanes',()=>{const s=run();subwayInput(s,'left');tick(s,17);assert.equal(s.x,20);assert.equal(subwayInput(s,'left'),false);subwayInput(s,'right');subwayInput(s,'right');tick(s,17);assert.equal(s.x,-20);assert.equal(subwayInput(s,'right'),false);});
test('clone: native jump arc, no air-jump, and shoes increase the apex',()=>{let apex=[];for(const shoes of [0,15]){const s=run();s.sneakers=shoes;assert.equal(subwayInput(s,'jump'),true);let y=0;for(let i=0;i<120;i++){tick(s);y=Math.max(y,s.y);if(i===10)assert.equal(subwayInput(s,'jump'),false);}apex.push(y);assert.equal(s.y,0);}assert.ok(apex[0]>19&&apex[0]<=20);assert.ok(apex[1]>45);});
test('clone: frontal train contact catches the player rather than teleporting onto its roof',()=>{const s=run();tick(s,10,[train]);assert.equal(s.phase,'over');assert.equal(s.y,0);});
test('clone: landing and running on a train roof is safe, and leaving its end falls to the road',()=>{const s=run();s.distance=110;s.y=27;s.vy=-10;tick(s,20,[train]);assert.equal(s.phase,'playing');assert.equal(s.ground,26);assert.equal(s.y,26);tick(s,100,[train]);assert.equal(s.phase,'playing');assert.equal(s.ground,0);assert.equal(s.y,0);});
test('clone: a ramp supports the feet without a ground-level front crash',()=>{const s=run();const ramp={...train,z:90,minZ:0,maxZ:90,maxY:26,ramp:true,surface:[[0,0],[90,26]]};tick(s,35,[ramp]);assert.equal(s.phase,'playing');assert.ok(s.y>15);});
test('clone: roll clears the overhead barrier, standing does not, down swipe dives during a jump',()=>{const c={...train,roof:false,kind:'roll',maxY:22},s=run();subwayInput(s,'roll');tick(s,12,[c]);assert.equal(s.phase,'playing');assert.equal(tick(run(),12,[c]).phase,'over');const a=run();subwayInput(a,'jump');tick(a,10);subwayInput(a,'roll');assert.equal(a.vy,-90);tick(a,30);assert.equal(a.y,0);});
test('clone: board consumes one local item, protects one impact, and clears the matching visible obstacle',()=>{const s=run();subwayInput(s,'board');assert.equal(s.boards,2);assert.equal(subwayInput(s,'board'),false);tick(s,12,[train]);assert.equal(s.phase,'playing');assert.equal(s.board,0);assert.ok(s.cleared.has('train'));tick(s,160,[train]);assert.equal(s.phase,'playing');});
test('clone: two side stumbles within the guard window result in capture',()=>{const s=run();s.lane=1;s.x=s.fromX=20;const c={...train,x:13,id:'edge'};tick(s,8,[c]);assert.equal(s.phase,'playing');assert.ok(s.guard>0);tick(s,50);const second={...c,id:'edge2',z:s.distance+2};tick(s,3,[second]);assert.equal(s.phase,'over');});
test('clone: magnet attracts distant cross-lane coins, ordinary pickups stay local, and no wallet is involved',()=>{const s=run(),coin={id:'coin',kind:'coin',x:20,y:126,z:140};tick(s,1,[],[coin]);assert.equal(s.coins,0);s.magnet=10;tick(s,1,[],[coin]);assert.equal(s.coins,1);tick(s,2,[],[coin]);assert.equal(s.coins,1);assert.equal(s.wallet,undefined);const power={id:'power',kind:'SuperSneakers',x:0,y:7,z:s.distance+40};tick(s,1,[],[power]);assert.equal(s.sneakers,0);});
test('clone: multiplier expiry never removes earned points and pause freezes simulation',()=>{const s=run();s.multiplier=.2;tick(s,30);const score=s.score;tick(s,30);assert.ok(s.score>=score);s.phase='paused';const before=JSON.stringify(s);tick(s,60);assert.equal(JSON.stringify(s),before);});
test('clone: jetpack is immune to ground obstacles, expires, and lands without penetrating the floor',()=>{const s=run();s.jetpack=.6;tick(s,30,[train]);assert.equal(s.phase,'playing');assert.ok(s.y>40);tick(s,180);assert.equal(s.jetpack,0);assert.equal(s.y,0);});
test('arcade lists the publishable Moroccan game in portrait alongside the existing games',async()=>{
  const {arcadeGames}=await import('../web/arcade.js');
  assert.deepEqual(Object.keys(arcadeGames),['catch-run','moroccan-pool','palace-chess','palace-parcheesi','palace-xo','gladihoppers','subway-runner','kasbah','rabat-dawn','atlas-duel','game11-arena','sale-tram-unity']);
  assert.equal(arcadeGames['catch-run'].localPath,'/games/catch-run/index.html');
  assert.equal(arcadeGames['catch-run'].portrait,true);
  assert.equal(arcadeGames['catch-run'].route,'kasbah');
  assert.equal(arcadeGames['rabat-dawn'].route,'dawn');
  assert.equal(arcadeGames['rabat-dawn'].entry,'/games/subway-runner/index-648.html');
  assert.equal(arcadeGames['atlas-duel'].entry,'/games/game11-arena/index-duel.html');
  assert.equal(arcadeGames['atlas-duel'].landscape,true);
  assert.equal(arcadeGames['moroccan-pool'].localPath,'/pool-practice.html');
  assert.equal(arcadeGames['sale-tram-unity'].portrait,true);
  assert.equal(arcadeGames['sale-tram-unity'].landscape,false);
  const {files,unity}=JSON.parse(await readFile(new URL('../web/assets-manifest.json',import.meta.url)));
  const shared=files.filter(file=>file.path.startsWith('games/moroccan-rail-runner/'));
  assert.ok(shared.some(file=>file.path.endsWith('/medina-runner.glb.gz')));
  assert.ok(shared.every(file=>file.path.includes('/assets/character/') || file.path.includes('/unity-sale/android/')));
  for (const name of ['SaleTram.data','SaleTram.wasm']) {
    const key='games/moroccan-rail-runner/unity-sale/Build/'+name;
    const original=await readFile(new URL('../web/'+key,import.meta.url));
    let offset=0;
    for(const path of unity[key]){
      const part=shared.find(file=>file.path===path);
      assert.ok(part.size<=12*1024*1024);
      assert.equal(createHash('sha256').update(original.subarray(offset,offset+part.size)).digest('hex'),part.sha256);
      offset+=part.size;
    }
    assert.equal(offset,original.length);
  }
  assert.equal(arcadeGames['sale-tram-unity'].runnerPath,'/games/moroccan-rail-runner/unity-sale/index.html');
});
test('Rail Runner reuses the two canonical selectable City Runner model files',async()=>{
  assert.deepEqual(selectableRunnerCharacters.map(character=>character.id),['rigged-pete','moroccan-red']);
  assert.ok(!selectableRunnerCharacters.some(character=>character.id==='moroccan-teal'));
  for(const id of ['rigged-pete','moroccan-red']){
    const character=runnerCharacters.find(candidate=>candidate.id===id);
    const bytes=await readFile(new URL('../web/games/subway-runner/assets/'+character.file,import.meta.url));
    const jsonLength=bytes.readUInt32LE(12);
    const gltf=JSON.parse(bytes.toString('utf8',20,20+jsonLength));
    assert.ok(gltf.meshes?.length>0,id);
    if(id==='rigged-pete')assert.deepEqual(new Set(gltf.animations.map(clip=>clip.name)),new Set(['Run','Jump','Idle','Slide']));
  }
});
