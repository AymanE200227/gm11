import * as THREE from 'three';
import {Crosshair,createElement} from 'lucide';
import {HUNT,huntAlive} from './hunt-simulation.js';
import {addBrassFingers,createReel} from './hunt-gauntlet.js';

const colors=['#c794ff','#45edbc','#ffd269','#84caff','#ff9398'];
const $=selector=>document.querySelector(selector);

export function createHuntHUD(){
  const grab=$('[data-input="catch"]'),shoot=document.createElement('button');
  shoot.dataset.input='shoot';
  shoot.hidden=true;
  shoot.append(createElement(Crosshair));
  grab.after(shoot);
  for(const [button,label] of [[grab,'نشد · E'],[shoot,'نصوّب · F']]){
    button.title=label;
    button.setAttribute('aria-label',label);
    button.append(label);
  }
  const style=document.createElement('style');
  style.textContent=`
    .controls [data-input=catch],.controls [data-input=shoot]{flex-direction:column;font-size:10px;gap:2px;direction:rtl}
    .controls [data-input=shoot]{color:#ffe298;background:#452909e8;border-color:#ffc762}
    .controls button:disabled{opacity:.55;background:linear-gradient(to right,#483966 var(--ready),#071719df var(--ready))}
    .controls button{width:clamp(44px,16vw,56px)}
    .run-objective{top:max(76px,calc(env(safe-area-inset-top) + 64px));line-height:1.35}
    #objective{background:#021e1ceb;padding:3px 10px;border-radius:12px}
    #chase-meter{display:none}
    #hunt-hp{display:flex;gap:5px;justify-content:center;margin:7px auto 0;max-width:420px}
    #hunt-hp span{background:#031a19e8;flex:1;min-width:0;border-radius:6px;color:var(--ink);padding:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px;border:1px solid #ffffff20}
    #hunt-hp b{direction:ltr;float:left;margin-inline:2px}
    #hunt-hp i{display:block;clear:both;height:3px;margin-top:3px;background:linear-gradient(to right,var(--ink) var(--hp),#ffffff26 var(--hp))}
    #hunt-hp [data-out=true]{opacity:.55}
    .character-choice,#practice-records{display:none}
    #audio-toggle{top:auto;bottom:max(82px,calc(env(safe-area-inset-bottom) + 66px));z-index:0}
    #overlay{z-index:1}
    @media(max-height:500px){.hud{top:5px;inset-inline:20%;padding:2px 12px}.hud strong{font-size:13px}.hud>div{gap:1px}.run-objective{top:48px;inset-inline:12px}#hunt-hp{margin-top:4px}#hunt-hp span{padding:2px 4px}#audio-toggle{top:6px;left:6px}}
  `;
  document.head.append(style);
  const bar=document.createElement('div'),cells=[];
  bar.id='hunt-hp';
  $('.run-objective').append(bar);
  const controls=$('.controls');
  function actions(button,last,after,cooldown,g){
    const left=Math.max(0,after-g.elapsed,last+cooldown-g.elapsed,g.members[0].stumbleUntil-g.elapsed);
    button.hidden=false;
    button.disabled=left>0;
    button.style.setProperty('--ready',100*Math.max(0,1-left/cooldown)+'%');
  }
  return function update(g,seat,players){
    const own=g.members[seat],alive=huntAlive(g);
    if(!cells.length){
      for(let i=1;i<g.members.length;i++){
        const cell=document.createElement('span'),number=document.createElement('b');
        cell.style.setProperty('--ink',colors[i]);
        cell.append(number,i===seat?'نتا':players[i].name,document.createElement('i'));
        bar.append(cell);
        cells.push({cell,number});
      }
      $('.run-help').textContent=seat===0?'صوّب فخط الهارب بـ F وشدّو من قريب بـ E':'بدّل الخط ولا نقز باش تفلت من القبضة';
    }
    cells.forEach(({cell,number},index)=>{
      const p=g.members[index+1],hp=p.caught?0:p.hp;
      if(cell.dataset.hp===String(hp))return;
      cell.dataset.hp=String(hp);
      cell.dataset.out=String(p.caught);
      number.textContent=p.caught?'×':String(hp);
      cell.style.setProperty('--hp',hp+'%');
    });
    $('#best-label').textContent='باقي فالوقت';
    $('#best').textContent=Math.ceil(Math.max(0,HUNT.duration-g.elapsed)/1000)+' s';
    $('#coins-label').textContent=seat===0?'الضرر':'الصحة';
    $('#coins').textContent=String(seat===0?own.dealt:own.hp);
    $('#objective').textContent=own.caught?'تشدّيتي · تفرّج حتى تسالي الجولة':seat===0?
      'باقي '+alive+' · صوّب فخط الهارب وشدّو من قريب':
      g.hands.some(h=>Math.abs(h.x-own.x)<HUNT.handLane)?'القبضة جاية · نقز!':'هرب حتى يسالي الوقت · الفارق '+own.gap.toFixed(1)+' م';
    controls.hidden=own.caught;
    if(g.members.length===2&&!own.caught){
      const r=g.members[1],last=g.events.findLast(e=>['cover','miss','escape','hand-hit','grab'].includes(e.type));
      const hint=last&&g.elapsed-last.at<950&&({cover:'الحاجز وقف القبضة',miss:'القبضة خطات',escape:'فلتات القبضة','hand-hit':'ضربة · −22',grab:'شدّة · −35'})[last.type];
      if(hint)$('#objective').textContent=hint;
      else if(r.gripGuardUntil>g.elapsed)$('#objective').textContent='حماية مؤقتة';
      else if(seat===0)$('#objective').textContent='الفارق '+r.gap.toFixed(1)+' م · '+(Math.abs(r.x-own.x)<HUNT.handLane?'فالخط':'بدّل الخط');
    }
    if(seat===0){
      actions(grab,own.lastCatch,HUNT.catchAfter,HUNT.grabCooldown,g);
      actions(shoot,own.lastShoot,HUNT.shootAfter,HUNT.shootCooldown,g);
    }
  };
}

// One tether and one gauntlet. Even a full-range shot expires before the next cooldown.
export function createHuntVisuals(scene,audio,effects){
  const root=new THREE.Group(),tip=new THREE.Group(),markers=[];
  scene.add(root);
  const gold=new THREE.MeshStandardMaterial({color:0xffcd68,metalness:.5,roughness:.33,emissive:0x925115});
  const jade=new THREE.MeshStandardMaterial({color:0x0aa980,emissive:0x04523d});
  const tether=new THREE.Mesh(new THREE.CylinderGeometry(.032,.055,1,8),gold);
  const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.17,.19,.14,8),gold);
  const palm=new THREE.Mesh(new THREE.SphereGeometry(.19,10,6),jade);
  palm.position.y=.18;
  tip.add(cuff,palm);
  const knuckles=new THREE.InstancedMesh(new THREE.SphereGeometry(.065,8,6),gold,4);
  for(let i=0;i<4;i++)knuckles.setMatrixAt(i,new THREE.Matrix4().makeTranslation((i-1.5)*.094,.31,.065));
  tip.add(knuckles);
  const fingers=addBrassFingers(tip,gold),reel=createReel();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.add(tip,tether);
  root.visible=false;
  const up=new THREE.Vector3(0,1,0),wrist=new THREE.Vector3(),target=new THREE.Vector3(),dir=new THREE.Vector3();
  let lastEvent=0,hand,lastGame;
  return function sync(g,actors,reference,authoritative){
    if(!actors.length)return;
    if(g.practice&&lastGame!==g){lastGame=g;lastEvent=0;hand=null}
    for(let i=0;i<actors.length;i++){
      const actor=actors[i];
      if(!markers[i]){
        markers[i]=new THREE.Mesh(new THREE.RingGeometry(.39,.45,24),new THREE.MeshBasicMaterial({color:colors[i]}));
        markers[i].rotation.x=-Math.PI/2;
        scene.add(markers[i]);
      }
      const marker=markers[i];
      marker.visible=actor.root.visible;
      marker.position.copy(actor.shadow.position);
      marker.position.y+=.012;
    }
    // Effects follow confirmed event IDs so replaying unacked inputs cannot double-play hits.
    for(const e of authoritative.events){
      if(e.id<=lastEvent)continue;
      lastEvent=e.id;
      if(g.elapsed-e.at>600)continue;
      if(e.type==='shoot')audio.tone(210,.21,'triangle',800);
      if(e.type==='lunge')audio.play('attack');
      if(e.type==='cover'||e.type==='escape'||e.type==='miss')audio.tone(370,.16,'triangle',110);
      if(e.type==='grab'||e.type==='hand-hit'){
        const p=g.members[e.seat];
        effects.emit(p.x,p.y+.9,reference-p.gap,'hit',14);
        audio.play('hit');
      }
    }
    const h=g.hands[0],catcher=g.members[0],age=g.elapsed-catcher.lastCatch;
    if(g.members.length===2&&!reduced.matches){
      const miss=g.events.findLast(e=>['miss','cover','escape'].includes(e.type));
      const dt=miss?g.elapsed-miss.at:-1;
      if(dt>=0&&dt<HUNT.duelRecovery)actors[0].root.rotation.z=-.16*Math.sin(Math.PI*dt/HUNT.duelRecovery);
    }
    const pose=reel(g.elapsed,h,g.phase==='running',age>=0&&age<260,reduced.matches);
    root.visible=!!h||(age>=0&&age<260);
    if(pose?.returning)root.visible=true;
    if(!root.visible)return;
    fingers(pose?.curl??(reduced.matches?.45:Math.min(1,Math.abs(age-110)/110)));
    hand??=actors[0].root.getObjectByName('RightHand');
    if(hand)hand.getWorldPosition(wrist);
    else wrist.set(catcher.x+.3,catcher.y+1,reference);
    const reach=h?h.reach:HUNT.grabRange*Math.sin(age/260*Math.PI);
    target.set(h?h.x:catcher.x,h&&reach>0 ? .85 : catcher.y+1,reference-reach);
    if(h&&reach===0)target.lerp(wrist,.8);
    if(pose?.returning){
      target.set(pose.x,.85,reference-pose.reach);
      target.lerp(wrist,1-THREE.MathUtils.smoothstep(pose.reach,0,1.2));
    }
    dir.subVectors(target,wrist);
    tether.scale.y=dir.length();
    tether.position.lerpVectors(wrist,target,.5);
    tether.quaternion.setFromUnitVectors(up,dir.normalize());
    tip.quaternion.copy(tether.quaternion);
    tip.position.copy(target);
  };
}
