import {athlete} from './kasbah-athlete.js';
import {streetRound,advanceStreet,streetInput,ability,squad} from './kasbah-round.js';
import {kasbahView} from './kasbah-view.js';
import * as THREE from 'three';
import {createElement,Play,Pause,RotateCcw,ArrowLeft,ArrowRight,ArrowUp,ArrowDown,Hand,Volume2,VolumeX,Shield,Footprints,Magnet,Rocket,Sparkles} from 'lucide';
import {createRunnerWorld,createChaseProps,LANE_SPACING} from './runner-world-source.js';
import {loadRunnerCharacter,createRunnerActor,disposeRunnerTemplates} from './runner-characters-source.js';
import {runnerCharacters,selectableRunnerCharacters,practiceRunnerCharacters,validRunnerCharacter,DEFAULT_RUNNER} from './runner-character-catalog.js';
import {CHASE,createChase,chaseInput as classicInput,advanceChase as advanceClassic,courseRow,courseIndex} from './chase-simulation.js';
import {MEDINA,createMedinaRun,advanceMedinaRun,medinaInput,medinaRow,medinaObstacles,medinaCoins,visibleMedinaPickups,medinaEffects,medinaChallenges} from './runner-medina-simulation.js';
import {readPracticeRecords,savePracticeRun} from './runner-practice-records.js';
import {createRunnerPowerupVisuals} from './runner-powerup-visuals-source.js';
import {createMedinaDetails} from './runner-medina-details-source.js';
import {GameEffects} from './game-effects-source.js';
import {GameAudio} from './game-audio-source.js';
import {updateRunnerBot} from './runner-bot.js';
import {createRunnerCoins} from './runner-coins-source.js';
import {runnerRadioTracks} from './runner-radio-catalog.js';
import {GameClock} from './game-clock.js';
import {advanceHunt,huntInput,huntAlive} from './hunt-simulation.js';
import {createHuntHUD,createHuntVisuals} from './hunt-presentation.js';
import {huntRosterLoader} from './hunt-roster-loader.js';
import {createDawn,dawnMenu} from './runner-dawn.js';
import {courier,createCourier} from './rabat-courier.js';
import {trainingRound,think as trainBot} from './hunt-training.js';
import {loadMedinaRunner} from './subway-clone-medina-runner.js';
import {medinaAnimationSlots} from './medina-animation-catalog.js';

const $=s=>document.querySelector(s),overlay=$('#overlay'),start=$('#start'),pause=$('#pause'),params=new URL(location.href).searchParams;
const online=params.get('online')==='1',requestedQuality=params.get('quality');
const kasbah=!online&&params.get('route')==='kasbah'&&params.get('bots')!=='0';
let streetView;
const dawn=kasbah||!online&&params.get('route')==='dawn';
if(dawn)dawnMenu();
const limitedHardware=matchMedia('(pointer: coarse)').matches||navigator.hardwareConcurrency<=4||(navigator.deviceMemory>0&&navigator.deviceMemory<=4);
const quality=['low','high'].includes(requestedQuality)?requestedQuality:limitedHardware?'low':'auto';
const sprinterSettings=Object.fromEntries(medinaAnimationSlots.map(([key])=>[key,params.get('anim-'+key)]));
const training=kasbah||dawn&&params.get('bots')!=='0'&&['runner','catcher'].includes(params.get('training'));
const humanSeat=kasbah?(params.get('training')==='catcher'?0:1):params.get('training')==='runner'?1:0;
const hunt=training||online&&params.get('mode')==='hunt',race=params.get('mode')==='race',protocol=hunt?'hunt':race?'race':'chase';
const glyph=(button,shape,text='')=>{button.replaceChildren(createElement(shape));if(text)button.append(text);};
glyph(start,Play,'نلعب');glyph(pause,Pause);
for(const [key,shape] of Object.entries({left:ArrowLeft,right:ArrowRight,jump:ArrowUp,slide:ArrowDown,catch:Hand,board:Shield}))glyph($(`[data-input="${key}"]`),shape);
$('[data-input="catch"]').hidden=true;pause.hidden=online;
const huntHUD=hunt?createHuntHUD():null;
const roster=hunt?huntRosterLoader(loadRunnerCharacter,{
  onRetry:(_id,attempt)=>{$('#loading-stage').textContent='كنعاودو تحميل الشخصية · '+attempt+' / 2';}
}):null;
let huntVisuals;
let renderer,scene,camera,environment,propsFactory,coinMesh,resizeObserver,frame=0,last=0,state='loading',simulation=null;
let seat=0,sequence=0,pixelRatio=1,slowFrames=0,hudAt=0,receivedAt=0,serverNow=0,authority=null,pending=[],parentOrigin=null;
const actors=[],obstacles=new Map(),pool=new Map(),dummy=new THREE.Object3D(),collected=new Set();
let best=0;try{best=Number(localStorage.getItem('game11-runner-best'))||0;}catch{}
let selectedCharacter=params.get('character'),actorGeneration=0,actorSeat=-1,shadowGeometry,shadowTexture;
if(!online)try{const saved=localStorage.getItem('game11-practice-character');if(validRunnerCharacter(saved))selectedCharacter=saved;}catch{}
let actorLoadingKey='',actorLoadingPromise;
let effects,powerupVisuals,medinaDetails,lastFootstep=-1,lastY=0,lastToken=0,lastHit=-1,finishAt=0,lastAdventureEvent=0;
const adventure=g=>g?.mode==='medina';
const advanceChase=(g,t)=>kasbah?advanceStreet(g,t):hunt?advanceHunt(g,t):adventure(g)?advanceMedinaRun(g,t):advanceClassic(g,t);
const chaseInput=(g,s,c,n,t)=>kasbah?streetInput(g,s,c,n,t):hunt?huntInput(g,s,c,n,t):adventure(g)?medinaInput(g,s,c,n,t):classicInput(g,s,c,n,t);
const experience=$('#experience-select');$('#experience-choice').hidden=online;
try{experience.value=params.get('experience')||localStorage.getItem('game11-runner-experience')||'medina';}catch{experience.value='medina';}
if(!['medina','classic'].includes(experience.value))experience.value='medina';
experience.onchange=()=>{try{localStorage.setItem('game11-runner-experience',experience.value);}catch{}};
const powerLabels={boots:'بلغة القفز',magnet:'مغناطيس',jetpack:'فانوس الطيران',multiplier:'النقط ×2',board:'الزربية',boost:'قفزة الأطلس'};
const powerIcons=Object.fromEntries(Object.entries({boots:Footprints,magnet:Magnet,jetpack:Rocket,multiplier:Sparkles,board:Shield,boost:ArrowUp}).map(([k,v])=>[k,createElement(v).outerHTML]));
const audio=new GameAudio();let lastLeg=1;
const networkClock=new GameClock();
audio.loadSample('coin','assets/coin-pickup.mp3');
const soundtrack=new Audio();soundtrack.loop=true;soundtrack.preload='none';soundtrack.volume=.25;let musicUnlocked=false,musicTrack='',microphoneActive=false;
function applyTrack(id){const track=runnerRadioTracks.find(t=>t.id===id)||runnerRadioTracks[0];if(musicTrack===track.id)return;musicTrack=track.id;soundtrack.src='assets/'+track.file;if(musicUnlocked&&audio.enabled)soundtrack.play().catch(()=>{});}
function unlockAudio(){if(microphoneActive)return;audio.unlock().then(()=>audio.startAmbience()).catch(()=>{});musicUnlocked=true;if(audio.enabled&&soundtrack.paused)soundtrack.play().catch(()=>{});}
applyTrack(params.get('track'));
const botsAllowed=params.get('bots')!=='0';
addEventListener('game11-model-progress',e=>{$('#load-progress').value=45+Math.min(1,e.detail)*50;});
$('#robot-choice').hidden=online||!botsAllowed;
$('#robot-mode').onchange=()=>{$('#practice-role').hidden=!$('#robot-mode').checked;experience.disabled=$('#robot-mode').checked;};
glyph($('#audio-toggle'),Volume2);$('#audio-toggle').onclick=()=>{audio.enabled=!audio.enabled;glyph($('#audio-toggle'),audio.enabled?Volume2:VolumeX);$('#audio-toggle').setAttribute('aria-pressed',String(audio.enabled));if(!audio.enabled)soundtrack.pause();else unlockAudio();};
if(!validRunnerCharacter(selectedCharacter))try{selectedCharacter=localStorage.getItem('game11-runner-character');}catch{}
if(!validRunnerCharacter(selectedCharacter))selectedCharacter=DEFAULT_RUNNER;
const characterSelect=$('#character-select');
const characterChoices=online?(selectedCharacter==='classic'?runnerCharacters.filter(c=>c.id==='classic'):selectableRunnerCharacters):dawn?[courier,...practiceRunnerCharacters]:practiceRunnerCharacters;
const practiceKey=dawn?'game11-dawn-character':'game11-practice-character';
if(dawn){
  selectedCharacter=courier.id;
  try{
    const choice=localStorage.getItem(practiceKey);
    if(characterChoices.some(c=>c.id===choice))selectedCharacter=choice;
  }catch{}
}
if(!characterChoices.some(c=>c.id===selectedCharacter))selectedCharacter=DEFAULT_RUNNER;
if(training){
  selectedCharacter=courier.id;
  $('#robot-choice').hidden=true;
  overlay.querySelector('h1').textContent=humanSeat?'فلت من الروبو':'شدّ الروبو';
  $('.run-help').textContent=humanSeat?'بدّل الخط ولا نقز باش تفلت من القبضة':'طلّق القبضة بـ F وشدّ من قريب بـ E';
}
for(const c of characterChoices){const option=document.createElement('option');option.value=c.id;option.textContent=c.name;characterSelect.append(option);}
characterSelect.value=selectedCharacter;characterSelect.disabled=true;
$('#best').textContent=best+' m';
try{const records=readPracticeRecords(localStorage);if(records.runs)$('#practice-records').textContent=`أفضل نتيجة ${records.bestScore} · أفضل مسافة ${records.bestDistance}م · تدريب فهاد الجهاز`;}catch{}
const materials={stone:new THREE.MeshStandardMaterial({color:0x9eaaa1,roughness:.95}),teal:new THREE.MeshStandardMaterial({color:0x18776e,roughness:.75}),gold:new THREE.MeshStandardMaterial({color:0xf3c963,roughness:.3,metalness:.65}),rail:new THREE.MeshStandardMaterial({color:0x8babb0,roughness:.32,metalness:.7}),dark:new THREE.MeshStandardMaterial({color:0x263a42,roughness:.85}),ivory:new THREE.MeshStandardMaterial({color:0xe6ddc0,roughness:.9})};
function tell(data){if(parent!==window)parent.postMessage(data,parentOrigin||'*');}
function now(){return online?networkClock.now(performance.now()):performance.now();}
function schedule(){cancelAnimationFrame(frame);if(!document.hidden&&['playing','waiting','ready','result'].includes(state))frame=requestAnimationFrame(tick);}
function render(){renderer?.render(scene,camera);}
async function reset() {
  overlay.dataset.paused='false';
  for(const [id,model] of obstacles){model.visible=false;const kind=model.userData.kind;if(!pool.has(kind))pool.set(kind,[]);pool.get(kind).push(model);obstacles.delete(id);}
  for(const a of actors)a.root.rotation.y=Math.PI;
  const robot=botsAllowed&&$('#robot-mode').checked,runner=robot&&$('#practice-role').value==='police'?1:0;
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  if(training){
    simulation=kasbah?streetRound(seed,humanSeat):trainingRound(seed,humanSeat,courier.id);
    authority={game:simulation,players:simulation.members.map((_,i)=>({id:i,name:i===humanSeat?'نتا':'روبو التدريب'}))};
  }else{
    simulation=!robot&&experience.value==='medina'?createMedinaRun(seed,performance.now(),{guard:botsAllowed}):createChase(seed,runner,performance.now(),!robot);simulation.robotPractice=robot;
    simulation.members.forEach((p,i)=>{p.runnerCharacter=selectedCharacter;p.character=(robot&&i!==runner||adventure(simulation)&&i===1)?'classic':selectedCharacter;});
  }
  start.disabled=true;await ensureActors(simulation.members.map(p=>p.character));start.disabled=false;
  for(const a of actors)a.root.rotation.y=Math.PI;
  simulation.startedAt=performance.now();simulation.ready=[true,true];seat=training?humanSeat:0;sequence=0;collected.clear();lastToken=0;lastFootstep=-1;lastHit=-1;lastAdventureEvent=0;
  $('#pickup-feedback').dataset.until='0';$('#pickup-feedback').hidden=true;
  unlockAudio();state='playing';document.body.classList.remove('character-preview');characterSelect.disabled=false;overlay.hidden=true;start.hidden=false;pause.disabled=false;last=performance.now();glyph(pause,Pause);schedule();
}
function finish() {
  overlay.dataset.paused='false';
  state='result';finishAt=performance.now();pause.disabled=true;
  best=Math.max(best,Math.floor(simulation.distance));if(!online&&!training)try{localStorage.setItem('game11-runner-best',String(best));}catch{}
  $('#best').textContent=best+' m';
  const won=hunt?simulation.winners.includes(seat):simulation.winner===seat;
  overlay.querySelector('h1').textContent=online?(simulation.draw?'تعادل':won?'ربحتي!':'سالات المطاردة'):'سالات الجولة';
  const reasons={caught:'البوليسي شد الهارب',crash:'اصطدام مع حاجز',escaped:'الهارب نجا',abandon:'انسحاب',disconnect:'انقطع الاتصال','double-crash':'اصطدام بجوج','two-legs':'سالات الجولتين','score-race':'اللي جمع أكثر نقط ربح السباق'};
  $('#status').textContent=(reasons[simulation.reason]||'')+' · '+(online?`${simulation.scores?.[seat]||0} : ${simulation.scores?.[1-seat]||0}`:Math.floor(simulation.distance)+' متر');
  if(adventure(simulation)){try{const record=savePracticeRun(localStorage,simulation);$('#practice-records').textContent=`أفضل نتيجة ${record.bestScore} · أفضل مسافة ${record.bestDistance}م · سجلات تدريب فهاد الجهاز`;}catch{}$('#status').textContent=(simulation.reason==='caught'?'البوليسي شدك بعد التعثر':reasons[simulation.reason]||'سالات الجولة')+` · ${simulation.score} نقطة · ${simulation.members[0].tokens} كوين تدريب`;}
  $('#powerup-bar').hidden=true;$('#challenge-strip').hidden=true;
  if(training){
    overlay.querySelector('h1').textContent=won?'ربحتي التدريب!':'ربح الروبو';
    $('#status').textContent=simulation.scores[seat]+' نقطة · تدريب مجاني بلا كوينز';
  }else if(hunt){
    const outcome={'caught-all':'تشدّو الهاربين كاملين',survived:'سالا الوقت'}[simulation.reason]||reasons[simulation.reason]||'سالات الجولة';
    const payout=authority.payouts?.[authority.players[seat].id]||0;
    $('#status').textContent=outcome+' · '+simulation.scores[seat]+' نقطة · '+(simulation.draw?'ترجعات ليك 10 كوينز':payout?'نصيبك '+payout+' كوينز':'خسرتي 10 كوينز');
    $('.run-help').textContent=simulation.winners.map(i=>authority.players[i].name).join(' · ');
  }
  start.hidden=online;glyph(start,RotateCcw,'نعاود نلعب');overlay.hidden=false;render();last=performance.now();schedule();
}
function input(command) {
  unlockAudio();
  if(state!=='playing'||!simulation||now()<simulation.startedAt)return;
  if(hunt&&(simulation.members[seat].caught||command==='board'||(seat!==0&&(command==='catch'||command==='shoot'))))return;
  const time=now(),seq=sequence+1;
  try {
    advanceChase(simulation,time);chaseInput(simulation,seat,command,seq,time);sequence=seq;
    if(command==='jump'&&simulation.members[seat].vy>0)audio.play('jump');if(command==='slide'&&simulation.members[seat].slideUntil>simulation.elapsed)audio.play('slide');
    if(online){pending.push({command,seq,at:time});tell({type:`game11-${protocol}-input`,command,seq});}
  } catch {}
}
function setPause(){
  if(online)return;
  if(state==='playing'){streetView?.(simulation,actors,false);state='paused';overlay.dataset.paused='true';overlay.querySelector('h1').textContent='وقفة';$('#status').textContent=Math.floor(simulation.distance)+' متر';glyph(start,Play,'نكمل');overlay.hidden=false;glyph(pause,Play);}
  else if(state==='paused'){simulation.startedAt=performance.now()-simulation.totalTicks*CHASE.step;state='playing';overlay.dataset.paused='false';overlay.hidden=true;glyph(pause,Pause);last=performance.now();schedule();}
}
function reconcile(room) {
  if(simulation&&authority?.id===room.id&&room.game.serverNow<authority.game.serverNow)return;
  authority=room;seat=room.seat;serverNow=room.game.serverNow+Math.min(150,(room.transport?.rtt||0)/2);receivedAt=performance.now();
  networkClock.sample(room.game.serverNow,receivedAt,room.transport?.rtt||0);
  applyTrack(room.runnerTrack);
  const ack=room.game.members[seat].seq;
  pending=pending.filter(p=>p.seq>ack);sequence=Math.max(sequence,ack);
  simulation=structuredClone(room.game);
  const skins=room.game.members.map(p=>validRunnerCharacter(p.character)?p.character:selectedCharacter);
  if(!hunt||!actorLoadingPromise)ensureActors(skins).then(()=>{
    if(hunt&&!$('#loading').hidden){$('#load-progress').value=100;$('#loading').hidden=true;}
    if(online&&authority.status==='playing'&&!authority.game.ready[seat])tell({type:`game11-${protocol}-ready`});
  }).catch(error=>{
    console.error(error);$('#status').textContent='ما قدرناش نحملو الشخصية';
    if(hunt){
      state='error';$('#loading').hidden=true;overlay.hidden=false;start.disabled=start.hidden=false;
      glyph(start,RotateCcw,'نعاود المحاولة');tell({type:'game11-arcade-error'});
    }
  });
  for(const p of pending){try{advanceChase(simulation,p.at);chaseInput(simulation,seat,p.command,p.seq,p.at);}catch{}}
  if(room.status==='finished'){simulation.winner=room.game.winner;simulation.draw=room.game.draw;finish();return;}
  const previous=state;state=simulation.startedAt===null?'waiting':'playing';
  document.body.classList.remove('character-preview');characterSelect.disabled=true;
  overlay.hidden=state==='playing'&&serverNow>=simulation.startedAt;
  start.hidden=true;if(!frame||!['waiting','playing'].includes(previous)){last=performance.now();schedule();}
}
addEventListener('message',e=>{
  if(!online||e.source!==parent||!/^https?:\/\//.test(e.origin))return;
  if(parentOrigin&&e.origin!==parentOrigin)return;
  if(e.data?.type==='game11-game-audio-duck'){microphoneActive=!!e.data.active;if(microphoneActive){soundtrack.pause();audio.setActive(false);}else if(musicUnlocked)unlockAudio();return;}
  if(e.data?.type===`game11-${protocol}-input-rejected`){pending=pending.filter(p=>!e.data.sequences?.includes(p.seq));return;}
  if(e.data?.type!==`game11-${protocol}-state`||!e.data.room?.game||e.data.room.kind!==protocol)return;
  parentOrigin=e.origin;
  if(roster&&state==='loading'&&Array.isArray(e.data.room.game.members)){
    roster.preload(e.data.room.game.members.map(p=>p.character).filter(validRunnerCharacter));
  }
  if(state!=='loading'&&state!=='error')reconcile(e.data.room);else authority=e.data.room;
});
function syncObstacles(reference) {
  const first=Math.max(0,firstRow(reference)-1),visible=new Set();
  for(let i=first;i<first+6;i++) {
    const row=adventure(simulation)?medinaRow(simulation.seed,i):courseRow(simulation.seed,i,simulation.rulesVersion||1),z=reference-row.distance;if(z>15||z< -125)continue;
    for(const [n,hazard] of (adventure(simulation)?medinaObstacles(simulation,i):row.obstacles||[row]).entries()){
      const id=i*3+n;visible.add(id);let model=obstacles.get(id);
      if(!model){model=pool.get(hazard.kind)?.pop()||propsFactory.create(hazard.kind);model.userData.kind=hazard.kind;scene.add(model);obstacles.set(id,model);}
      model.visible=!(adventure(simulation)&&simulation.clearedUntil>simulation.distance&&hazard.distance<simulation.clearedUntil);model.position.set(hazard.lane*LANE_SPACING,0,adventure(simulation)?reference-hazard.distance:z);
    }
  }
  for(const [id,model] of obstacles)if(!visible.has(id)){model.visible=false;const kind=model.userData.kind;if(!pool.has(kind))pool.set(kind,[]);pool.get(kind).push(model);obstacles.delete(id);}
}
function update(dt) {
  if(!simulation)return;
  advanceChase(simulation,now());
  if(simulation.robotPractice)updateRunnerBot(simulation,1-seat,now());
  if(training&&!kasbah)trainBot(simulation,now());
  // Only the server may end an online match; prediction can stop locally at a suspected collision.
  if((simulation.winner!==null||simulation.draw)&&!online){finish();return;}
  const own=simulation.members[seat],runner=simulation.members[simulation.runner],chasing=online||simulation.robotPractice;
  if(lastLeg!==simulation.leg){lastLeg=simulation.leg;lastToken=0;lastHit=-1;lastFootstep=-1;}
  const reference=hunt&&!own.caught?(own.gap||0):0;
  const ownDistance=hunt?simulation.distance+reference:race?own.distance||0:simulation.distance-(seat===simulation.runner?0:simulation.gap);
  environment.update(ownDistance);medinaDetails?.update(ownDistance);syncObstacles(ownDistance);
  const medina=adventure(simulation),activePowers=medina?medinaEffects(own,simulation.elapsed):{};
  powerupVisuals?.sync(medina?visibleMedinaPickups(simulation):[],ownDistance,simulation.elapsed);
  actors.forEach((a,i)=>{
    const p=simulation.members[i],z=hunt?reference-(p.gap||0):race?ownDistance-(p.distance||0):(seat===simulation.runner?0:-simulation.gap)-(i===simulation.runner?0:-simulation.gap);
    a.root.visible=medina?(i===0||simulation.guard.enabled&&simulation.gap<7&&!activePowers.jetpack):!simulation.practice||i===simulation.runner;
    if(hunt){
      // A runner looks forward. Hide pursuers once they are between the runner and camera.
      a.root.visible=a.shadow.visible=!p.caught&&(i===seat||own.caught||z<1.7);
      if(kasbah&&i!==seat&&!own.caught){
        a.root.visible=a.shadow.visible=!p.caught&&z<3.9&&(z<-.7||Math.abs(p.x-own.x)>1.1);
      }
      if(!a.root.visible)return;
    }
    if(medina&&i===1)for(const material of a.ownedMaterials){material.transparent=true;material.opacity=THREE.MathUtils.clamp((4.8-simulation.gap)/1.5,0,1);material.depthWrite=material.opacity>.95;}
    // Keep the courier's silhouette readable when the guard crosses the camera.
    // This only affects the dawn practice guard, never a player's collision pose.
    if(dawn&&medina&&i===1){
      const lateral=Math.abs(a.root.position.x-actors[0].root.position.x);
      const visibility=THREE.MathUtils.smoothstep(lateral,.28,1.45);
      for(const material of a.ownedMaterials){
        material.opacity*=visibility;
        material.depthWrite=material.opacity>.95;
      }
      a.shadow.visible=a.root.visible;
      a.root.visible&&=visibility>.01;
    }
    const goalX=p.x,goalY=p.y+a.floor;
    // Reconciliation corrections blend visually; authoritative collision coordinates remain untouched.
    const blend=1-Math.exp(-35*dt);a.root.position.x=THREE.MathUtils.lerp(a.root.position.x,goalX,blend);
    a.root.position.y=THREE.MathUtils.lerp(a.root.position.y,goalY,blend);a.root.position.z=THREE.MathUtils.lerp(a.root.position.z,z,blend);
    a.root.rotation.z=THREE.MathUtils.damp(a.root.rotation.z,THREE.MathUtils.clamp((p.lane*LANE_SPACING-p.x)*-.07,-.14,.14),14,dt);
    const extension=kasbah&&i===0?simulation.elapsed-Math.max(p.lastShoot,p.lastCatch):Infinity;
    a.update(dt,{throwWeight:extension<650?THREE.MathUtils.smoothstep(extension,0,140)*(1-THREE.MathUtils.smoothstep(extension,360,650)):0,y:Math.max(0,p.y-(p.support||0)),vy:p.vy,sliding:simulation.elapsed<p.slideUntil,riding:medina&&i===0&&activePowers.board,flying:medina&&i===0&&activePowers.jetpack,running:(!race||p.health>0)&&(simulation.phase==='running'||!simulation.rulesVersion)&&!(medina&&i===0&&(activePowers.jetpack||activePowers.board)),speed:simulation.speed||10,hit:simulation.lastCollision?.seat===i&&simulation.elapsed-simulation.lastCollision.at<500?(simulation.elapsed-simulation.lastCollision.at)/1000:0});a.shadow.position.set(a.root.position.x,(p.support||0)+(kasbah?.062:.015),z);a.shadow.material.opacity=race&&i!==seat?.12:Math.max(.12,.5-p.y*.15);
    powerupVisuals?.actor(a.root,medina&&i===0?{...activePowers,board:activePowers.board&&!activePowers.jetpack}:{},simulation.elapsed);
  });
  const portrait=camera.aspect<.8,police=chasing&&!race&&own.role==='police';
  // Side-by-side score races need all three lanes visible. Pursuit retains its
  // close role camera; following a single lane hid the rival offscreen on phones.
  huntVisuals?.(simulation,actors,reference,authority.game);
  const wide=race||hunt,followY=own.caught?0:own.y;
  const fov=kasbah?THREE.MathUtils.damp(camera.fov,(portrait?64:58)+(own.boost>simulation.elapsed?7:0),8,dt):wide&&portrait?72:medina?(portrait?68:62):56;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
  const cameraX=kasbah?own.x*.7+own.lane*.34:wide?0:own.x*(medina?.6:.95),cameraY=kasbah?2.74:hunt?4.1:medina?2.9:portrait?2.2:2.5,cameraZ=kasbah?(portrait?6.45:6.6):wide?(portrait?9.2:7.5):medina?7.4:police?4.9:portrait?4.7:5.6;
  camera.position.x=THREE.MathUtils.damp(camera.position.x,cameraX,14,dt);camera.position.y=THREE.MathUtils.damp(camera.position.y,cameraY+followY*.8,12,dt);camera.position.z=THREE.MathUtils.damp(camera.position.z,cameraZ+followY*.22,9,dt);camera.lookAt(camera.position.x,kasbah?2.18+followY*.55:1.35+followY*.55,-7);
  const step=Math.floor(simulation.distance/2.8);
  if(!own.caught&&(own.y===0||medina&&Math.abs(own.y-own.support)<.02)&&simulation.phase==='running'&&step!==lastFootstep&&!activePowers.board){effects.emit(own.x,own.y+.06,.15,'dust',3);audio.play('step');lastFootstep=step;}
  if(lastY>.1&&own.y===0)effects.emit(own.x,.08,0,'dust',10);lastY=own.y;
  if(own.tokens>lastToken){effects.emit(own.x,1,0,'coin',9);audio.play('coin');lastToken=own.tokens;}
  if(simulation.lastCollision?.seat===seat&&simulation.lastCollision.at!==lastHit){effects.emit(own.x,.85,0,'hit',22);audio.play('hit');lastHit=simulation.lastCollision.at;$('#collision-feedback').textContent=`اصطدام: ${{bus:'طوبيس',car:'طوموبيل',train:'طرام',bar:'حاجز علوي',crate:'صندوق'}[simulation.lastCollision.kind]||'حاجز'}`;$('#collision-feedback').classList.add('visible');setTimeout(()=>$('#collision-feedback').classList.remove('visible'),1100);}
  effects.update(dt,simulation.phase==='running'?(simulation.speed||10):0);
  let count=0;
  if(medina){
    const picked=new Set(own.collected);
    for(let row=Math.max(0,firstRow(ownDistance)-1);row<firstRow(ownDistance)+6;row++)for(const c of medinaCoins(simulation.seed,row)){
      let z=ownDistance-c.distance,x=c.lane*LANE_SPACING,y=c.y;
      if(count>=96||picked.has(c.id)||z< -110||z>2||y>5&&!activePowers.jetpack&&own.y<3)continue;
      if(activePowers.magnet&&z> -7&&Math.abs(y-(own.y+.9))<3.5){const t=THREE.MathUtils.smoothstep(z,-7,0);x=THREE.MathUtils.lerp(x,own.x,t);y=THREE.MathUtils.lerp(y,own.y+.9,t);}
      dummy.position.set(x,y,z);dummy.rotation.set(0,simulation.elapsed*.003,0);dummy.updateMatrix();coinMesh.set(count++,dummy.matrix);
    }
    for(const event of simulation.events)if(event.id>lastAdventureEvent){
      if(event.type==='powerup'||event.type==='board'||event.type==='board-break'){const kind=event.kind||'board';$('#pickup-feedback').textContent=event.type==='board-break'?'الزربية حْماتك من الاصطدام':event.type==='board'?'الزربية خدامة · حماية من ضربة':powerLabels[kind];$('#pickup-feedback').dataset.until=String(simulation.elapsed+1500);effects.emit(own.x,own.y+1,0,'coin',14);audio.tone(event.type==='board-break'?180:650,.22,'triangle',event.type==='board-break'?65:1100);}
      lastAdventureEvent=event.id;
    }
  }else if(!hunt||seat!==0&&!own.caught){
  for(let row=Math.max(0,firstRow(ownDistance));row<firstRow(ownDistance)+5;row++) {
    const obstacle=courseRow(simulation.seed,row,simulation.rulesVersion||1),coinLane=obstacle.safeLane??(obstacle.lane===1?-1:obstacle.lane+1);
    for(let n=0;n<5;n++){
      const id=row*5+n,z=ownDistance-(obstacle.distance+7+n*1.4);
      if(id<=own.lastCoin||z< -100||z>5)continue;
      dummy.position.set(coinLane*LANE_SPACING,1.05,z);dummy.rotation.set(0,simulation.elapsed*.003,0);dummy.updateMatrix();coinMesh.set(count++,dummy.matrix);
    }
  }
  }
  coinMesh.commit(count);
  if(performance.now()>hudAt) {
    hudAt=performance.now()+100;$('#distance').textContent=Math.floor(race?own.distance||0:simulation.distance)+' m';
    if(hunt)huntHUD(simulation,seat,authority.players);
    else{
    $('#coins').textContent=String(race?simulation.scores[seat]:(own.tokens||0)*3);$('#coins-label').textContent='نقط المسار';
    $('#best-label').textContent=chasing?(own.role==='runner'?'الهارب':'البوليسي'):'المستوى';$('#best').textContent=chasing?Math.max(0,Math.ceil((CHASE.duration-simulation.elapsed)/1000))+' s':String(simulation.level||1);
    $('#objective').textContent=chasing?`الجولة ${simulation.leg||1}/2 · ${own.role==='runner'?'نجا لـ45 ثانية وجمع النقط':'قرب لـ1.45 متر وشد الهارب'} · ${simulation.scores?.[seat]||0} / ${simulation.scores?.[1-seat]||0}`:`تدريب · ${own.health??3} محاولات · السرعة ×${((simulation.speed||9.5)/9.5).toFixed(2)}`;
    $('#chase-meter').max=chasing?11:3;$('#chase-meter').value=chasing?simulation.gap:own.health??3;
    if(race){$('#best-label').textContent='المنافس';$('#best').textContent=String(simulation.scores[1-seat]);$('#objective').textContent=own.health?`سباق النقط · ${own.health} محاولات · ${Math.max(0,Math.ceil((90000-simulation.elapsed)/1000))}s · الكوين = 25 نقطة`:'سالات محاولاتك · كنتسناو المنافس يكمل';$('#chase-meter').max=3;$('#chase-meter').value=own.health;for(const b of document.querySelectorAll('[data-input]'))b.disabled=own.health===0;}
    $('#powerup-bar').hidden=!medina;$('#challenge-strip').hidden=!medina;$('[data-input="board"]').hidden=!medina;
    if(medina){
      $('#coins-label').textContent='كوينز التدريب';$('#coins').textContent=String(own.tokens);$('#best-label').textContent='النقط';$('#best').textContent=String(simulation.score);
      const close=simulation.guard.enabled&&simulation.elapsed<simulation.guard.closeUntil;
      $('#objective').textContent=close?'البوليسي قريب · تفادى التعثر وخليه يبعد':`جري المدينة · السرعة ×${(simulation.speed/9.5).toFixed(2)} · مسافة مفتوحة`;
      $('#chase-meter').max=MEDINA.guardRecovery;$('#chase-meter').value=close?Math.max(0,simulation.guard.closeUntil-simulation.elapsed):0;
      $('#powerup-bar').innerHTML=Object.keys(activePowers).filter(k=>activePowers[k]).map(k=>`<span class="powerup-chip">${powerIcons[k]}<b>${powerLabels[k]}</b><progress aria-label="${powerLabels[k]}" value="${Math.max(0,own.effects[k]-simulation.elapsed)}" max="${MEDINA[k]||1400}"></progress></span>`).join('');
      const board=$('[data-input="board"]');board.disabled=own.boardCharges<1||own.boardReadyAt>simulation.elapsed||activePowers.board;board.dataset.count=String(own.boardCharges);board.setAttribute('aria-label',`الزربية · ${own.boardCharges} محاولات حماية`);
      $('#challenge-strip').textContent=medinaChallenges(simulation).map(c=>`${c.value>=c.target?'✓ ':''}${c.label}: ${Math.min(c.value,c.target)}/${c.target}`).join(' · ');
      $('#pickup-feedback').hidden=!(Number($('#pickup-feedback').dataset.until)>simulation.elapsed);
    }
    $('[data-input="catch"]').hidden=race||!chasing||own.role!=='police';
    $('[data-input="catch"]').disabled=simulation.elapsed<CHASE.catchAfter||simulation.elapsed-own.lastCatch<1600;
    }
    $('[data-input="slide"]').hidden=['classic','atlas-knight'].includes(own.character);
    if(online&&simulation.startedAt===null){overlay.hidden=false;overlay.querySelector('h1').textContent=hunt?'كنتسناو اللعّابة':'كنتسناو اللاعب الآخر';$('#status').textContent='التحميل والتجهيز';}
    else if(online&&now()<simulation.startedAt){overlay.hidden=false;overlay.querySelector('h1').textContent=race?'سباق النقط':own.role==='runner'?'نتا الهارب':'نتا فارس الليل';$('#status').textContent=String(Math.ceil((simulation.startedAt-now())/1000));}
    else if(chasing&&simulation.phase==='intermission'){overlay.hidden=false;overlay.querySelector('h1').textContent='نبدلو الأدوار';$('#status').textContent=`نقط الجولة الأولى: ${simulation.legResults[0].score} · الجولة الجاية فنفس المسار`;}
    else if(state==='playing')overlay.hidden=true;
    if(online&&performance.now()-receivedAt>2000){overlay.hidden=false;overlay.querySelector('h1').textContent='كنرجعو الاتصال';$('#status').textContent='الجولة ما كتوقفش عند اللاعب الآخر';}
  }
}
function firstRow(distance){return simulation?.rulesVersion>=2?courseIndex(distance):Math.max(0,Math.floor((distance-85)/33));}
function tick(time) {
  frame=0;
  const elapsed=Math.max(0,time-last),dt=Math.min(elapsed/1000,.05);last=time;
  if(document.hidden||!['playing','waiting','ready','result'].includes(state))return;
  if(elapsed>21)slowFrames++;else slowFrames=Math.max(0,slowFrames-2);
  if(state==='playing'&&quality!=='high'&&slowFrames>60){
    if(pixelRatio>(quality==='low'?.75:1)){pixelRatio=Math.max(quality==='low'?.75:1,pixelRatio-.125);resize();}
    else if(renderer.shadowMap.enabled){renderer.shadowMap.enabled=false;scene.traverse(n=>{if(n.isLight)n.castShadow=false;});}
    slowFrames=0;
  }
  if(state==='ready') {
    const preview=actors[training?humanSeat:0];
    preview?.update(dt,{running:false});
    if(preview)preview.root.rotation.y=Math.sin(time*.00025)*.28;
  } else if(state==='result'){actors.forEach(a=>a.update(dt,{running:false}));if(adventure(simulation)&&simulation.guard.enabled&&actors[1]){actors[1].root.visible=true;actors[1].root.position.z=THREE.MathUtils.damp(actors[1].root.position.z,1.15,8,dt);actors[1].root.position.x=THREE.MathUtils.damp(actors[1].root.position.x,actors[0].root.position.x+.4,8,dt);}effects?.update(dt);if(time-finishAt>1200)state='over';}
  else update(dt);
  streetView?.(simulation,actors,state==='playing');
  render();schedule();
}
async function replaceActors(ids) {
  const generation=++actorGeneration;
  // The unused practice rival has no need for a second copy of the sprinter.
  const effectiveIds=ids.map((id,i)=>!online&&i===1&&id==='medina-sprinter'&&!simulation?.robotPractice?'classic':id);
  const loading=await Promise.allSettled(effectiveIds.map(async (id,i)=>{
    if(kasbah&&squad.includes(id)){
      try{return await athlete(id,quality==='low')}catch(e){console.warn('Kasbah model unavailable',e);return createCourier(id)}
    }
    if(dawn&&id===courier.id)return createCourier();
    if(id!=='medina-sprinter'){
      const template=await (roster?roster.request(id):loadRunnerCharacter(id));
      return createRunnerActor(template,{police:online&&simulation?.members[i]?.role==='police'||adventure(simulation)&&i===1});
    }
    const imported=await loadMedinaRunner(AbortSignal.timeout(60000),sprinterSettings,{
      asset:'../moroccan-rail-runner/assets/character/medina-runner.glb.gz',mobile:quality==='low'
    });
    imported.root.scale.setScalar(1.82/10.5);
    let hit=false;
    return {...imported,id,floor:0,ownedMaterials:new Set(),update:(dt,s)=>{
      const active=s.hit>0;
      imported.update(dt,{grounded:!(s.y>.025),roll:s.sliding,flight:s.flying,
        idle:!s.running&&!s.riding&&!s.flying&&!s.sliding&&!(s.y>.025),
        speed:(s.speed||9.5)*110/9.5,stumble:active&&!hit});
      hit=active;
    }};
  }));
  const failed=loading.find(r=>r.status==='rejected');
  if(generation!==actorGeneration||failed){
    for(const result of loading)if(result.status==='fulfilled')result.value.dispose();
    if(failed&&generation===actorGeneration)throw failed.reason;
    return;
  }
  const next=loading.map(({value:actor},i)=>{
    if(race&&i!==seat){
      actor.root.updateMatrixWorld(true);
      actor.root.traverse(n=>{if(!n.isMesh)return;
        n.material=Array.isArray(n.material)?n.material.map(m=>m.clone()):n.material.clone();for(const m of Array.isArray(n.material)?n.material:[n.material]){actor.ownedMaterials.add(m);m.transparent=true;m.opacity=.24;m.depthWrite=false;if(m.emissive){m.emissive.set(0xe51c44);m.emissiveIntensity=.55;}}
        for(const m of Array.isArray(n.material)?n.material:[n.material])if(m.isMeshStandardMaterial){
          // View-space Fresnel rim follows the deformed normals, including hands
          // and cloth. It adds no geometry, render target or second skin draw.
          m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\nfloat rivalRim=pow(1.0-abs(dot(normal,normalize(vViewPosition))),2.6);\ngl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.0,.015,.055),rivalRim);\ngl_FragColor.a=mix(.24,.95,rivalRim);');};m.customProgramCacheKey=()=> 'game11-rival-rim-v1';
        }
      });
    }
    const shadow=new THREE.Mesh(shadowGeometry,new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity:.45,depthWrite:false}));shadow.rotation.x=-Math.PI/2;actor.shadow=shadow;
    if(actors[i]){actor.root.position.copy(actors[i].root.position);actor.root.rotation.copy(actors[i].root.rotation);}
    return actor;
  });
  for(const actor of actors){powerupVisuals?.releaseActor(actor.root);scene.remove(actor.root,actor.shadow);actor.dispose();actor.shadow.material.dispose();}
  actors.splice(0,actors.length,...next);actorSeat=seat;for(const actor of actors)scene.add(actor.root,actor.shadow);
  if(!online)actors.forEach((a,i)=>a.root.visible=a.shadow.visible=i===(training?humanSeat:0));
  if(state==='ready'){actors[0].root.position.set(0,actors[0].floor,0);actors[0].root.rotation.y=0;}
  render();
}
function ensureActors(ids) {
  if(actors.length===ids.length&&actors.every((a,i)=>a.id===(!online&&i===1&&ids[i]==='medina-sprinter'&&!simulation?.robotPractice?'classic':ids[i]))&&(!race||actorSeat===seat))return Promise.resolve();
  const key=ids.join('|')+'|'+seat;if(key===actorLoadingKey&&actorLoadingPromise)return actorLoadingPromise;
  actorLoadingKey=key;actorLoadingPromise=replaceActors(ids).finally(()=>{if(actorLoadingKey===key){actorLoadingKey='';actorLoadingPromise=null;}});
  return actorLoadingPromise;
}
characterSelect.onchange=async()=>{
  const id=characterSelect.value;if(online||!characterChoices.some(c=>c.id===id))return;
  const old=selectedCharacter;characterSelect.disabled=true;start.disabled=true;
  $('#status').textContent='كنحمّلو الشخصية…';
  try {
    await replaceActors([id,id]);selectedCharacter=id;
    try{localStorage.setItem(practiceKey,id);}catch{}
    if(selectableRunnerCharacters.some(c=>c.id===id))tell({type:'game11-runner-character',character:id});$('#status').textContent=characterChoices.find(c=>c.id===id).name;
  } catch(error){characterSelect.value=old;$('#status').textContent='ما قدرناش نحملو الشخصية. جرّب من جديد.';console.error(error);}
  finally{characterSelect.disabled=false;start.disabled=false;}
};
function resize(){if(!renderer)return;const rect=$('#scene').getBoundingClientRect();renderer.setPixelRatio(pixelRatio);renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();render();}
async function init(){
  try {
    pixelRatio=Math.min(devicePixelRatio||1,quality==='low'?1:quality==='high'?2:navigator.hardwareConcurrency<=4?1:1.5);
    renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;$('#scene').append(renderer.domElement);
    scene=new THREE.Scene();scene.background=new THREE.Color(0x16192f);scene.fog=new THREE.Fog(0x171c31,32,113);
    camera=new THREE.PerspectiveCamera(56,1,.1,170);camera.position.set(0,4.2,8.8);camera.lookAt(0,.9,-10);
    scene.add(new THREE.HemisphereLight(0xb4c5e2,0x6d6258,1.65));const sun=new THREE.DirectionalLight(0xc5d6f6,2.6);sun.position.set(-10,20,8);scene.add(sun);
    const frontFill=new THREE.DirectionalLight(0xffe3bb,1.35);frontFill.position.set(2,5,12);frontFill.target.position.set(0,1,-20);scene.add(frontFill,frontFill.target);
    for(const side of [-1,1]){const lamp=new THREE.PointLight(0xffcf93,42,30,2);lamp.position.set(side*3.4,3,-12);scene.add(lamp);}
    if(quality!=='low'){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-9,right:9,top:16,bottom:-10,near:.5,far:60});sun.shadow.bias=-.0003;}
    $('#loading-stage').textContent='كنوجدو زنقة المدينة';$('#load-progress').value=15;
    environment=await (dawn?createDawn(scene,materials,quality,kasbah):createRunnerWorld(scene,materials,{quality}));
    medinaDetails=environment.details??createMedinaDetails(scene,{quality});
    propsFactory=createChaseProps(environment.propsMaterials);effects=new GameEffects(scene,{low:quality==='low'});
    if(!hunt)powerupVisuals=createRunnerPowerupVisuals(scene,{low:quality==='low'});
    coinMesh=await createRunnerCoins(scene);
    const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=64;const ctx=shadeCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,1,32,32,31);gradient.addColorStop(0,'#000');gradient.addColorStop(1,'#0000');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    shadowTexture=new THREE.CanvasTexture(shadeCanvas);shadowGeometry=new THREE.PlaneGeometry(1.4,1.1);
    $('#loading-stage').textContent='كنوجدو الشخصية والحركة';$('#load-progress').value=45;
    // The hunt roster arrives in the first snapshot. Do not build dummy actors
    // or finish the loading screen before all requested characters are ready.
    if(kasbah){
      const activate=kind=>{
        if(state==='playing'&&ability(simulation,kind)){
          audio.tone(kind==='shield'?470:210,.27,'sine',1120);
          effects.emit(simulation.members[seat].x,1,0,'coin',10);
        }
      };
      streetView=kasbahView(scene,activate,humanSeat);
      addEventListener('keydown',e=>{if(!e.repeat&&['q','w'].includes(e.key))activate(e.key==='q'?'shield':'boost')});
    }
    if(hunt)huntVisuals=createHuntVisuals(scene,audio,effects);
    if(!hunt||training){
      await replaceActors(kasbah?squad:training?['classic',courier.id]:[selectedCharacter,selectedCharacter]);
      $('#load-progress').value=100;$('#loading').hidden=true;
    }
    resize();resizeObserver=new ResizeObserver(resize);resizeObserver.observe($('#scene'));state=online?'waiting':'ready';
    start.disabled=false;start.hidden=online;$('#status').textContent=online?'كنتسناو الجولة':'أفضل مسافة: '+best+' متر';
    if(kasbah){overlay.querySelector('h1').textContent=humanSeat?'نهرب':'نطارد';$('#status').textContent='مطاردة القصبة · 1 ضد 3';$('.run-help').textContent=humanSeat?'سحب باش تتحرك · Q درع · W سرعة':'F القبضة · E الشدّة';}
    else if(training)$('#status').textContent='تدريب مجاني ضد الروبو · 90 ثانية';
    characterSelect.disabled=online;
    if(!online){document.body.classList.add('character-preview');camera.position.set(0,1.25,3.5);camera.lookAt(0,.95,0);actors[0].root.rotation.y=0;last=performance.now();schedule();}
    else {last=performance.now();schedule();}
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);state='error';$('#status').textContent='توقفت الرسومات. عاود المحاولة.';overlay.hidden=false;start.hidden=false;glyph(start,RotateCcw,'نعاود المحاولة');tell({type:'game11-arcade-error'});});
    tell({type:'game11-arcade-ready'});
    if(online&&authority)reconcile(authority);
  } catch(error){state='error';$('#loading').hidden=true;$('#status').textContent='ما قدرناش نحملو اللعبة. عاود جرّب.';start.disabled=false;start.hidden=false;console.error(error);tell({type:'game11-arcade-error'});}
}
start.onclick=()=>state==='paused'?setPause():state==='error'?location.reload():reset();pause.onclick=setPause;
for(const button of document.querySelectorAll('[data-input]')){button.onpointerdown=e=>{e.preventDefault();input(button.dataset.input);};button.onclick=e=>{if(e.detail===0)input(button.dataset.input);};}
addEventListener('keydown',e=>{const actions={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'jump',' ':adventure(simulation)?'board':'jump',ArrowDown:'slide',s:'slide',e:'catch',f:hunt?'shoot':null};if(actions[e.key]){e.preventDefault();if(!e.repeat)input(actions[e.key]);}if(!e.repeat&&(e.key==='Escape'||e.key==='p'))setPause();});
let touch,lastTap=0;
const resolveSwipe=e=>{if(!touch||touch.id!==e.pointerId)return false;const x=e.clientX-touch.x,y=e.clientY-touch.y;if(Math.max(Math.abs(x),Math.abs(y))<=24)return false;input(Math.abs(x)>Math.abs(y)?x>0?'right':'left':y<0?'jump':'slide');touch=null;lastTap=0;return true;};
$('#scene').addEventListener('pointerdown',e=>{if(e.isPrimary===false||e.button>0)return;touch={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);});
$('#scene').addEventListener('pointermove',resolveSwipe);
// Some mobile engines coalesce the last move into pointerup. Resolve that
// displacement too, once only, instead of losing a quick swipe.
$('#scene').addEventListener('pointerup',e=>{if(!touch||touch.id!==e.pointerId||resolveSwipe(e))return;const at=performance.now();if(at-lastTap<300){input('board');lastTap=0;}else lastTap=at;touch=null;});
$('#scene').addEventListener('pointercancel',e=>{if(touch?.id===e.pointerId){touch=null;lastTap=0;}});
document.addEventListener('visibilitychange',()=>{audio.setActive(!document.hidden);if(document.hidden){soundtrack.pause();cancelAnimationFrame(frame);frame=0;if(!online&&state==='playing')setPause();}else if(online||state==='ready'){if(musicUnlocked&&audio.enabled)soundtrack.play().catch(()=>{});last=performance.now();schedule();}});
addEventListener('pagehide',()=>{
  roster?.dispose();
  cancelAnimationFrame(frame);soundtrack.pause();soundtrack.removeAttribute('src');soundtrack.load();audio.dispose();powerupVisuals?.dispose();medinaDetails?.dispose();actorGeneration++;resizeObserver?.disconnect();for(const a of actors)a.dispose();disposeRunnerTemplates();const geometries=new Set(),textures=new Set(),ownedMaterials=new Set();
  scene?.traverse(n=>{if(n.geometry)geometries.add(n.geometry);n.dispose?.();for(const m of n.material?Array.isArray(n.material)?n.material:[n.material]:[]){ownedMaterials.add(m);if(m.map)textures.add(m.map);}});
  for(const resource of [...geometries,...textures,...ownedMaterials])resource.dispose();renderer?.dispose();
});
window.game11RunnerState=()=>({state,online,seat,...(kasbah&&simulation?{street:simulation.members.map(p=>[p.gap,p.shield,p.boost]),elapsed:simulation.elapsed}:{}),...(hunt&&simulation?{role:simulation.members[seat].role,hp:simulation.members[seat].hp,alive:huntAlive(simulation),actors:actors.map((a,i)=>({id:a.id,hp:simulation.members[i].hp,visible:a.root.visible,position:a.root.position.toArray()})),hands:simulation.hands.length}:{}),phase:simulation?.phase,leg:simulation?.leg,runner:simulation?.runner,health:simulation?.members[seat].health,speed:simulation?.speed,level:simulation?.level,scores:simulation?.scores,camera:camera?.position.toArray(),character:actors[seat]?.diagnostics(),distance:simulation?.distance||0,coins:simulation?.coins||0,lane:simulation?.members[seat].lane||0,laneSpacing:LANE_SPACING,x:simulation?.members[seat].x||0,y:simulation?.members[seat].y||0,gap:simulation?.gap,screenX:actors[seat]?new THREE.Vector3(actors[seat].root.position.x,actors[seat].root.position.y+.85,0).project(camera).x:0,hips:actors[seat]?.hips?.position.toArray(),drawCalls:renderer?.info.render.calls,geometries:renderer?.info.memory.geometries,textures:renderer?.info.memory.textures,pixelRatio,obstacles:[...obstacles.values()].map(m=>({x:m.position.x,z:m.position.z,kind:m.userData.kind})),pending:pending.length,ack:authority?.game.members[seat].seq,pool:[...pool.values()].reduce((n,p)=>n+p.length,0)});
window.game11RunnerBounds=()=>{const a=actors[seat];a.root.updateMatrixWorld(true);const b=new THREE.Box3();a.root.traverse(n=>{if(!n.isMesh)return;for(let parent=n;parent;parent=parent.parent){if(!parent.visible||parent.name==='runner-powerup-accessories')return;if(parent===a.root)break;}b.union(new THREE.Box3().setFromObject(n,true));});return {top:b.max.y-a.root.position.y,bottom:b.min.y-a.root.position.y,scale:a.root.scale.toArray()};};
window.game11RunnerPixels=()=>{render();const gl=renderer.getContext(),canvas=renderer.domElement,data=new Uint8Array(canvas.width*canvas.height*4),colors=new Set();gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);for(let i=0;i<data.length;i+=160)colors.add(data[i]+','+data[i+1]+','+data[i+2]);return {colors:colors.size,width:canvas.width,height:canvas.height};};
window.game11RunnerTiming=()=>({frame,hidden:document.hidden,local:performance.now(),clock:now(),receivedAt,stale:networkClock.stale(performance.now()),simulation:simulation&&{ticks:simulation.totalTicks,start:simulation.startedAt,phase:simulation.phase,winner:simulation.winner,draw:simulation.draw,version:simulation.rulesVersion,elapsed:simulation.elapsed},audio:audio.diagnostics()});
window.game11RunnerAdventure=()=>adventure(simulation)?{mode:'medina',effects:medinaEffects(simulation.members[0],simulation.elapsed),until:{...simulation.members[0].effects},guard:{...simulation.guard},gap:simulation.gap,actions:{...simulation.actions},boardCharges:simulation.members[0].boardCharges,support:simulation.members[0].support,score:simulation.score,pickups:visibleMedinaPickups(simulation),events:simulation.events.slice(-8),fov:camera.fov}:null;
init();
