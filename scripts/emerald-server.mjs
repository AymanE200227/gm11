import {specialize,presentation,streetHud,streetLoop} from './catch-adapter.mjs';
import {build} from 'esbuild';
import {pack,target} from './catch-pack.mjs';
import {existsSync,mkdirSync} from 'node:fs';
function tuneActionPresentation(source){
 return source.replace('duration:90000','duration:75000').replace('grabCooldown:1600','grabCooldown:1800')
  .replace('shootCooldown:2200','shootCooldown:3000').replace('handWindup:180','handWindup:400')
  .replace('catchAfter:2000','catchAfter:1000').replace('shootAfter:2500','shootAfter:1000');
}
const packaging=process.argv.includes('--pack');
if(packaging)mkdirSync('output/catch',{recursive:true});
import {createServer} from 'node:http';
import {readFileSync,createReadStream} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const hash=b=>createHash('sha256').update(b).digest('hex');
const packed=packaging&&!existsSync('output/riad/manifest.json');
const layout=JSON.parse(readFileSync(packed?target+'/daylight.json':'output/street/modules/layout.json'));
layout.commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(!packed)layout.emerald=hash(readFileSync('output/blend-fix/emerald.glb'));
if(!packed)layout.assets=JSON.parse(readFileSync('output/riad/manifest.json'));
const people={emerald:'output/blend-fix/emerald.glb',guard:'output/riad/guard-runtime.glb',blue:'output/riad/blue-runtime.glb',yellow:'output/riad/yellow-runtime.glb'};
if(packed)for(const k of Object.keys(people))people[k]=target+'/'+layout.paths[k];
layout.people=Object.fromEntries(Object.entries(people).map(([k,p])=>[k,hash(readFileSync(p))]));
const dir='/games/subway-runner/';
const result=await build({entryPoints:['web/runner-source.js'],bundle:true,write:false,minify:packaging,treeShaking:true,format:'iife',
 plugins:[{name:'review',setup(b){
 if(packaging)b.onLoad({filter:/(kasbah-round|hunt-simulation|game-effects-source|game-audio-source)[.]js$/},({path})=>({
  contents:(path.endsWith('hunt-simulation.js')?tuneActionPresentation:String)(specialize(path.split(/[\\/]/).pop().slice(0,-3),readFileSync(path,'utf8').replaceAll('\r\n','\n'))),loader:'js'
 }));
 b.onLoad({filter:/runner-coins-source[.]js$/},({path})=>({
   contents:readFileSync(path,'utf8').replace('const mesh=new THREE.InstancedMesh', 'n.material.metalness=.23;n.material.emissive.setHex(0x9b5105);const mesh=new THREE.InstancedMesh'),loader:'js'
 }));
 b.onLoad({filter:/hunt-presentation[.]js$/},({path})=>({
   contents:(packaging?presentation:String)((packaging?"import {cueCatchSound} from '../scripts/catch-sound.js';\n":"")+"import {coil} from '../scripts/riad-effects.js';\n"+readFileSync(path,'utf8')
    .replace("audio.tone(210,.21,'triangle',800)",packaging?"cueCatchSound(audio,'shoot',210,.21,'triangle',800)":"audio.tone(210,.21,'triangle',800)")
    .replace("audio.tone(370,.16,'triangle',110)",packaging?"cueCatchSound(audio,'escape',370,.16,'triangle',110)":"audio.tone(370,.16,'triangle',110)")
    .replace('0x0aa980,emissive:0x04523d','0x861635,emissive:0x340914')
    .replace('root.add(tip,tether);','coil(tether,tip);root.add(tip,tether);')
    .replace("hand??=actors[0].root.getObjectByName('RightHand');",packaging?"hand??=actors[0].root.getObjectByName('RightHand');":"hand=actors[0].root.getObjectByName('RightHand');")
    .replace('else wrist.set(catcher.x+.3,catcher.y+1,reference);','else throw Error("Missing catcher wrist");')
    .replace('tip.position.copy(target);','tip.position.copy(target);const d=window.daylightReport;if(d){const base=up.clone().multiplyScalar(-.5*tether.scale.y).applyQuaternion(tether.quaternion).add(tether.position);d.spring={bone:hand.name,error:base.distanceTo(wrist),length:tether.scale.y,returning:!!pose?.returning};d.maxError=Math.max(d.maxError||0,d.spring.error);d.retracted||=!!pose?.returning;}')
    .replace('marker.visible=actor.root.visible;', 'marker.visible=actor.root.visible&&i!==1;marker.material.transparent=true;marker.material.opacity=.32;')),loader:'js'
 }));
 b.onLoad({filter:/kasbah-view[.]js$/},({path})=>({
   contents:(packaging?streetHud:String)((packaging?"import {createCatchAbilityEffects} from '../scripts/catch-local-effects.js';\n":"")+"import {shield} from '../scripts/riad-effects.js';\nimport {paving as riadPaving,stoneMaterial} from '../scripts/riad-road.js';\n"+readFileSync(path,'utf8')
    .replace('let prev=-1;',packaging?'let prev=-1;const abilityEffects=createCatchAbilityEffects(scene);':'let prev=-1;')
    .replace('ui.hidden=pause.hidden=!active;',packaging?'ui.hidden=pause.hidden=!active;if(g?.members[role]&&actors[role])abilityEffects(g,g.members[role],actors[role].root,active&&!g.action);':'ui.hidden=pause.hidden=!active;')
    .replace('new T.MeshStandardMaterial({map:t,roughness:.94})','stoneMaterial(t,scene.userData.adaptiveStreet)')
    .replace('const t=paving()', 'const t=riadPaving(scene.userData.adaptiveStreet,scene.userData.actionStreet)')
    .replace('PlaneGeometry(8,128)', 'PlaneGeometry(7.2,128)')
    .replace('90000-g.elapsed',packaging?'75000-g.elapsed':'90000-g.elapsed')
    .replace('t.offset.y=(g.distance+(p.gap||0))%4/4;',packaging?'t.offset.y=((scene.userData.catchRenderDistance??g.distance+(p.gap||0))%8)/8;':'t.offset.y=(g.distance+(p.gap||0))%4/4;')
    .replace('  @media(max-height:520px)', `  @media (max-aspect-ratio:3/4) and (min-height:521px){
    #kasbah header{margin:max(1.24dvh,env(safe-area-inset-top)) 2% 0}
    #kasbah footer{right:3.4%;bottom:max(3.6dvh,env(safe-area-inset-bottom));gap:1.1dvh}
    #kasbah button{width:17.35vw;max-width:92px}
    body:has(#kasbah footer:not([hidden])) .controls{left:2%;transform:none;width:72%}
  }
  #kasbah button:has(svg){background:center/cover no-repeat url("assets/shield.webp")}
  #kasbah button+button:has(svg){background-image:url("assets/boost.webp")}
  #kasbah button:has(svg) svg{opacity:0}
  @media(max-height:520px)`)
     .replace("label.textContent=role?'◆ الهارب':'◆ المطارد';", "label.textContent=role?'الهارب':'المطارد';")
    .replace('field.visible=false;', 'shield(field);field.visible=false;')
    .replace('%4/4','%8/8')),loader:'js'
 }));
 b.onLoad({filter:/runner-source[.]js$/},({path})=>{
 const code=readFileSync(path,'utf8').replaceAll('\r\n','\n'), anchor='a.update(dt,{throwWeight:';
 for(const marker of ['renderer?.render(scene,camera);','renderer.setPixelRatio(pixelRatio);','renderer?.dispose();','renderer.outputColorSpace=THREE.SRGBColorSpace;','else update(dt);','resize();resizeObserver=','environment.update(ownDistance);','const step=Math.floor(simulation.distance/2.8);',"athlete(id,quality==='low')",'render();schedule();\n}'])
  if(code.split(marker).length!==2)throw Error('Runner frame adapter needs review: '+marker);
 if(code.split(anchor).length!==2)throw Error('Review adapter needs updated actor call');
 const packaged=packaging?code
  .replace("audio.loadSample('coin','assets/coin-pickup.mp3');","audio.loadSample('coin','assets/coin-pickup.mp3');prepareCatchSound(audio);")
  .replace("audio.tone(kind==='shield'?470:210,.27,'sine',1120);","cueCatchSound(audio,kind,kind==='shield'?470:210,.27,'sine',1120);")
  .replace(/const quality=\['low','high'\][^\n]+/, 'const quality=catchQuality(requestedQuality);')
  .replace("if(state==='playing'&&quality!=='high'&&slowFrames>60){","if(false){")
  .replace(/pixelRatio=Math\.min\(devicePixelRatio\|\|1,[^\n]+/, 'pixelRatio=Math.min(devicePixelRatio||1,quality===\'high\'?1.5:1.35);')
  // Preserve the active player’s full geometry and rig.
  .replace("athlete(id,quality==='low')","athlete(id,quality==='low'||((quality==='adaptive'||quality==='smooth')&&i!==humanSeat),scene.userData.readDetail)")
  .replace("state='paused';","display?.reset();roundView?.pause();audio.stopVoices();state='paused';")
  .replace('renderer.outputColorSpace=THREE.SRGBColorSpace;', "renderer.outputColorSpace=THREE.SRGBColorSpace;if(quality==='adaptive')display=createDisplay(renderer,false);")
  .replace('renderer.setPixelRatio(pixelRatio);', "if(display||quality==='smooth'){display?.reset();pixelRatio=outputRatio(rect.width,rect.height,devicePixelRatio)}renderer.setPixelRatio(pixelRatio);")
  .replace('renderer?.dispose();','display?.dispose();renderer?.dispose();')
  .replace(/    if\(quality!=='low'\)\{renderer.shadowMap.enabled=true;[^\n]+/,"    renderer.shadowMap.enabled=false;")
  .replace("$('#load-progress').value=100;$('#loading').hidden=true;\n    }\n    resize();","$('#load-progress').value=96;\n    }\n    resize();")
  .replace("resize();resizeObserver=",`resize();
    roundView=prepareRound(scene,camera,actors,coinMesh,propsFactory,environment,audio,effects,humanSeat,huntVisuals,huntHUD);
    await Promise.all([renderer.compileAsync(scene,camera),display?.prime()]);
    renderer.render(scene,camera);
    roundView.ready();
    if(params.get('stats')==='1')scene.userData.sample=frameStats(renderer);
    $('#load-progress').value=100;$('#loading').hidden=true;resizeObserver=`)
  .replace("streetView?.(simulation,actors,state==='playing');","streetView?.(simulation,actors,state==='playing');roundView?.hud(simulation,state==='playing');")
  .replace("state=online?'waiting':'ready';","state=online?'waiting':'ready';mountCatchQuality(quality);")
  .replace("مطاردة القصبة · 1 ضد 3","شدّ وهرب · 75 ثانية · 1 ضد 3")
  .replace("سحب باش تتحرك · Q درع · W سرعة","هربو جوج باش تربحو · Q درع · W سرعة")
  .replace("F القبضة · E الشدّة","شدّ جوج باش تربح · F القبضة · E ضربة قريبة")
  .replace("street:simulation.members.map(p=>[p.gap,p.shield,p.boost]),elapsed:", "street:simulation.members.map(p=>[p.gap,p.shield,p.boost,p.energy,p.guard]),action:simulation.action,events:simulation.events.slice(),elapsed:"):code;
 return {contents:(packaging?streetLoop:String)((packaging?"import {prepareRound} from '../scripts/catch-loop.js';let roundView;import {frameStats} from '../scripts/catch-detail.js';import {createDisplay} from '../scripts/catch-display.js';import {outputRatio} from '../scripts/catch-scale.js';let display;\nimport {catchQuality,mountCatchQuality} from '../scripts/catch-quality.js';\nimport {prepareCatchSound,cueCatchSound} from '../scripts/catch-sound.js';\n":"")+"import {daylightStreet} from '../scripts/daylight-world.js';\n"+packaged
 .replace("const online=params.get('online')==='1'",packaging?"const online=false":"const online=params.get('online')==='1'")
 .replace("else update(dt);","else {if(kasbah)environment.profiler?.begin();update(dt);}")
 .replace("render();schedule();\n}","render();if(kasbah){environment.profiler?.end();scene.userData.sample?.(state)}schedule();\n}")
 .replace("const kasbah=!online&&params.get('route')==='kasbah'&&params.get('bots')!=='0';",packaging?"const kasbah=true;":"const kasbah=!online&&params.get('route')==='kasbah'&&params.get('bots')!=='0';")
 .replace('const seed=crypto.getRandomValues','const seed=kasbah&&params.has("seed")?Number(params.get("seed"))>>>0:crypto.getRandomValues')
 .replace('portrait?64:58','portrait?48:58')
 .replace('id<=own.lastCoin||z< -100','id<=own.lastCoin||z< (kasbah?-52:-100)')
 .replace("resize();resizeObserver=", "resize();if(kasbah)await renderer.compileAsync(scene,camera);resizeObserver=")
 .replace('cameraX=kasbah?own.x*.7+own.lane*.34','cameraX=kasbah?own.x*.7+own.lane*.34-(portrait&&seat===1?.255:0)')
 .replace('cameraY=kasbah?2.74','cameraY=kasbah?3')
 .replace('portrait?6.45:6.6','portrait?5.4:6.6')
 .replace('kasbah?2.18+followY','kasbah?(portrait?.23:1.03)+followY')
 .replace('environment.update(ownDistance);','if(kasbah)scene.userData.catchCameraZ=camera.position.z;environment.update(ownDistance, camera);')
 .replace('model.visible=!(adventure(simulation)', 'model.visible=(!kasbah||z>=-57)&&!(adventure(simulation)')
 .replace('if(!a.root.visible)return;', 'if(!a.root.visible&&!(kasbah&&i===0))return;')
 .replace('renderer?.render(scene,camera);',(packaging?'if(display)display.draw(scene,camera,state,simulation,actors,humanSeat);else ':'')+'renderer?.render(scene,camera);if(kasbah&&state==="playing")window.riadCapture?.(renderer.domElement,simulation.elapsed);')
 .replace('simulation.startedAt=performance.now();simulation.ready=', 'if(kasbah){const lead=simulation.members[humanSeat].gap||0,portrait=camera.aspect<.8;actors.forEach((actor,i)=>{const p=simulation.members[i];actor.root.position.set(p.x,p.y+actor.floor,lead-(p.gap||0));actor.root.rotation.z=0;});camera.position.set(simulation.members[humanSeat].x*.7+simulation.members[humanSeat].lane*.34-(portrait&&humanSeat===1?.255:0),3,portrait?5.4:6.6);camera.lookAt(camera.position.x,portrait?.23:1.03,-7);camera.fov=portrait?52:58;camera.updateProjectionMatrix();scene.userData.catchCameraZ=camera.position.z;environment.update(simulation.distance+lead);}simulation.startedAt=performance.now();simulation.ready=')
 .replace('dawn?createDawn(',packaging?'kasbah?(scene.userData.actionStreet=true,daylightStreet(scene,quality,renderer)):dawn?createDawn(':'kasbah?daylightStreet(scene,quality,renderer):dawn?createDawn(')
 .replace('propsFactory=createChaseProps(environment.propsMaterials);','propsFactory=createChaseProps(environment.propsMaterials);if(kasbah)propsFactory=environment.props(propsFactory);')
 .replace("console.warn('Kasbah model unavailable',e);return createCourier(id)","throw e")
 .replace(anchor,'a.update(dt,{boosted:p.boost>simulation.elapsed,stumbling:p.stumbleUntil>simulation.elapsed,throwWeight:')),loader:'js'};
 });
 if(packaging)b.onResolve({filter:/kasbah-round[.]js$/},args=>args.importer.endsWith('runner-source.js')?{path:resolve('scripts/catch-action.js')}:null);
 b.onResolve({filter:/kasbah-athlete\.js$/},args=>args.importer.endsWith('runner-source.js')?{path:resolve('scripts/emerald-actor.js')}:null);
 }}]});
if(packaging){await pack(result.outputFiles[0].contents,layout,people,{install:!process.argv.includes('--stage-only')});process.exitCode=0;}
else {
layout.bundle=hash(result.outputFiles[0].contents);
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith(dir)){res.writeHead(404).end();return}
 if(u.pathname===dir+'daylight.json'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(layout));return}
 const id=u.pathname.slice(dir.length).match(/^modules\/([a-z0-9_-]+)\.glb$/)?.[1];
 if(id&&Object.hasOwn(layout.assets,id)){
   createReadStream('output/riad/'+id+'-web.glb').on('error',()=>res.writeHead(404).end()).pipe(res);return
 }
 if(u.pathname===dir+'game.js'){res.setHeader('Content-Type','application/javascript');res.end(result.outputFiles[0].contents);return}
 const person=u.pathname.slice(dir.length).match(/^assets\/([a-z]+)\.glb$/)?.[1];
 if(Object.hasOwn(people,person)){
 res.setHeader('Content-Type','model/gltf-binary');
 createReadStream(people[person]).on('error',()=>res.destroy()).pipe(res);return}
 try{
 const upstream=await fetch('http://127.0.0.1:3113'+u.pathname+u.search,{redirect:'error'});
 res.writeHead(upstream.status,{'content-type':upstream.headers.get('content-type')||'application/octet-stream'});
 res.end(Buffer.from(await upstream.arrayBuffer()));
 }catch{res.writeHead(502).end()}
}).listen(Number(process.env.RIAD_PORT||34130),'127.0.0.1',()=>console.log('Review ready'));
}

