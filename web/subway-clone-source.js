import * as THREE from 'three';
import {SubwayAssets,loadSubwayJake} from './subway-clone-assets.js';
import {SubwayWorld} from './subway-clone-world.js';
import {loadSubwayChasers} from './subway-clone-chasers.js';
import {newSubwayRun,subwayInput,stepSubway} from './subway-clone-simulation.js';
import {medinaLayout,medinaLights,medinaEnvironment,SubwayMedinaAssets} from './subway-clone-medina.js';
import {createMedinaHero} from './subway-clone-medina-hero.js';
import {medinaGuard,medinaPowerups,medinaSound} from './subway-clone-medina-effects.js';
import {loadMedinaRunner} from './subway-clone-medina-runner.js';
import {medinaAnimationSlots,medinaAnimations,medinaRunnerClips} from './medina-animation-catalog.js';
import {runnerRadioTracks} from './runner-radio-catalog.js';
import {loadRunnerCharacter,createRunnerActor} from './runner-characters-source.js';
import {DEFAULT_RUNNER,runnerCharacters,selectableRunnerCharacters} from './runner-character-catalog.js';
import {GameAudio} from './game-audio-source.js';
const $=s=>document.querySelector(s),game=$('#game'),canvas=$('#scene'),scene=new THREE.Scene();
const stagedMedina=__MEDINA_PUBLIC__&&typeof __MEDINA_STAGED__!=='undefined'&&__MEDINA_STAGED__;
const medinaAssetBase='assets/imperial-medina';
const cityPicker=$('#city'),selectedCity=()=>__MEDINA_PUBLIC__?'Medina':cityPicker.value;
const bestKey=__MEDINA_PUBLIC__?'game11-moroccan-rail-runner-best':'game11-subway-clone-best';
const qualityParams=new URLSearchParams(location.search);
const mapPicker=__MEDINA_PUBLIC__?$('#medina-map'):null;
const requestedMap=qualityParams.get('map');
const medinaMap=mapPicker&&[...mapPicker.options].some(option=>option.value===requestedMap)?requestedMap:'imperial';
const deviceMemory=Number(navigator.deviceMemory)||0,hardwareConcurrency=Number(navigator.hardwareConcurrency)||0;
const lowPowerMode=qualityParams.get('quality')==='low'||qualityParams.get('quality')!=='high'&&(
  deviceMemory>0&&deviceMemory<=4||hardwareConcurrency>0&&hardwareConcurrency<=4||
  !deviceMemory&&matchMedia('(pointer: coarse)').matches);
const compactCity=__MEDINA_PUBLIC__&&(lowPowerMode||['rabat','agdal','rabat-landmarks'].includes(medinaMap));
let pixelRatioCap=lowPowerMode?1:1.5, slowFrames=0, nextQualityChange=0;
function notifyLauncher(type,reason){
  if(parent!==window)parent.postMessage({type,reason},document.referrer?new URL(document.referrer).origin:'*');
}
let renderer;
try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:!lowPowerMode,alpha:false,powerPreference:'high-performance'});
}catch(error){
  $('#status').textContent='المتصفح ما قدرش يشغّل الرسومات ثلاثية الأبعاد.';
  $('#progress').hidden=true;
  const retry=$('#start');
  retry.textContent='نعاود التحميل';retry.disabled=false;
  retry.addEventListener('click',()=>location.reload(),{once:true});
  notifyLauncher('game11-arcade-error','graphics');
  throw error;
}
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
const camera=new THREE.PerspectiveCamera(68,1,.2,1100),target=new THREE.Vector3();let state=newSubwayRun(),assets,boardAssets,world,jake,guard,loading=false,disposed=false,accumulator=0,previous=performance.now(),frame=0,feedbackUntil=0;
const dayLights=medinaLights(__MEDINA_PUBLIC__,compactCity);
let daylightEnvironment;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
dayLights.visible=false;
scene.add(dayLights);
const medinaSky={sky:{top:[.27,.63,.92],bottom:[.82,.84,.77]}};
const FRAME_SAMPLE_CAPACITY=1200,frameSamples=new Float32Array(FRAME_SAMPLE_CAPACITY),audio=new Map();
let frameSampleCount=0,frameSampleCursor=0,sound=true;
const medinaCamera={height:13.1,depth:-29,aim:8.5,fov:60};
const hud=Object.fromEntries(['score','coins','boards','power','feedback'].map(id=>[id,$('#'+id)]));
const scoreFormat=new Intl.NumberFormat('en');
function hudText(id,value){const text=String(value);if(hud[id].textContent!==text)hud[id].textContent=text;}
let hudScore,hudCoins,hudBoards;
function updateScoreHud(s){
  if(hudScore!==s.score){hudScore=s.score;hudText('score',scoreFormat.format(s.score));}
  if(hudCoins!==s.coins){hudCoins=s.coins;hudText('coins',s.coins);}
  if(hudBoards!==s.boards){hudBoards=s.boards;hudText('boards',s.boards);}
}
let hudGuardSeconds=-1,hudBoardSeconds=-1,hudMagnetSeconds=-1,hudSneakerSeconds=-1,hudJetpackSeconds=-1,hudMultiplierSeconds=-1;
function updatePowerHud(s){
  const guardSeconds=Math.ceil(s.guard),boardSeconds=Math.ceil(s.board),magnetSeconds=Math.ceil(s.magnet);
  const sneakerSeconds=Math.ceil(s.sneakers),jetpackSeconds=Math.ceil(s.jetpack),multiplierSeconds=Math.ceil(s.multiplier);
  if(guardSeconds===hudGuardSeconds&&boardSeconds===hudBoardSeconds&&magnetSeconds===hudMagnetSeconds&&
    sneakerSeconds===hudSneakerSeconds&&jetpackSeconds===hudJetpackSeconds&&multiplierSeconds===hudMultiplierSeconds)return;
  hudGuardSeconds=guardSeconds;hudBoardSeconds=boardSeconds;hudMagnetSeconds=magnetSeconds;
  hudSneakerSeconds=sneakerSeconds;hudJetpackSeconds=jetpackSeconds;hudMultiplierSeconds=multiplierSeconds;
  let text=guardSeconds>0?'الحارس وراك':'';
  if(boardSeconds>0)text+=(text?' · ':'')+'اللوح '+boardSeconds+'s';
  if(magnetSeconds>0)text+=(text?' · ':'')+'المغناطيس '+magnetSeconds+'s';
  if(sneakerSeconds>0)text+=(text?' · ':'')+'صباط القفز '+sneakerSeconds+'s';
  if(jetpackSeconds>0)text+=(text?' · ':'')+'الطيران '+jetpackSeconds+'s';
  if(multiplierSeconds>0)text+=(text?' · ':'')+'×2 '+multiplierSeconds+'s';
  hudText('power',text);
}
const heroFrameState={grounded:true,vy:0,roll:false,board:false,flight:false,speed:110,paused:true,idle:true,stumble:false,lean:0,crashed:false,sneakers:false,gait:undefined};
const sharedActorFrameState={y:0,vy:0,sliding:false,riding:false,flying:false,running:false,speed:110};
let sceneDirty=true,overAnimationUntil=0,renderedFrames=0,cameraFloor=0,cameraAimY=8,preparedPrograms=0,frameCpuMs=0,renderCpuMs=0;
let jakeIsMedina=false;
let courier,sharedRunner,authoredRunner,rabatCourier,runnerDownload,previewScene,previewCamera;
const runnerLibrary=__MEDINA_PUBLIC__?$('#runner-library'):null;
const runnerModel=$('#runner-model'),runnerAnimation=$('#runner-animation'),runnerGait=$('#runner-gait'),runnerPreview=$('#runner-preview');
const requestedRunner=qualityParams.get('character');
const sharedRunnerId=selectableRunnerCharacters.some(character=>character.id===requestedRunner)?requestedRunner:DEFAULT_RUNNER;
const animationSettings=medinaAnimations(Object.fromEntries(medinaAnimationSlots.map(([key])=>[key,qualityParams.get('anim-'+key)])));
const soundtrackChoice=runnerRadioTracks.find(track=>track.id===qualityParams.get('track'))??runnerRadioTracks[0];
if(mapPicker){
  mapPicker.value=medinaMap;
  mapPicker.addEventListener('change',()=>{
    const url=new URL(location.href);
    if(mapPicker.value==='imperial')url.searchParams.delete('map');
    else url.searchParams.set('map',mapPicker.value);
    location.replace(url);
  });
}
const soundtrack=__MEDINA_PUBLIC__?new Audio():null;
if(soundtrack){
  soundtrack.preload='none';
  soundtrack.loop=true;
  soundtrack.volume=.20;
  soundtrack.src='../subway-runner/assets/'+soundtrackChoice.file;
}
let runnerChoice;
if(runnerLibrary){
  try{
    runnerChoice=localStorage.getItem('game11-practice-character')==='medina-sprinter'
      ?'authored':localStorage.getItem('game11-medina-runner-model');
  }catch{}
  runnerModel.options[0].textContent='نفس شخصية مطاردة المدينة · '+runnerCharacters.find(character=>character.id===sharedRunnerId).name;
  for(const [value,label] of medinaRunnerClips)runnerAnimation.add(new Option(label,value));
  for(const value of medinaAnimationSlots[0][2])runnerGait.add(new Option(medinaRunnerClips.find(([name])=>name===value)[1],value));
  runnerAnimation.value=animationSettings.idle;
  runnerGait.value=animationSettings.gait;
}
const effectsAudio=__MEDINA_PUBLIC__?medinaSound():null;
const pickupAudio=__MEDINA_PUBLIC__?new GameAudio():null;
pickupAudio?.loadSample('coin','../subway-runner/assets/coin-pickup.mp3');
const POWER_MESSAGES={Jetpack:'الطيران!',Magnet:'المغناطيس',SuperSneakers:'صباط القفز','2xScore':'نقاط مضاعفة'};
if(!__MEDINA_PUBLIC__)for(const k of ['coin','jump','roll','guard'])audio.set(k,new Audio('assets/audio/'+k+'.ogg'));
function stopSound(){soundtrack?.pause();effectsAudio?.stop();pickupAudio?.stopVoices();for(const a of audio.values()){a.pause();a.currentTime=0;}}
function playSoundtrack(){if(sound&&state.phase==='playing'&&!document.hidden)soundtrack?.play().catch(()=>{});}
function play(k){
  if(!sound||document.hidden)return;
  if(__MEDINA_PUBLIC__){if(k==='coin')pickupAudio.play('coin');else effectsAudio.play(k);return;}
  const a=audio.get(k);if(!a)return;a.currentTime=0;a.volume=k==='coin'?.38:.65;a.play().catch(()=>{});
}
let best=0;try{best=Number(localStorage.getItem(bestKey)??localStorage.getItem('game11-subway-clone-best'))||0;}catch{}
function requestFrame(){if(!disposed&&!frame&&!document.hidden)frame=requestAnimationFrame(animate);}
let stageWidth=0,stageHeight=0;
function resize(){
  const stage=canvas.parentElement;
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  const ratio=Math.min(devicePixelRatio||1,pixelRatioCap);
  if(w===stageWidth&&h===stageHeight&&ratio===renderer.getPixelRatio())return;
  stageWidth=w;stageHeight=h;
  renderer.setDrawingBufferSize(w,h,ratio);
  camera.aspect=w/h;camera.updateProjectionMatrix();sceneDirty=true;requestFrame();
  if(previewCamera){previewCamera.aspect=w/h;previewCamera.updateProjectionMatrix();}
}
resize();addEventListener('resize',resize);
let resolutionQuery;
function watchDisplayDensity(){
  resolutionQuery?.removeEventListener('change',displayDensityChanged);
  resolutionQuery=matchMedia(`(resolution: ${devicePixelRatio||1}dppx)`);
  resolutionQuery.addEventListener('change',displayDensityChanged,{once:true});
}
function displayDensityChanged(){resize();watchDisplayDensity();}
watchDisplayDensity();
// Some WebViews/CDP display changes update DPR without a media-query event.
// A one-hertz guard keeps static/paused canvases sized correctly without RAF.
const displayDensityTimer=setInterval(()=>{
  const ratio=Math.min(devicePixelRatio||1,pixelRatioCap);
  if(!document.hidden&&ratio!==renderer.getPixelRatio()){resize();watchDisplayDensity();}
},1000);
function message(text){$('#feedback').textContent=text;feedbackUntil=state.time+1.3;}
function setSky(cfg){
  const backdrop=document.createElement('canvas'),medina=jakeIsMedina;
  backdrop.width=medina?(compactCity?768:1536):4;backdrop.height=medina?(compactCity?384:768):256;
  const ctx=backdrop.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,backdrop.height);
  const color=v=>new THREE.Color().setRGB(...v.slice(0,3),THREE.SRGBColorSpace).getStyle();
  gradient.addColorStop(0,medina?'#1d64a7':color(cfg.sky.top));
  if(medina)gradient.addColorStop(.32,'#3f9ed4');
  gradient.addColorStop(medina?.56:.65,medina?'#c6e4ec':color(cfg.sky.bottom));
  gradient.addColorStop(1,medina?'#dab698':color(cfg.sky.bottom));
  ctx.fillStyle=gradient;ctx.fillRect(0,0,backdrop.width,backdrop.height);
  if(medina){
    // Painted atmospheric clouds on a panorama; architecture remains real 3D.
    let seed=412;
    const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    const scale=backdrop.width/2048;
    for(let cloud=0;cloud<16;cloud++){
      const x=(cloud*137+random()*65)*scale,y=(265+random()*105)*scale,spread=(45+random()*80)*scale;
      for(let puff=0;puff<12;puff++){
        const px=x+(random()-.5)*spread*2,py=y+(random()-.5)*22*scale,r=(8+random()*16)*scale;
        const shade=ctx.createRadialGradient(px-r*.15,py-r*.25,0,px,py,r);
        shade.addColorStop(0,'rgba(250,250,246,.85)');
        shade.addColorStop(.6,'rgba(234,241,245,.65)');
        shade.addColorStop(1,'rgba(207,226,244,0)');
        ctx.fillStyle=shade;ctx.fillRect(px-r,py-r,r*2,r*2);
      }
    }
  }
  if(scene.background?.isTexture)scene.background.dispose();
  scene.background=new THREE.CanvasTexture(backdrop);
  scene.background.colorSpace=THREE.SRGBColorSpace;
  if(medina)scene.background.mapping=THREE.EquirectangularReflectionMapping;
  sceneDirty=true;
}
const menuCopy = {
  loading: ['وجد راسك للجري', 'كنحمّلو المدينة، الخامات والحركات…', 'كنوجدو اللعبة…'],
  ready: ['وجد راسك للجري', 'تفادى القطارات، جمع القطع وجرّب تحطم الرقم ديالك.', 'يلا نجريو'],
  paused: ['الجولة موقوفة', __MEDINA_PUBLIC__?'كمّل منين وقفتي.':'كمّل منين وقفتي. تبديل المدينة كيبدا جولة جديدة.', 'نكملو الجولة'],
  over: ['الجولة سالات', '', 'نعاودو الجولة'],
};
function showMenu(phase) {
  state.phase=phase;
  document.body.dataset.state=phase;
  sceneDirty=true;
  requestFrame();
  const [title, status, action]=menuCopy[phase];
  const finished=phase==='over';
  if(finished) {
    overAnimationUntil=performance.now()+1100;
    $('#result-score').textContent=state.score.toLocaleString('en');
    $('#result-coins').textContent=state.coins;
  }
  $('#menu').hidden=false;
  if(runnerLibrary)runnerLibrary.hidden=phase!=='ready'&&phase!=='over';
  if(mapPicker)mapPicker.disabled=phase!=='ready'&&phase!=='over';
  $('#menu').scrollTop=0;
  $('#progress').hidden=phase!=='loading';
  $('#results').hidden=!finished;
  $('#menu-title').textContent=title;
  $('#status').textContent=finished?state.reason:status;
  if(stagedMedina&&(phase==='paused'||finished))applyStagedScenery();
  $('#start').textContent=action;
  $('#best').textContent='أحسن نتيجة: '+best.toLocaleString('en');
  stopSound();
  if(finished||phase==='paused')$('#start').focus({preventScroll:true});
}
function syncRunnerPreview(){
  if(!runnerLibrary)return;
  const active=authoredRunner&&runnerLibrary.open&&!runnerLibrary.hidden&&!$('#menu').hidden;
  if(active){
    if(!previewScene){
      previewScene=new THREE.Scene();
      previewScene.background=new THREE.Color(0x12352f);
      previewScene.environment=scene.environment;
      previewScene.environmentIntensity=.4;
      previewScene.add(new THREE.HemisphereLight(0xfff0da,0x617f84,1.05));
      const key=new THREE.DirectionalLight(0xffe1ad,1.65);
      key.position.set(4,9,10);previewScene.add(key);
      const rim=new THREE.DirectionalLight(0xadceff,.75);
      rim.position.set(-5,4,-7);previewScene.add(rim);
      previewCamera=new THREE.PerspectiveCamera(36,1,.5,150);
      previewCamera.position.set(11,8,23);previewCamera.lookAt(0,5.4,0);
    }
    if(canvas.parentElement!==runnerPreview){
      runnerPreview.hidden=false;
      runnerPreview.append(canvas);
      authoredRunner.root.position.set(0,0,0);
      authoredRunner.reset();
      previewScene.add(authoredRunner.root);
      resize();
    }
  }else if(canvas.parentElement===runnerPreview){
    game.prepend(canvas);
    runnerPreview.hidden=true;
    authoredRunner.root.removeFromParent();
    authoredRunner.reset();
    if(jake===authoredRunner)scene.add(jake.root);
    resize();
  }
  requestFrame();
}
async function downloadRunner(){
  if(!runnerLibrary||runnerDownload||authoredRunner)return;
  const controller=new AbortController();
  runnerDownload=controller;
  const timer=setTimeout(()=>controller.abort(),120000);
  const status=$('#runner-status'),retry=$('#runner-retry');
  let runner;
  status.textContent='كنحمّلو الشخصية الجديدة. تقدر تبدا الجولة بالعدّاءة الأصلية.';
  retry.hidden=true;
  try{
    runner=await loadMedinaRunner(controller.signal,animationSettings,{mobile:lowPowerMode});
    if(disposed){runner.dispose();return;}
    await prepareRunnerPrograms(runner);
    if(disposed){runner.dispose();return;}
    authoredRunner=runner;
    runner=null;
    runnerModel.options[1].disabled=false;
    runnerModel.value=runnerChoice==='rabat-courier'&&rabatCourier?'rabat-courier':runnerChoice==='courier'?'courier':'authored';
    runnerGait.disabled=runnerModel.value!=='authored';
    runnerAnimation.disabled=false;
    status.textContent='اختار العدّاءة للجولة أو عاين وحدة من الحركات.';
    syncRunnerPreview();
  }catch(error){
    runner?.dispose();
    if(disposed)return;
    status.textContent='الشخصية الجديدة ما تحمّلاتش. العدّاءة الأصلية واجدة.';
    retry.hidden=false;
    console.warn('Medina runner asset unavailable',error);
  }finally{
    clearTimeout(timer);
    runnerDownload=null;
  }
}
runnerLibrary?.addEventListener('toggle',syncRunnerPreview);
runnerModel?.addEventListener('change',()=>{
  runnerChoice=runnerModel.value;
  runnerGait.disabled=runnerChoice!=='authored';
  try{
    localStorage.setItem('game11-medina-runner-model',runnerChoice);
    localStorage.setItem('game11-practice-character',runnerChoice==='authored'?'medina-sprinter':sharedRunnerId);
  }catch{}
});
$('#runner-retry')?.addEventListener('click',downloadRunner);
function applyStagedScenery(){
  if(document.body.dataset.scenery!=='cached')return;
  try{
    assets.applyDeferred(world);
    document.body.dataset.scenery=assets.missing.length?'partial':'full';
    if(state.phase==='paused')$('#status').textContent=assets.missing.length
      ?'كمّل الجولة. بعض التفاصيل بقات خفيفة.'
      :'تفاصيل المدينة واجدة. كمّل منين وقفتي.';
    sceneDirty=true;
    requestFrame();
  }catch(error){
    document.body.dataset.scenery='partial';
    console.warn('Medina detail swap failed',error);
  }
}
async function stageScenery(){
  const current=assets;
  document.body.dataset.scenery='downloading';
  try{
    await current.loadDeferred(medinaAssetBase);
    if(disposed||current!==assets)return;
    document.body.dataset.scenery='cached';
    if(state.phase==='paused'||state.phase==='over')applyStagedScenery();
  }catch(error){
    if(disposed||current!==assets)return;
    document.body.dataset.scenery='partial';
    console.warn('Medina detail download failed',error);
  }
}
async function prepareRenderPrograms(){
  await renderer.compileAsync(scene,camera);
  if(!jakeIsMedina)return;
  const saved=[];
  $('#progress').value=92;
  await new Promise(resolve=>setTimeout(resolve,0));
  const viewport=renderer.getViewport(new THREE.Vector4());
  // compileAsync does not upload unseen buffers or initialize every depth
  // program. Force the actual canvas shader variants once under the loading
  // screen, including the distant LODs and pickup types, before accepting input.
  scene.traverse(node=>{
    if(!node.isMesh)return;
    saved.push([node,node.visible,node.frustumCulled,node.count]);
    node.visible=true;node.frustumCulled=false;
    if(node.isInstancedMesh&&node.count===0)node.count=1;
  });
  try{
    renderer.setViewport(0,0,32,32);
    renderer.render(scene,camera);
    // Three r180 compiles multiple object variants for shared materials but
    // compileAsync awaits only their current variant. Initialize every prepared
    // program's lazy uniform/attribute table here, while controls are disabled.
    for(const program of renderer.info.programs){program.getUniforms();program.getAttributes();}
    preparedPrograms=renderer.info.programs.length;
  }finally{
    renderer.setViewport(viewport);
    for(const [node,visible,frustumCulled,count] of saved){
      node.visible=visible;node.frustumCulled=frustumCulled;
      if(node.isInstancedMesh)node.count=count;
    }
  }
}
async function prepareRunnerPrograms(runner){
  const warmupScene=new THREE.Scene();
  warmupScene.background=scene.background;
  warmupScene.environment=scene.environment;
  warmupScene.environmentIntensity=scene.environmentIntensity;
  warmupScene.fog=scene.fog;
  warmupScene.add(dayLights.clone(true),runner.root);
  const renderTarget=new THREE.WebGLRenderTarget(32,32);
  const previousTarget=renderer.getRenderTarget();
  const previousViewport=renderer.getViewport(new THREE.Vector4());
  try{
    await renderer.compileAsync(warmupScene,camera);
    renderer.setRenderTarget(renderTarget);
    renderer.setViewport(0,0,32,32);
    renderer.render(warmupScene,camera);
    for(const program of renderer.info.programs){program.getUniforms();program.getAttributes();}
    preparedPrograms=renderer.info.programs.length;
  }finally{
    renderer.setRenderTarget(previousTarget);
    renderer.setViewport(previousViewport);
    runner.root.removeFromParent();
    warmupScene.clear();
    renderTarget.dispose();
  }
}
async function loadCity(city){
  if(loading)return;
  loading=true;let candidate;
  const isMedina=__MEDINA_PUBLIC__||city==='Medina';
  document.body.dataset.city=city;
  if(!__MEDINA_PUBLIC__)$('#city-art').src=isMedina?'medina-menu.webp':'cover-v1.webp';
  $('#start').disabled=true;if(cityPicker)cityPicker.disabled=true;$('#pause').disabled=true;$('#progress').value=1;
  showMenu('loading');
  try{
    const oldWorld=world;world=null;oldWorld?.dispose();
    if(rabatCourier){
      if(jake===rabatCourier)jake=courier;
      rabatCourier.root.removeFromParent();
      rabatCourier.dispose();
      rabatCourier=null;
      runnerModel.querySelector('option[value="rabat-courier"]')?.remove();
    }
    await assets?.dispose();
    if(guard){scene.remove(guard.root);guard.dispose();guard=null;}
    let layout,cfg;
    const progress=(n,total)=>$('#progress').value=5+75*n/total;
    if(__MEDINA_PUBLIC__){
      if(!boardAssets){
        boardAssets=medinaPowerups(lowPowerMode);
        board.add(boardAssets.prefab('board').root);
      }
      layout=medinaLayout({shadows:!lowPowerMode,lowPower:lowPowerMode});
      if(compactCity)layout.visualAhead=480;
      if(lowPowerMode)layout.coinVisualAhead=360;
      assets=new SubwayMedinaAssets({prefab:boardAssets.prefab,dispose(){}},undefined,{lowPower:lowPowerMode,compact:compactCity,map:medinaMap});
      await assets.preload(layout.items,{base:medinaAssetBase,fallback:true,progress,staged:stagedMedina});
      guard=medinaGuard();
    }else{
      if(!board.children.length)await loadBoard();
      const assetCity=isMedina?'Sydney':city,base='assets/maps/'+assetCity;
      const getMap=async name=>{
        const response=await fetch(base+'/'+name);
        if(!response.ok)throw Error(name+' '+response.status);
        return response.json();
      };
      const manifest=await getMap('manifest.json');
      layout=isMedina?medinaLayout({shadows:!lowPowerMode,lowPower:lowPowerMode}):await getMap('layout.json');
      const shared=new SubwayAssets(base,manifest,progress);
      assets=isMedina?new SubwayMedinaAssets(shared,undefined,{lowPower:lowPowerMode}):shared;
      await assets.preload(layout.items);
      guard=await loadSubwayChasers('assets/chasers/'+assetCity);
      cfg=manifest.themeConfigs[assetCity];
    }
    candidate=new SubwayWorld(scene,assets,layout,{useBatchedMesh:renderer.extensions.has('WEBGL_multi_draw')});await candidate.prepare();
    if(jake&&jakeIsMedina!==isMedina){scene.remove(jake.root);jake.dispose();jake=null;}
    if(!jake){
      if(__MEDINA_PUBLIC__){
        const template=await loadRunnerCharacter(sharedRunnerId,'../subway-runner/assets');
        jake=createRunnerActor(template);jake.root.scale.multiplyScalar(5.5);sharedRunner=jake;
      }else jake=isMedina?createMedinaHero():await loadSubwayJake('assets/character');
      jakeIsMedina=isMedina;
      scene.add(jake.root);
      if(__MEDINA_PUBLIC__)courier=sharedRunner;
    }
    if(isMedina)jake.setFabricMaps?.(assets.fabricMaps);
    const backpack=medinaMap==='rabat-landmarks'?assets.kit.get('courier-backpack-clean')?.getObjectByName('Near'):null;
    if(backpack&&!rabatCourier){
      rabatCourier=createMedinaHero({backpack});
      runnerModel.add(new Option('ساعي البريد · حقيبة الرباط','rabat-courier'));
    }
    scene.add(guard.root);
    jetpack.clear();const nativeJetpack=await assets.prefab('Jetpack');nativeJetpack.root.updateMatrixWorld(true);
    nativeJetpack.root.traverse(n=>{if(!n.isMesh)return;if(!__MEDINA_PUBLIC__){const mats=Array.isArray(n.material)?n.material:[n.material];if(!mats.some(m=>m.name==='common_Pickups_mat'))return;}const mesh=new THREE.Mesh(n.geometry,n.material);mesh.applyMatrix4(n.matrixWorld);jetpack.add(mesh);});
    const jb=new THREE.Box3().setFromObject(jetpack),center=jb.getCenter(new THREE.Vector3()),scale=5/Math.max(1,jb.max.y-jb.min.y);
    for(const n of jetpack.children){n.position.sub(center);n.scale.multiplyScalar(scale);n.position.multiplyScalar(scale);}
    world=candidate;candidate=null;
    setSky(isMedina?medinaSky:cfg);
    dayLights.visible=isMedina;
    renderer.toneMapping=__MEDINA_PUBLIC__?THREE.AgXToneMapping:isMedina?THREE.ACESFilmicToneMapping:THREE.NoToneMapping;
    renderer.toneMappingExposure=__MEDINA_PUBLIC__?1:isMedina?.92:1;
    renderer.shadowMap.enabled=isMedina&&!lowPowerMode;
    if(isMedina&&!compactCity&&!daylightEnvironment)daylightEnvironment=medinaEnvironment(renderer);
    scene.environment=isMedina&&!compactCity?daylightEnvironment.texture:null;
    scene.environmentIntensity=medinaMap==='sale-tram'?.32:.52;
    scene.fog=isMedina?new THREE.FogExp2(0xa8c8da,compactCity?.00135:.00077):
      new THREE.Fog(new THREE.Color().setRGB(...cfg.fog.color.slice(0,3),THREE.SRGBColorSpace),cfg.fog.start,cfg.fog.end);
    state={...newSubwayRun(),phase:'loading'};camera.far=isMedina?850:1100;resetCamera();world.update(state,0);
    await prepareRenderPrograms();
    renderer.render(scene,camera);
    preparedPrograms=renderer.info.programs.length;
    $('#progress').value=100;$('#pause').disabled=false;$('#start').disabled=false;if(cityPicker)cityPicker.disabled=false;
    showMenu('ready');
    if(__MEDINA_PUBLIC__&&assets.missing.length)$('#status').textContent='اللعبة واجدة برسومات خفيفة لبعض التفاصيل.';
    if(assets.staged){
      document.body.dataset.scenery='opening';
      $('#status').textContent=assets.missing.length
        ?'تقدر تبدا. بعض تفاصيل البداية تحمّلو برسومات خفيفة.'
        :'تقدر تبدا. تفاصيل أخرى كتحمّل من بعد ما تبدا الجولة.';
    }
    notifyLauncher('game11-arcade-ready');
    if(__MEDINA_PUBLIC__)downloadRunner();
  }catch(error){
    candidate?.dispose();console.error(error);$('#status').textContent='وقع مشكل فالتحميل: '+error.message;
    $('#progress').hidden=true;
    $('#start').textContent='نعاود التحميل';$('#start').disabled=false;if(cityPicker)cityPicker.disabled=false;
    notifyLauncher('game11-arcade-error','assets');
  }finally{loading=false;}
}
function resetCamera(){
  const framing=medinaCamera;
  cameraFloor=0;cameraAimY=jakeIsMedina?framing.aim:8;
  camera.fov=jakeIsMedina?framing.fov:68;camera.updateProjectionMatrix();
  camera.position.set(0,jakeIsMedina?framing.height:33,jakeIsMedina?framing.depth:-33);
  camera.lookAt(0,cameraAimY,jakeIsMedina?42:40);
}
function start(){
  if(!world||state.phase==='loading'){loadCity(selectedCity());return;}
  if(sound){effectsAudio?.unlock();pickupAudio?.unlock().catch(()=>{});}
  const resuming=state.phase==='paused';
  if(runnerLibrary&&!resuming){
    runnerLibrary.open=false;
    syncRunnerPreview();
    const selected=runnerModel.value==='rabat-courier'&&rabatCourier?rabatCourier:
      runnerModel.value==='authored'&&authoredRunner?authoredRunner:courier;
    if(selected!==jake){
      jake.root.removeFromParent();
      jake=selected;
      scene.add(jake.root);
    }
  }
  if(!resuming){frameSampleCount=frameSampleCursor=0;state=newSubwayRun();jake.reset();resetCamera();}
  state.phase='playing';document.body.dataset.state='playing';$('#menu').hidden=true;
  if(soundtrack&&!resuming)soundtrack.currentTime=0;
  playSoundtrack();
  canvas.focus({preventScroll:true});
  accumulator=0;previous=performance.now();
  requestFrame();
  if(stagedMedina&&document.body.dataset.scenery==='opening')stageScenery();
  if(!resuming){
    play('guard');
    if(jakeIsMedina)$('#feedback').textContent='';
    else message('سحب يمين ويسار باش تفادى القطار');
  }
}
$('#start').addEventListener('click',start);cityPicker?.addEventListener('change',()=>loadCity(selectedCity()));
function pause(){if(state.phase==='playing')showMenu('paused');else if(state.phase==='paused')start();}$('#pause').addEventListener('click',pause);
const soundButtons=document.querySelectorAll('.sound-toggle');
for(const button of soundButtons)button.addEventListener('click',()=>{
  sound=!sound;
  if(pickupAudio)pickupAudio.enabled=sound;
  for(const toggle of soundButtons)toggle.setAttribute('aria-pressed',String(sound));
  if(!sound)stopSound();else {effectsAudio?.unlock();playSoundtrack();}
});
const commands={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'jump',w:'jump',ArrowDown:'roll',s:'roll',' ':'board'};
addEventListener('keydown',e=>{
  if(e.target instanceof HTMLElement&&e.target.matches('select'))return;
  if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause();return;}
  if(state.phase!=='playing'||!Object.hasOwn(commands,e.key))return;
  if(e.key===' '&&e.target instanceof HTMLButtonElement)return;
  e.preventDefault();
  if(!e.repeat)subwayInput(state,commands[e.key]);
});
for(const button of document.querySelectorAll('#controls button')){
  const action=button.dataset.action||'board';
  button.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();subwayInput(state,action);});
  button.addEventListener('click',e=>{if(e.detail===0)subwayInput(state,action);});
}
let gesture=null,lastTap=0;canvas.addEventListener('pointerdown',e=>{if(state.phase!=='playing')return;canvas.setPointerCapture(e.pointerId);gesture={id:e.pointerId,x:e.clientX,y:e.clientY,handled:false};});
function swipe(dx,dy){subwayInput(state,Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'jump':'roll'));lastTap=0;}
canvas.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId||gesture.handled)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.max(Math.abs(dx),Math.abs(dy))>26){swipe(dx,dy);gesture.handled=true;}});
canvas.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y,now=performance.now();if(!gesture.handled){if(Math.max(Math.abs(dx),Math.abs(dy))>26)swipe(dx,dy);else if(now-lastTap<320){subwayInput(state,'board');lastTap=0;}else lastTap=now;}gesture=null;});canvas.addEventListener('pointercancel',()=>gesture=null);
addEventListener('blur',()=>{gesture=null;if(state.phase==='playing')showMenu('paused');});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(state.phase==='playing')showMenu('paused');
    cancelAnimationFrame(frame);frame=0;
  }else if(sceneDirty||canvas.parentElement===runnerPreview){
    previous=performance.now();
    requestFrame();
  }
});
const contactShade=document.createElement('canvas');contactShade.width=contactShade.height=32;
const shadeContext=contactShade.getContext('2d'),falloff=shadeContext.createRadialGradient(16,16,3,16,16,16);
falloff.addColorStop(0,'rgba(20,26,34,.66)');falloff.addColorStop(1,'rgba(20,26,34,0)');
shadeContext.fillStyle=falloff;shadeContext.fillRect(0,0,32,32);
const shadow=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(contactShade),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.15;scene.add(shadow);
const board=new THREE.Group(),jetpack=new THREE.Group();scene.add(board,jetpack);
async function loadBoard(){const manifest=await(await fetch('assets/board/manifest.json')).json();boardAssets=new SubwayAssets('assets/board',manifest);board.add((await boardAssets.prefab('board')).root.clone(true));}
function animate(now){const began=performance.now();frame=0;if(disposed)return;const frameInterval=Math.max(0,now-previous),dt=Math.min(.1,frameInterval/1000);previous=now;
  if(lowPowerMode&&state.phase==='playing'&&now>nextQualityChange){
    slowFrames=frameInterval>35?slowFrames+1:Math.max(0,slowFrames-2);
    if(slowFrames>=45&&pixelRatioCap>.75){
      pixelRatioCap=Math.max(.75,pixelRatioCap-.125);slowFrames=0;
      nextQualityChange=now+3500;resize();
    }
  }
  if(runnerPreview&&canvas.parentElement===runnerPreview){
    authoredRunner.preview(runnerAnimation.value,dt);
    renderer.render(previewScene,previewCamera);
    requestFrame();
    return;
  }
  if(state.phase!=='playing'&&!(state.phase==='over'&&now<overAnimationUntil)&&!sceneDirty)return;sceneDirty=false;
  if(world&&jake){
    let stumbled=false;
    if(state.phase==='playing'){
      accumulator+=dt;
      while(accumulator>=1/60){stepSubway(state,1/60,world.contacts(state,state.speed/60),world.nearbyPickups(state));accumulator-=1/60;}
      const events=state.events;
      for(let i=0;i<events.length;i++){
        const event=events[i];play(event);
        if(event==='stumble'){stumbled=true;message('ردّ البال! الحارس قرب');}
        if(event==='shield')message('اللوح حماك');
        if(Object.hasOwn(POWER_MESSAGES,event))message(POWER_MESSAGES[event]);
      }
      events.length=0;
      if(state.phase==='over'){best=Math.max(best,state.score);try{localStorage.setItem(bestKey,best);}catch{}showMenu('over');}
    }
    guard?.update(state.phase==='playing'||state.phase==='over'?dt:0,state);
    if(jakeIsMedina&&guard&&state.phase!=='over'&&!state.guard)guard.root.visible=false;
    jake.root.position.set(state.x,state.y,0);
    const lean=(state.lane*20-state.x)*.009;
    jake.root.rotation.z=THREE.MathUtils.damp(jake.root.rotation.z,lean,15,dt);
    const crashed=jakeIsMedina&&state.phase==='over';
    heroFrameState.grounded=state.grounded;heroFrameState.vy=state.vy;heroFrameState.roll=state.roll>0;
    heroFrameState.board=state.board>0;heroFrameState.flight=state.jetpack>0;heroFrameState.speed=state.speed;
    heroFrameState.paused=state.phase!=='playing';heroFrameState.idle=state.phase==='ready';
    heroFrameState.stumble=stumbled;heroFrameState.lean=lean;heroFrameState.crashed=crashed;
    heroFrameState.sneakers=state.sneakers>0;heroFrameState.gait=runnerGait?.value;
    if(jake===sharedRunner){
      sharedActorFrameState.y=state.y;sharedActorFrameState.vy=state.vy;
      sharedActorFrameState.sliding=state.roll>0;sharedActorFrameState.riding=state.board>0;
      sharedActorFrameState.flying=state.jetpack>0;sharedActorFrameState.running=state.phase==='playing';
      sharedActorFrameState.speed=state.speed;
      jake.update(state.phase==='playing'?dt:0,sharedActorFrameState);
    }else jake.update(state.phase==='playing'||crashed?dt:0,heroFrameState);
    jetpack.visible=state.jetpack>0;jetpack.position.set(state.x,state.y+6,-2);
    // Follow the supporting deck, with bounded jump lift. Following the full
    // airborne height sent the camera through tunnel ceilings on rooftop jumps.
    if(state.grounded||state.jetpack>0)cameraFloor=state.jetpack>0?state.y:state.ground;else cameraFloor=Math.min(cameraFloor,state.y);
    const lift=Math.max(0,state.y-cameraFloor);
    // Preserve authored character scale; composition belongs to the camera.
    camera.position.x=jakeIsMedina?state.x*.99-.32:THREE.MathUtils.damp(camera.position.x,state.x*.75,9,dt);
    const framing=medinaCamera;
    camera.position.z=jakeIsMedina?framing.depth:-33;
    const cameraBase=(jakeIsMedina?framing.height:33)+cameraFloor+Math.min(5,lift);
    // The player can clear a train before the camera, which trails 26 units,
    // reaches its rear. Keep the view above that roof during the lane change.
    const clearance=jakeIsMedina?world.cameraClearance(state,camera.position.x,camera.position.z):0;
    camera.position.y=Math.max(clearance,THREE.MathUtils.damp(camera.position.y,cameraBase,5,dt));
    cameraAimY=THREE.MathUtils.damp(cameraAimY,(jakeIsMedina?framing.aim:8)+cameraFloor+Math.min(12,lift),10,dt);
    target.set(camera.position.x,cameraAimY,jakeIsMedina?42:40);
    camera.lookAt(target);world.update(state,state.time,jakeIsMedina?camera:undefined);shadow.position.x=state.x;shadow.position.y=state.ground+.15;
    const shadowScale=Math.max(.4,1-(state.y-state.ground)*.02);
    shadow.scale.set(shadowScale*(jakeIsMedina?.64:1),shadowScale,shadowScale);
    board.visible=state.board>0;board.position.set(state.x,state.y+.1,0);
    updateScoreHud(state);updatePowerHud(state);if(state.time>feedbackUntil)hudText('feedback','');}
  const renderBegan=performance.now();renderer.render(scene,camera);renderCpuMs=performance.now()-renderBegan;frameCpuMs=performance.now()-began;renderedFrames++;
  if(state.phase==='playing'){
    frameSamples[frameSampleCursor]=frameInterval;
    frameSampleCursor=(frameSampleCursor+1)%FRAME_SAMPLE_CAPACITY;
    frameSampleCount=Math.min(frameSampleCount+1,FRAME_SAMPLE_CAPACITY);
  }
  if(state.phase==='playing'||state.phase==='over'&&now<overAnimationUntil)requestFrame();}
requestFrame();
// Read-only diagnostics for gameplay evidence; no simulation mutation/test commands.
window.subwayCloneDiagnostics= (detail=true)=>{
  const basic={phase:state.phase,distance:state.distance,x:state.x,lane:state.lane,y:state.y,ground:state.ground,grounded:state.grounded,supportId:state.supportId,vy:state.vy,roll:state.roll,coins:state.coins,score:state.score,board:state.board,guard:state.guard,powers:{magnet:state.magnet,sneakers:state.sneakers,jetpack:state.jetpack,multiplier:state.multiplier},audio:{enabled:sound,playing:effectsAudio?.playing()??[...audio.values()].filter(a=>!a.paused).length,coin:pickupAudio?.diagnostics()},reason:state.reason,city:selectedCity(),frameCpuMs,renderCpuMs};
  if(!detail)return basic;
  let sampleTotal=0;const sortedSamples=[];
  for(let i=0;i<frameSampleCount;i++){const value=frameSamples[i];sampleTotal+=value;sortedSamples.push(value);}
  sortedSamples.sort((a,b)=>a-b);
  const percentile=q=>sortedSamples[Math.ceil(frameSampleCount*q)-1]??0;
  return {...basic,map:medinaMap,quality:{tier:lowPowerMode?'low-power':'standard',pixelRatio:renderer.getPixelRatio(),pixelRatioCap,antialias:renderer.getContext().getContextAttributes()?.antialias??false,shadows:renderer.shadowMap.enabled,deviceMemory:deviceMemory||null,hardwareConcurrency:hardwareConcurrency||null},character:jake?.diagnostics(),chasers:guard?.diagnostics(),medinaAssets:assets?.diagnostics?.(),
    soundtrack:soundtrack&&{track:soundtrackChoice.id,playing:!soundtrack.paused,time:soundtrack.currentTime,error:soundtrack.error?.code??null},
    lighting:{toneMapping:renderer.toneMapping,exposure:renderer.toneMappingExposure,environmentType:scene.environment?.type??null},
    renderedFrames,programs:{prepared:preparedPrograms,current:renderer.info.programs.length},loopActive:!!frame,camera:{height:camera.position.y,depth:camera.position.z,far:camera.far,fov:camera.fov,verticalCoverage:Math.abs(new THREE.Vector3(state.x,state.y,0).project(camera).y-new THREE.Vector3(state.x,state.y+10.5,0).project(camera).y)/2},world:world?.diagnostics(),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,memory:{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures},visible:world?.visible,courseRejected:world?.rejected,nextHazards:world?.contacts({...state,distance:state.distance+150}).map(c=>({kind:c.kind,x:c.x,z:c.z+c.minZ,top:c.maxY})),frames:frameSampleCount,meanMs:sampleTotal/(frameSampleCount||1),p50Ms:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99)};
};
if(runnerLibrary)window.medinaRunnerPreviewDiagnostics=()=>canvas.parentElement===runnerPreview
  ?authoredRunner.diagnostics():null;
addEventListener('pagehide',()=>{disposed=true;clearInterval(displayDensityTimer);cancelAnimationFrame(frame);removeEventListener('resize',resize);resolutionQuery?.removeEventListener('change',displayDensityChanged);runnerDownload?.abort();stopSound();for(const a of [soundtrack,...audio.values()]){a?.removeAttribute('src');a?.load();}effectsAudio?.dispose();pickupAudio?.dispose();world?.dispose();assets?.dispose();boardAssets?.dispose();for(const hero of new Set([jake,courier,sharedRunner,authoredRunner,rabatCourier]))hero?.dispose();guard?.dispose();shadow.geometry.dispose();shadow.material.map.dispose();shadow.material.dispose();daylightEnvironment?.dispose();dayLights.traverse(light=>light.shadow?.dispose());if(scene.background?.isTexture)scene.background.dispose();renderer.dispose();},{once:true});
camera.position.set(0,33,-33);
if(!__MEDINA_PUBLIC__){
  const requestedCity=qualityParams.get('city');
  if([...cityPicker.options].some(option=>option.value===requestedCity))cityPicker.value=requestedCity;
}
loadCity(selectedCity());
