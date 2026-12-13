import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {inPlaceClip} from '../web/runner-animation-source.js';
window.prepareClassic=async()=>{
  let loaded;const images=new Promise(resolve=>loaded=resolve),manager=new THREE.LoadingManager(()=>loaded());
  const model=await new FBXLoader(manager).loadAsync('/runner.fbx');await images;
  const noImages=new THREE.LoadingManager();noImages.addHandler(/\.(png|jpg|jpeg|tga|tif)$/i,{load:()=>new THREE.Texture()});const loader=new FBXLoader(noImages);
  const [run,jump]=await Promise.all([loader.loadAsync('/running.fbx'),loader.loadAsync('/jumping.fbx')]);
  const sourceBox=new THREE.Box3().setFromObject(model),scale=1.8/(sourceBox.max.y-sourceBox.min.y),root=new THREE.Group();root.name='Game11_Dark_Knight';root.add(model);root.scale.setScalar(scale);root.position.y=-sourceBox.min.y*scale;
  let vertices=0,bones=0;model.traverse(n=>{if(n.isBone)bones++;if(!n.isMesh)return;const old=n.geometry;n.geometry=mergeVertices(old,1e-5);old.dispose();n.normalizeSkinWeights?.();vertices+=n.geometry.attributes.position.count;const convert=m=>new THREE.MeshStandardMaterial({map:m.map,color:m.color,roughness:.8,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest||0,side:THREE.FrontSide});n.material=Array.isArray(n.material)?n.material.map(convert):convert(n.material);});
  const hips=model.getObjectByName('Hips'),running=inPlaceClip(run.animations.find(c=>c.tracks.length),hips.position),jumping=inPlaceClip(jump.animations.find(c=>c.tracks.length),hips.position);running.name='Run';jumping.name='Jump';jumping.tracks=jumping.tracks.filter(t=>!t.name.endsWith('.position'));
  const animations=[running,jumping],bytes=await new GLTFExporter().parseAsync(root,{binary:true,animations,maxTextureSize:512,onlyVisible:true,trs:true});
  const r=await fetch('/export-classic',{method:'POST',body:bytes});if(!r.ok)throw Error('Classic export failed');return {...await r.json(),vertices,bones,scale,clips:animations.map(c=>({name:c.name,duration:c.duration,tracks:c.tracks.length}))};
};
