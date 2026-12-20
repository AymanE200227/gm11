import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arenaPose} from '../web/atlas-duel-pose.js';
import {createArena,arenaWeapons} from '../web/atlas-duel.js';
import {duelSounds} from '../web/atlas-duel-audio.js';

test('Atlas drill gives each weapon a continuous windup, full reach and settled recovery',()=>{
  const p=createArena().members[0];p.attackAt=100;
  for(const [weapon,w] of Object.entries(arenaWeapons)){
    p.weapon=weapon;
    const at=age=>arenaPose(p,100+age,w);
    for(const axis of ['shoulder','elbow','torso']){
      assert.ok(Math.abs(at(0)[axis]-at(-1)[axis])<.001);
      assert.ok(Math.abs(at(w.windup+w.recovery-.001)[axis]-at(-1)[axis])<.001);
    }
    assert.equal(at(w.windup).strike,1);
    assert.ok(at(w.windup/2).shoulder>at(0).shoulder);
  }
});
test('Atlas swing, body impact, block and parry use one audio timeline with mute and replay',()=>{
  const play=duelSounds();
  const calls=[],m={enabled:true,active:true,context:{state:'running'},noise:()=>{},tone:f=>calls.push(f)};
  const g=createArena(),p=g.members[0];
  p.weapon='axe';p.attackId=1;p.attackAt=0;
  g.elapsed=100;play(g,m);assert.deepEqual(calls,[]);
  g.elapsed=275;play(g,m);play(g,m);
  g.elapsed=335;
  const add=(type,parry=false)=>{g.events.push({type,parry,at:g.elapsed,id:g.events.length+1,source:0});play(g,m);play(g,m)};
  add('hit');add('block');add('block',true);
  assert.deepEqual(calls,[148.5,99,830,830*1.49,1570,1570*1.49]);
  m.enabled=false;add('hit');m.enabled=true;play(g,m);
  m.active=false;add('block');m.active=true;play(g,m);
  assert.equal(calls.length,6);
  const replay=createArena();replay.members[1].weapon='spear';
  replay.events.push({type:'hit',id:1,at:0,source:1});play(replay,m);
  assert.equal(calls.at(-1),197);
});
