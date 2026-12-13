import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {contactGeometry,normalizedQuaternionSamples} from './subway-clone-geometry.js';
import {bridgeSubwayRoof} from './subway-clone-simulation.js';

// Game11 runtime: reads native asset data produced by the separate local converter.
// No extractor/viewer source is shipped or evaluated by this renderer.
export class SubwayAssets{
  constructor(base,manifest,onProgress=()=>{}){Object.assign(this,{base,manifest,onProgress});this.loader=new GLTFLoader();this.cache=new Map();this.materials=new Map();this.textures=new Map();this.loaded=0;this.total=0;}
  async texture(spec){if(!spec?.url)return null;const url=this.base+'/'+spec.url;if(!this.textures.has(url))this.textures.set(url,new THREE.TextureLoader().loadAsync(url).then(t=>{t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.fromArray(spec.scale||[1,1]);t.offset.fromArray(spec.offset||[0,0]);return t;}));return this.textures.get(url);}
  async material(name){if(this.materials.has(name))return this.materials.get(name);const promise=(async()=>{const s=this.manifest.materials[name]||{},f=s.floats||{},c=s.colors||{},map=await this.texture(s.textures?._MainTex),glow=/glow|additive/i.test(name+' '+s.shader+' '+s.keywords?.join(' '))||f._DstMode===1,alpha=f._ZWrite===0||f._DstMode>0||/Transparent/i.test(s.shader||'');
    const tint=c._Color||[1,1,1,1],color=new THREE.Color().setRGB(...tint.slice(0,3),THREE.SRGBColorSpace);
    return new THREE.MeshBasicMaterial({name,map,color,vertexColors:!!f._HasVertexColors,side:f._CullMode===0?THREE.DoubleSide:THREE.FrontSide,transparent:alpha||glow,opacity:tint[3]??1,depthWrite:!(alpha||glow),alphaTest:s.keywords?.some(k=>/CUTOUT/.test(k)) ? .3 : 0,blending:glow?THREE.AdditiveBlending:THREE.NormalBlending});})();this.materials.set(name,promise);return promise;}
  async prefab(name,trackType){const key=name+'|'+(trackType||'');if(this.cache.has(key))return this.cache.get(key);const promise=(async()=>{const def=this.manifest.prefabs[name];if(!def)throw Error('Missing prefab '+name);const track=def.trackConfigs?.[trackType],url=track?.glb||def.glb;const root=(await this.loader.loadAsync(this.base+'/'+url)).scene;root.name=name;
    const hidden=new Set(def.lodHidden||[]);root.traverse(n=>{if(hidden.has(n.name))n.visible=false;});
    await Promise.all([...function*(){const a=[];root.traverse(n=>{if(n.isMesh)a.push(n);});yield* a;}()].map(async n=>{const mats=Array.isArray(n.material)?n.material:[n.material],names=track?.materials||mats.map(m=>m.name);n.material=await Promise.all(mats.map((m,i)=>this.material(names[i]||names[0]||m.name)));if(n.material.length===1)n.material=n.material[0];n.frustumCulled=true;}));
    for(const [group,spec]of Object.entries(def.randomizers||{})){const parent=root.getObjectByName(group),names=Object.keys(spec.weights||{});if(parent&&names.length)for(const child of parent.children)if(names.includes(child.name))child.visible=child.name===names[0];}
    root.updateMatrixWorld(true);const body=[];root.traverse(n=>{if(!n.isMesh)return;let visible=true;for(let p=n;p&&p!==root;p=p.parent)if(!p.visible)visible=false;const mats=Array.isArray(n.material)?n.material:[n.material];if(mats.every(m=>/shadow|outlin/i.test(m.name))){n.visible=false;visible=false;}if(visible)body.push(n);});
    const collisionMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),collisionBody=[],bounds=new THREE.Box3();
    for(const n of body){const geometry=contactGeometry(n);if(!geometry)continue;const mesh=new THREE.Mesh(geometry,collisionMaterial);mesh.matrix.copy(n.matrixWorld);mesh.matrixAutoUpdate=false;mesh.updateMatrixWorld(true);collisionBody.push(mesh);bounds.union(geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));}
    if(bounds.isEmpty())for(const n of body)bounds.union(new THREE.Box3().setFromObject(n));
    const surface=[];if(/train|ramp/i.test(name)&&!bounds.isEmpty()){
      const ray=new THREE.Raycaster(),x=(bounds.min.x+bounds.max.x)/2,depth=bounds.max.z-bounds.min.z,steps=Math.max(2,Math.ceil(depth));
      // Native train groups contain real carriage gaps. A miss is empty space,
      // never a made-up zero-height triangle spanning the entire train group.
      for(let i=0;i<=steps;i++){const z=bounds.min.z+depth*i/steps;let height=null;for(const dx of [-1.5,0,1.5]){ray.set(new THREE.Vector3(x+dx,bounds.max.y+20,z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObjects(collisionBody,false)[0];if(hit)height=Math.max(height??-Infinity,hit.point.y);}surface.push([z,height]);}
    }
    for(const mesh of collisionBody)mesh.geometry.dispose();collisionMaterial.dispose();
    const contactSurface=/train/i.test(name)&&!/ramp/i.test(name)?bridgeSubwayRoof(surface,bounds.max.y):surface;
    this.loaded++;this.onProgress(this.loaded,this.total);return {root,bounds,surface:contactSurface};})();this.cache.set(key,promise);return promise;}
  async preload(items){const keys=new Map(items.map(i=>[i.prefab+'|'+(i.trackType||''),i]));for(const name of ['Coin','Magnet','Jetpack','SuperSneakers','2xScore','Pogostick'])if(this.manifest.prefabs[name])keys.set(name,{prefab:name});this.total=keys.size;const queue=[...keys.values()];await Promise.all(Array.from({length:6},async()=>{while(queue.length){const i=queue.shift();await this.prefab(i.prefab,i.trackType);}}));}
  async dispose(){const geos=new Set();for(const r of await Promise.allSettled(this.cache.values()))if(r.status==='fulfilled')r.value.root.traverse(n=>{if(n.geometry)geos.add(n.geometry);});for(const g of geos)g.dispose();for(const r of await Promise.allSettled(this.materials.values()))if(r.status==='fulfilled')r.value.dispose();for(const r of await Promise.allSettled(this.textures.values()))if(r.status==='fulfilled')r.value.dispose();this.cache.clear();}
}

export async function loadSubwayJake(base){
  const data=await (await fetch(base+'/character.json')).json(),loader=new GLTFLoader(),root=new THREE.Group(),rig=(await loader.loadAsync(base+'/'+data.rig)).scene;root.add(rig);rig.traverse(n=>{if(n.isMesh)n.visible=false;});
  const tex=await new THREE.TextureLoader().loadAsync(base+'/'+data.materials.jake_outfit0_mat.textures._MainTex.url);tex.flipY=false;tex.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});const meshes=[];
  for(const skin of data.skins){const model=(await loader.loadAsync(base+'/'+skin.mesh+'.glb')).scene;const bones=skin.bones.map(name=>{const b=rig.getObjectByName(name);if(!b)throw Error('Missing original bone '+name);b.isBone=true;return b;});const inverses=skin.bindPoses.map(v=>new THREE.Matrix4().fromArray(v));const skeleton=new THREE.Skeleton(bones,inverses);
    model.traverse(n=>{if(!n.isMesh)return;const g=n.geometry.clone();if(!g.attributes.normal)g.computeVertexNormals();const mesh=new THREE.SkinnedMesh(g,material);mesh.name=skin.node;mesh.frustumCulled=false;root.add(mesh);mesh.bind(skeleton,new THREE.Matrix4());mesh.normalizeSkinWeights();meshes.push(mesh);});}
  const mixer=new THREE.AnimationMixer(rig),actions={},names=data.runtimeClips;
  if(!names)throw Error('Missing verified gameplay animation mapping');
    for(const clip of data.clips.filter(c=>Object.values(names).includes(c.name))){const tracks=[];for(const t of clip.tracks){if(!t.path.startsWith('Root'))continue;const name=t.path.split('/').at(-1),node=rig.getObjectByName(name);if(!node)continue;const values=t.property==='quaternion'?normalizedQuaternionSamples(t.values):[...t.values];if(name==='Root'&&t.property==='position')for(let i=0;i<values.length;i+=3){values[i]=values[0];values[i+2]=values[2];}
      const Type=t.property==='quaternion'?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack;tracks.push(new Type(node.uuid+'.'+t.property,t.times,values));}
    const action=mixer.clipAction(new THREE.AnimationClip(clip.name,clip.duration,tracks));action.play();action.weight=0;if([names.jump,names.roll,names.land].includes(clip.name)){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;}actions[clip.name]=action;}
  let current='run',wasGrounded=true,landing=0;
  actions[names.run].weight=1;mixer.update(0);
  const visual=new THREE.Group();visual.add(...[...root.children]);root.add(visual);
  // Constant contact calibration from native run/roll/landing mesh samples
  // (-0.733 units after normalizing the native quaternion samples). Preserve
  // authored airborne poses instead of pulling every raised foot to the floor.
  visual.position.y=.74;
  return {root,meshes,reset(){current='run';wasGrounded=true;landing=0;for(const [name,a]of Object.entries(actions)){a.reset().play();a.weight=name===names.run?1:0;}mixer.update(0);},update(dt,{grounded=true,vy=0,roll=false,board=false,flight=false,speed=110,paused=false}={}){
    if(!paused){if(grounded&&!wasGrounded&&!roll&&!flight)landing=actions[names.land].getClip().duration;else landing=Math.max(0,landing-dt);wasGrounded=grounded;}
    const next=flight?'flight':roll?'roll':!grounded?(vy>0?'jump':'fall'):landing>0?'land':board?'board':'run';
    if(next!==current){if(next!=='run'&&next!=='board'){actions[names[next]].reset();actions[names[next]].play();}current=next;}
    for(const [name,a]of Object.entries(actions)){a.weight=THREE.MathUtils.damp(a.weight,name===names[current]?1:0,32,paused?0:dt);a.timeScale=paused?0:(name===names.run?speed/110:1);}
    mixer.update(paused?0:dt);
  },diagnostics(){root.updateMatrixWorld(true);const b=new THREE.Box3();meshes.forEach(m=>b.union(new THREE.Box3().setFromObject(m,true)));let rotationError=0;rig.traverse(n=>{if(n.isBone)rotationError=Math.max(rotationError,Math.abs(n.quaternion.length()-1));});const point=n=>rig.getObjectByName(n).getWorldPosition(new THREE.Vector3());return {state:current,clip:names[current],bones:26,top:b.max.y-root.position.y,bottom:b.min.y-root.position.y,depth:b.max.z-b.min.z,floorOffset:visual.position.y,rotationError,headAboveHips:point('Head_jnt').y-point('Root_jnt').y,leftForearm:point('L_Elbow_jnt').distanceTo(point('L_Hand_jnt')),rightForearm:point('R_Elbow_jnt').distanceTo(point('R_Hand_jnt'))};},dispose(){mixer.stopAllAction();mixer.uncacheRoot(rig);meshes.forEach(m=>{m.geometry.dispose();m.skeleton.dispose();});material.dispose();tex.dispose();}};
}
