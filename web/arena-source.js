import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createElement,ArrowLeft,ArrowRight,ArrowUp,Swords,Shield,MoveRight,Play,Pause,Volume2,VolumeX,RotateCcw} from 'lucide';
import {createArena,advanceArena,arenaInput,arenaBot,arenaWeapons,arenaGear,arenaStyles,ARENA} from './arena-simulation.js';
import {GameAudio} from './game-audio-source.js';
import {GameEffects} from './game-effects-source.js';
import {arenaPose} from './arena-animation.js';
import {createArenaContactLayer} from './arena-contact.js';
import {GameClock} from './game-clock.js';
import {HeldInput} from './held-input.js';
const $=s=>document.querySelector(s),params=new URL(location.href).searchParams,online=params.get('online')==='1',low=params.get('quality')==='low',bots=params.get('bots')!=='0';
const audio=new GameAudio(),menu=$('#menu'),start=$('#start'),held=new Map(),keys=new Map();
const heldInput=new HeldInput();
const applyContactLayer=createArenaContactLayer(low,matchMedia('(prefers-reduced-motion: reduce)'));
let scene,camera,renderer,effects,frame=0,last=0,state='loading',game=null,seat=0,sequence=0,origin=null,authority=null,receivedAt=0,serverNow=0,pending=[],lastEvent=0,hudAt=0,pauseAt=0,lastCommand=null;
const fighters=[],debris=[],physics=new CANNON.World({gravity:new CANNON.Vec3(0,-12,0)});physics.addBody(new CANNON.Body({mass:0,shape:new CANNON.Plane(),quaternion:new CANNON.Quaternion().setFromEuler(-Math.PI/2,0,0)}));
const shapes={left:ArrowLeft,right:ArrowRight,jump:ArrowUp,attack:Swords,block:Shield,dodge:MoveRight};
const glyph=(el,icon,text)=>{el.replaceChildren(createElement(icon));if(text)el.append(text);};
document.querySelectorAll('[data-command]').forEach(b=>glyph(b,shapes[b.dataset.command]));glyph(start,Play,'نلعب');glyph($('#pause'),Pause);glyph($('#sound'),Volume2);
$('#pause').hidden=online;
const networkClock=new GameClock();
const time=()=>online?networkClock.now(performance.now()):performance.now();
function tell(data){if(parent!==window)parent.postMessage(data,origin||'*');}
function equipStats(){const w=arenaWeapons[$('#weapon').value],g=arenaGear[$('#gear').value];$('#equipment-stats').textContent=`الضرر ${w.damage} · المدى ${w.range}m · السرعة ${g.speed} · الحماية ${Math.round(g.armor*100)}%`;}
$('#weapon').onchange=$('#gear').onchange=equipStats;equipStats();
try{const saved=localStorage.getItem('game11-arena-style');if(arenaStyles[saved])$('#fighter-style').value=saved;}catch{}
$('#fighter-style').onchange=()=>{try{localStorage.setItem('game11-arena-style',$('#fighter-style').value);}catch{}};
function material(color,metalness=0){return new THREE.MeshStandardMaterial({color,roughness:metalness?.38:.85,metalness});}
function warrior(color){
  const root=new THREE.Group(),body=new THREE.Bone();root.add(body);const skin=material(0xb57b55),cloth=material(color),steel=material(0x9daeb5,.7),gold=material(0xd7af57,.65),dark=material(0x17202b);
  const mesh=(parent,geometry,mat,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;};
  mesh(body,new THREE.CapsuleGeometry(.25,.35,3,7),cloth,0,1.18);mesh(body,new THREE.SphereGeometry(.23,10,8),skin,0,1.85);
  mesh(body,new THREE.SphereGeometry(.26,10,8,0,Math.PI*2,0,Math.PI*.62),steel,0,1.88);mesh(body,new THREE.BoxGeometry(.35,.075,.08),dark,0,1.9,.207);mesh(body,new THREE.BoxGeometry(.045,.21,.07),gold,0,1.83,.24);
  mesh(body,new THREE.ConeGeometry(.13,.32,4),cloth,0,2.2);mesh(body,new THREE.CylinderGeometry(.32,.4,.4,9),cloth,0,.85);mesh(body,new THREE.CylinderGeometry(.32,.32,.08,9),gold,0,1.05);
  mesh(body,new RoundedBoxGeometry(.4,.38,.12,1,.035),steel,0,1.28,.23);mesh(body,new THREE.OctahedronGeometry(.065),gold,0,1.29,.31);
  mesh(body,new THREE.ConeGeometry(.075,.17,4),skin,0,1.81,.23);for(const x of [-.09,.09])mesh(body,new THREE.SphereGeometry(.025,6,4),dark,x,1.87,.217);
  const capeBones=[];let capeParent=body;for(let i=0;i<3;i++){const b=new THREE.Bone();b.position.set(0,i?-.24:1.5,i?0:-.23);capeParent.add(b);mesh(b,new THREE.BoxGeometry(.43+i*.025,.26,.035),cloth,0,-.12,-.035);capeBones.push(b);capeParent=b;}
  const joints={};for(const [name,x] of [['L',-.32],['R',.32]]){
    const arm=new THREE.Bone();arm.position.set(x,1.52,0);body.add(arm);mesh(arm,new THREE.SphereGeometry(.18,8,6),steel);mesh(arm,new THREE.CapsuleGeometry(.09,.19,3,6),skin,0,-.18);
    const elbow=new THREE.Bone();elbow.position.y=-.37;arm.add(elbow);mesh(elbow,new THREE.CapsuleGeometry(.085,.19,3,6),skin,0,-.13);mesh(elbow,new THREE.SphereGeometry(.105,7,6),steel,0,-.32);joints['arm'+name]=arm;joints['elbow'+name]=elbow;
    const leg=new THREE.Bone();leg.position.set(x*.53,.82,0);body.add(leg);mesh(leg,new THREE.CapsuleGeometry(.12,.2,3,6),cloth,0,-.2);const knee=new THREE.Bone();knee.position.y=-.4;leg.add(knee);mesh(knee,new THREE.CapsuleGeometry(.1,.19,3,6),steel,0,-.16);mesh(knee,new RoundedBoxGeometry(.23,.18,.4,1,.04),dark,0,-.34,.08);joints['leg'+name]=leg;joints['knee'+name]=knee;
  }
  const weapon=new THREE.Group();joints.elbowR.add(weapon);weapon.position.set(0,-.33,.04);
  const sword=mesh(weapon,new THREE.BoxGeometry(.07,.9,.11),steel,0,-.38);mesh(weapon,new THREE.BoxGeometry(.27,.07,.13),gold,0,.02);mesh(weapon,new THREE.CylinderGeometry(.045,.045,.21,7),dark,0,.13);
  const shield=mesh(joints.elbowL,new THREE.CylinderGeometry(.3,.3,.065,10),cloth,0,-.25,.12);shield.rotation.x=Math.PI/2;mesh(shield,new THREE.SphereGeometry(.095,8,6),gold,0,.07,0);const axe=mesh(weapon,new THREE.BoxGeometry(.34,.3,.08),steel,.1,-.7);axe.visible=false;
  const shieldRim=mesh(shield,new THREE.TorusGeometry(.275,.018,3,12),gold,0,.045,0);shieldRim.rotation.x=Math.PI/2;
  const ring=mesh(root,new THREE.RingGeometry(.4,.49,24),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.6,side:THREE.DoubleSide}),0,.012);ring.rotation.x=-Math.PI/2;
  const slash=mesh(root,new THREE.TorusGeometry(.85,.035,3,20,Math.PI*.9),new THREE.MeshBasicMaterial({color:0xffd780,transparent:true,opacity:.5,depthWrite:false}),0,1);slash.visible=false;
  // Rigid bone weights batch all armor/body pieces into two skinned draws, preserving articulated limbs.
  root.updateMatrixWorld(true);const bones=[],parts=[[],[]],removed=[];root.traverse(n=>{if(n.isBone)bones.push(n);});const skeleton=new THREE.Skeleton(bones);
  body.traverse(n=>{if(!n.isMesh||n===shield||n.parent===shield||weapon===n.parent)return;let bone=n.parent;while(bone&&!bone.isBone)bone=bone.parent;if(!bone)return;const g=n.geometry.index?n.geometry.toNonIndexed():n.geometry.clone();g.applyMatrix4(n.matrixWorld);const count=g.attributes.position.count,indices=new Uint16Array(count*4),weights=new Float32Array(count*4),colors=new Float32Array(count*3);for(let i=0;i<count;i++){indices[i*4]=bones.indexOf(bone);weights[i*4]=1;n.material.color.toArray(colors,i*3);}g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));parts[n.material.metalness>.5?1:0].push(g);removed.push(n);});
  for(const n of removed){n.removeFromParent();n.geometry.dispose();}
  const colored=[];parts.forEach((list,i)=>{const geometry=mergeGeometries(list);list.forEach(g=>g.dispose());const m=new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:i?.4:.8,metalness:i?.7:0}));m.frustumCulled=false;m.castShadow=true;root.add(m);m.bind(skeleton);const a=geometry.getAttribute('color'),slots=[];for(let n=0;n<a.count;n++)if(Math.abs(a.getX(n)-cloth.color.r)<.0001&&Math.abs(a.getY(n)-cloth.color.g)<.0001&&Math.abs(a.getZ(n)-cloth.color.b)<.0001)slots.push(n);colored.push({a,slots});});
  let currentStyle;
  return {root,body,joints,weapon,sword,shield,axe,slash,update(p,g,dt){
    const style=p.style||'atlas';if(currentStyle!==style){currentStyle=style;cloth.color.set(arenaStyles[style]?.color||arenaStyles.atlas.color);for(const {a,slots}of colored){for(const n of slots)a.setXYZ(n,cloth.color.r,cloth.color.g,cloth.color.b);a.needsUpdate=true;}}
    root.position.x=THREE.MathUtils.damp(root.position.x,p.x,25,dt);root.position.y=THREE.MathUtils.damp(root.position.y,p.y,28,dt);root.rotation.y=THREE.MathUtils.damp(root.rotation.y,p.facing>0?Math.PI/2:-Math.PI/2,22,dt);
    const pose=arenaPose(p,g.elapsed,arenaWeapons[p.weapon]),{stride:run,air,strike:swing}=pose,blend=1-Math.exp(-24*dt);
    body.position.y=THREE.MathUtils.lerp(body.position.y,pose.dodge?-.25:Math.sin(g.elapsed*.005)*.012-Math.abs(run)*.025,blend);
    body.rotation.x=THREE.MathUtils.lerp(body.rotation.x,pose.dead?1.4:pose.dodge?.45:pose.recoil*-.2,blend);body.rotation.y=THREE.MathUtils.lerp(body.rotation.y,pose.torso,blend);
    capeBones.forEach((b,i)=>{b.rotation.x=.12+Math.abs(run)*(.14+i*.04)+Math.sin(g.elapsed*.009-i*.9)*.045;});
    for(const [n,sign] of [['L',1],['R',-1]]){
      const angle=(joint,axis,value)=>joint.rotation[axis]=THREE.MathUtils.lerp(joint.rotation[axis],value,blend);
      angle(joints['leg'+n],'x',air?-.5:pose.dodge?-.6:run*.68*sign);angle(joints['knee'+n],'x',air?1.1:pose.dodge?1.2:Math.max(0,-run*sign)*1.05);
      angle(joints['arm'+n],'x',n==='R'?pose.shoulder:p.blocking?-1.05:-.25-run*.4);angle(joints['arm'+n],'z',n==='R'?-.08-swing*.25:.12);angle(joints['elbow'+n],'x',n==='R'?pose.elbow:p.blocking?-1.1:-.7);
    }
    sword.scale.y=p.weapon==='spear'?1.8:1;axe.visible=p.weapon==='axe';sword.visible=p.weapon!=='axe';slash.visible=swing>.6;slash.rotation.z=-swing*1.8;shield.visible=p.gear!=='light'||p.blocking;
  }};
}
async function world(){
  const image=new Image();image.src='../subway-runner/assets/medina-materials-v3.webp';await image.decode();
  const tile=(column,row,repeat)=>{const c=document.createElement('canvas');c.width=c.height=low?256:512;c.getContext('2d').drawImage(image,column*image.width/2,row*image.height/2,image.width/2,image.height/2,0,0,c.width,c.height);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);t.anisotropy=4;return t;};
  const texture=tile(0,0,[1,1]),paving=tile(0,1,[5,5]);
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(8.2,8.7,.45,48),[material(0x315d60),new THREE.MeshStandardMaterial({map:paving,roughness:.86,color:0xb7b9b0}),material(0x315d60)]);floor.position.y=-.24;floor.receiveShadow=true;scene.add(floor);
  const mat=new THREE.MeshStandardMaterial({map:texture,color:0xc6b58f,roughness:.84});
  const wall=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,18),trim=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material(0xd3ad61,.5),54),d=new THREE.Object3D();
  for(let n=0;n<18;n++){const angle=Math.PI/2+.08+n/17*(Math.PI-.16),x=Math.sin(angle)*10,z=Math.cos(angle)*10;d.position.set(x,2.1,z);d.scale.set(1.85,4.2,.65);d.rotation.y=angle;d.updateMatrix();wall.setMatrixAt(n,d.matrix);for(let k=0;k<3;k++){d.position.set(x,k*1.6+.3,z);d.scale.set(1.95,.12,.8);d.updateMatrix();trim.setMatrixAt(n*3+k,d.matrix);}}
  wall.instanceMatrix.needsUpdate=true;trim.instanceMatrix.needsUpdate=true;scene.add(wall,trim);
  const archmat=material(0xa7a88e),arch=new THREE.Mesh(new THREE.TorusGeometry(2,.33,6,24,Math.PI),archmat);arch.position.set(0,1.8,-9.55);scene.add(arch);for(const x of [-2,2]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.3,.4,2,8),archmat);p.position.set(x,.9,-9.5);scene.add(p);}
  const inlay=new THREE.Mesh(new THREE.RingGeometry(3.8,3.84,64),material(0xd3aa51,.7));inlay.rotation.x=-Math.PI/2;inlay.position.y=.006;scene.add(inlay);
  const tileInlay=new THREE.Mesh(new THREE.RingGeometry(6.5,7.35,64),new THREE.MeshStandardMaterial({map:tile(1,0,[12,1]),roughness:.65}));tileInlay.rotation.x=-Math.PI/2;tileInlay.position.y=.008;scene.add(tileInlay);
  const banners=new THREE.InstancedMesh(new THREE.BoxGeometry(.8,2.5,.05),material(0x194f53),6),seats=new THREE.InstancedMesh(new THREE.BoxGeometry(1.5,.4,.6),mat,12),crowd=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.16,.42,2,6),material(0x6d6b8d),12),crowdHeads=new THREE.InstancedMesh(new THREE.SphereGeometry(.13,7,5),material(0xbb8d67),12);
  for(let n=0;n<12;n++){const angle=1.9+n/11*2.45,x=Math.sin(angle)*8.1,z=Math.cos(angle)*8.1;d.position.set(x,.35,z);d.scale.set(1,1,1);d.rotation.set(0,angle,0);d.updateMatrix();seats.setMatrixAt(n,d.matrix);d.position.y=1;d.updateMatrix();crowd.setMatrixAt(n,d.matrix);d.position.y=1.52;d.updateMatrix();crowdHeads.setMatrixAt(n,d.matrix);if(n%2===0){d.position.set(x*1.2,3.2,z*1.2);d.updateMatrix();banners.setMatrixAt(n/2,d.matrix);}}
  for(const mesh of [banners,seats,crowd,crowdHeads]){mesh.instanceMatrix.needsUpdate=true;scene.add(mesh);}
  const stars=new THREE.BufferGeometry(),points=new Float32Array(60*3);for(let i=0;i<60;i++)points.set([Math.sin(i*2.4)*22,7+(i%11),-15-Math.cos(i)*5],i*3);stars.setAttribute('position',new THREE.BufferAttribute(points,3));scene.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0xb9c7e5,size:.07,fog:false})));
  for(const x of [-5.3,5.3]){const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(.28,.43,1.1,8),material(0x7b7974));pedestal.position.set(x,.55,-2.6);scene.add(pedestal);const flame=new THREE.Mesh(new THREE.IcosahedronGeometry(.18,0),new THREE.MeshBasicMaterial({color:0xffbf6b}));flame.position.set(x,1.25,-2.6);scene.add(flame);const lamp=new THREE.PointLight(0xffc386,45,12,2);lamp.position.copy(flame.position);scene.add(lamp);}
}
function spawnDebris(p){if(low)return;for(let n=0;n<5;n++){const mesh=new THREE.Mesh(new THREE.BoxGeometry(.07,.07,.07),material(0xe6bf73,.5)),body=new CANNON.Body({mass:.1,position:new CANNON.Vec3(p.x,1,0),shape:new CANNON.Box(new CANNON.Vec3(.035,.035,.035))});body.velocity.set((Math.random()-.5)*4,2+Math.random()*3,(Math.random()-.5)*3);physics.addBody(body);scene.add(mesh);debris.push({mesh,body,life:1});}}
function send(command){if(state!=='playing'||!game)return;const now=time();advanceArena(game,now);try{const seq=++sequence;const accepted=arenaInput(game,seat,command,seq,now);lastCommand={command,seq,accepted};if(online){pending.push({command,seq,at:now});tell({type:'game11-arena-input',command,seq});}if(command==='attack')audio.play('attack');if(command==='jump')audio.play('jump');}catch(error){lastCommand={command,error:error.message};}}
function syncHeld(previous){const next=heldInput.active();for(const field of ['move','block'])if(!previous||next[field]!==previous[field])send(next[field]);}
function release(){for(const b of held.values())b.classList.remove('active');held.clear();keys.clear();heldInput.clear();syncHeld();}
for(const b of document.querySelectorAll('[data-command]')){b.onpointerdown=e=>{e.preventDefault();audio.unlock().catch(()=>{});b.setPointerCapture(e.pointerId);if(b.dataset.hold){const previous=heldInput.active();held.set(e.pointerId,b);heldInput.press('p'+e.pointerId,b.dataset.command);b.classList.add('active');syncHeld(previous);}else send(b.dataset.command);};b.onpointerup=b.onpointercancel=e=>{const active=held.get(e.pointerId);if(active){const previous=heldInput.active();held.delete(e.pointerId);heldInput.release('p'+e.pointerId);if(![...held.values()].includes(active))active.classList.remove('active');syncHeld(previous);}};b.onlostpointercapture=b.onpointercancel;}
const keymap={a:'left',ArrowLeft:'left',d:'right',ArrowRight:'right',w:'jump',ArrowUp:'jump',' ':'jump',j:'attack',k:'block',l:'dodge'};
addEventListener('keydown',e=>{const command=keymap[e.key];if(!command||e.repeat)return;e.preventDefault();audio.unlock().catch(()=>{});keys.set(e.key,command);if(['left','right','block'].includes(command)){const previous=heldInput.active();heldInput.press('k'+e.key,command);syncHeld(previous);}else send(command);});
addEventListener('keyup',e=>{const previous=heldInput.active();keys.delete(e.key);heldInput.release('k'+e.key);syncHeld(previous);});addEventListener('blur',release);
let heartbeat=0;
function snapshot(room){if(authority&&room.game.serverNow<authority.game.serverNow)return;authority=room;seat=room.seat;serverNow=room.game.serverNow+Math.min(150,(room.transport?.rtt||0)/2);receivedAt=performance.now();networkClock.sample(room.game.serverNow,receivedAt,room.transport?.rtt||0);const ack=room.game.members[seat].seq;pending=pending.filter(p=>p.seq>ack);sequence=Math.max(sequence,ack);game=structuredClone(room.game);for(const p of pending)try{advanceArena(game,p.at);arenaInput(game,seat,p.command,p.seq,p.at);}catch{}if(room.status==='finished'){game.phase='finished';game.winner=room.game.winner;game.draw=room.game.draw;}if(state!=='loading'){state='playing';if(!frame){last=performance.now();schedule();}}}
addEventListener('message',e=>{if(!online||e.source!==parent||!/^https?:\/\//.test(e.origin)||origin&&origin!==e.origin)return;if(e.data?.type==='game11-arena-input-rejected'){pending=pending.filter(p=>!e.data.sequences?.includes(p.seq));return;}if(e.data?.type!=='game11-arena-state'||e.data.room?.kind!=='arena')return;origin=e.origin;snapshot(e.data.room);});
function schedule(){if(!document.hidden&&['ready','playing'].includes(state)&&!frame)frame=requestAnimationFrame(tick);}
function tick(t){frame=0;if(document.hidden)return;const dt=Math.max(0,Math.min(.05,(t-last)/1000));last=t;
  if(game&&state==='playing'){
    advanceArena(game,time());if(!online&&bots)arenaBot(game,1,time());
    if(t-heartbeat>400){heartbeat=t;const active=heldInput.active();if(active.move!=='move-stop')send(active.move);if(active.block==='block')send('block');}
    if(game.phase==='running'){menu.hidden=true;for(const event of game.events)if(event.id>lastEvent){lastEvent=event.id;if(['hit','block'].includes(event.type)){const p=game.members[event.seat];effects.emit(p.x,1,.1,event.type==='hit'?'hit':'coin',14);audio.play(event.type==='hit'?'hit':'coin');spawnDebris(p);$('#feedback').textContent=event.type==='block'?'صد الضربة':`−${event.damage}`;}}}
    if(game.startedAt!==null&&time()<game.startedAt){menu.hidden=false;$('#loadout').hidden=true;start.hidden=true;$('#status').textContent='غادي نبداو: '+Math.ceil((game.startedAt-time())/1000);}
    if(game.phase==='finished'){menu.hidden=false;$('#loadout').hidden=true;$('#menu h1').textContent=game.draw?'تعادل':game.winner===seat?'ربحتي!':'سالات المبارزة';$('#status').textContent=game.reason==='time'?'سالا الوقت · الحياة المتبقية حسمات النتيجة':game.reason==='abandon'?'انسحاب':'الضربة الأخيرة';start.hidden=online;glyph(start,RotateCcw,'نعاود');state='finished';release();}
    if(t>hudAt){hudAt=t+100;$('#clock').textContent=Math.max(0,Math.ceil((ARENA.duration-game.elapsed)/1000));for(const [i,p] of game.members.entries()){const el=$(`[data-seat="${i}"]`);el.querySelector('.health').value=p.hp;el.querySelector('.stamina').value=p.stamina;el.querySelector('strong').textContent=online?authority?.players[i]?.name||`المبارز ${i+1}`:i?'روبو التدريب':'نتا';}for(const b of document.querySelectorAll('[data-command]')){const p=game.members[seat];b.disabled=game.phase!=='running'||b.dataset.command==='attack'&&(p.stamina<18||game.elapsed-p.attackAt<arenaWeapons[p.weapon].cooldown)||b.dataset.command==='dodge'&&(p.stamina<28||game.elapsed-p.dodgeAt<1100);}}
  }
  const visual=game||createArena(0);if(!game){visual.members[0].style=$('#fighter-style').value;visual.members[1].style='sahara';}fighters.forEach((f,i)=>f.update(visual.members[i],visual,dt));effects.update(dt);physics.step(1/60,dt,3);for(let i=debris.length-1;i>=0;i--){const d=debris[i];d.life-=dt;d.mesh.position.copy(d.body.position);d.mesh.quaternion.copy(d.body.quaternion);if(d.life<=0){physics.removeBody(d.body);scene.remove(d.mesh);d.mesh.geometry.dispose();d.mesh.material.dispose();debris.splice(i,1);}}
  applyContactLayer(scene,fighters,game,authority?.game);
  if(game){const [a,b]=game.members,center=(a.x+b.x)/2,width=Math.abs(a.x-b.x)+3.4,portrait=camera.aspect<1;
    const distance=Math.max(portrait?8.5:6.8,width/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect));
    camera.position.x=THREE.MathUtils.damp(camera.position.x,center,6,dt);camera.position.z=THREE.MathUtils.damp(camera.position.z,distance,5,dt);camera.lookAt(camera.position.x,1.25,0);
  }renderer.render(scene,camera);schedule();
}
function resize(){const r=$('#scene').getBoundingClientRect();renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1:1.5));renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.fov=camera.aspect<1?56:46;camera.position.set(0,2.8,camera.aspect<1?15:8);camera.lookAt(0,1.25,0);camera.updateProjectionMatrix();renderer.render(scene,camera);}
async function init(){try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;$('#scene').append(renderer.domElement);scene=new THREE.Scene();scene.background=new THREE.Color(0x18232e);scene.fog=new THREE.Fog(0x18232e,16,36);camera=new THREE.PerspectiveCamera(45,1,.1,60);scene.add(new THREE.HemisphereLight(0xc4d7ef,0x676051,2.5));const moon=new THREE.DirectionalLight(0xe4e7fc,3);moon.position.set(-4,12,7);scene.add(moon);if(!low){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);Object.assign(moon.shadow.camera,{left:-8,right:8,top:5,bottom:-5,near:.5,far:30});moon.shadow.bias=-.0005;}
  await world();effects=new GameEffects(scene,{low});for(const color of [0x27b6a1,0xc65672]){const f=warrior(color);fighters.push(f);scene.add(f.root);}resize();new ResizeObserver(resize).observe($('#scene'));state='ready';start.disabled=false;$('#status').textContent=online?'كل سلاح والعتاد محلولين · اختار ووجد راسك':bots?'تدريب مع روبو · بلا رهان':'تدريب على هدف · الروبو موقف من الإدارة';$('#mode-label').textContent=online?'1 ضد 1 · 10 + 10 كوينز':'تدريب · بلا كوينز';tell({type:'game11-arcade-ready'});if(online&&authority)snapshot(authority);last=performance.now();schedule();
  }catch(e){console.error(e);$('#status').textContent='تعذر تحميل الحلبة. عاود فتح اللعبة.';tell({type:'game11-arcade-error'});}}
start.onclick=()=>{audio.unlock().catch(()=>{});if(state==='paused'){game.startedAt+=performance.now()-pauseAt;state='playing';menu.hidden=true;glyph($('#pause'),Pause);last=performance.now();schedule();return;}if(online){start.disabled=true;$('#loadout').hidden=true;$('#status').textContent='كنتسناو اللاعب الآخر';tell({type:'game11-arena-ready',weapon:$('#weapon').value,gear:$('#gear').value,style:$('#fighter-style').value});return;}game=createArena(performance.now(),true);game.members[0].weapon=$('#weapon').value;game.members[0].gear=$('#gear').value;game.members[0].style=$('#fighter-style').value;game.members[1].style='sahara';game.startedAt=performance.now()+1500;sequence=0;lastEvent=0;state='playing';start.hidden=true;last=performance.now();schedule();};
$('#pause').onclick=()=>{if(state!=='playing')return;release();pauseAt=performance.now();state='paused';menu.hidden=false;start.hidden=false;$('#loadout').hidden=true;$('#status').textContent='التدريب واقف';glyph(start,Play,'نكمل');glyph($('#pause'),Play);};
$('#sound').onclick=()=>{audio.enabled=!audio.enabled;glyph($('#sound'),audio.enabled?Volume2:VolumeX);$('#sound').setAttribute('aria-pressed',String(audio.enabled));audio.unlock().catch(()=>{});};
document.addEventListener('visibilitychange',()=>{audio.setActive(!document.hidden);release();if(document.hidden){cancelAnimationFrame(frame);frame=0;if(!online&&state==='playing')$('#pause').click();}else{last=performance.now();schedule();}});
addEventListener('pagehide',()=>{cancelAnimationFrame(frame);audio.dispose();effects?.dispose();const geos=new Set(),mats=new Set(),textures=new Set();scene?.traverse(n=>{if(n.geometry)geos.add(n.geometry);for(const m of n.material?Array.isArray(n.material)?n.material:[n.material]:[]){mats.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});for(const r of [...geos,...mats,...textures])r.dispose();renderer?.dispose();});
window.game11ArenaState=()=>({state,online,seat,phase:game?.phase,members:game?.members,elapsed:game?.elapsed,events:game?.events,winner:game?.winner,draw:game?.draw,ack:authority?.game.members[seat].seq,pending:pending.length,held:held.size,lastCommand,drawCalls:renderer?.info.render.calls,geometries:renderer?.info.memory.geometries,textures:renderer?.info.memory.textures});
window.game11ArenaPixels=()=>{renderer.render(scene,camera);const gl=renderer.getContext(),c=renderer.domElement,bytes=new Uint8Array(c.width*c.height*4),colors=new Set();gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);for(let i=0;i<bytes.length;i+=160)colors.add(bytes[i]+','+bytes[i+1]+','+bytes[i+2]);return {colors:colors.size,width:c.width,height:c.height};};
init();
