import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createLowPolyPalmTree} from './vendor/procedural-low-poly-models.js';
import {createRunnerWorld as dayWorld} from './runner-day-world-source.js';
import {CHASE} from './chase-simulation.js';
export const LANE_SPACING=CHASE.lane;
const boxGeo=new THREE.BoxGeometry(1,1,1),dummy=new THREE.Object3D();
function batch(scene,geometry,material,capacity){const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);return mesh;}
function put(mesh,i,x,y,z,w=1,h=1,d=1,rotationY=0,color){dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,rotationY,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(color)mesh.setColorAt(i,color);}
function colourGeometry(geo,color){if(geo.index){const source=geo;geo=source.toNonIndexed();source.dispose();}const c=new THREE.Color(color),a=new Float32Array(geo.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}geo.setAttribute('color',new THREE.BufferAttribute(a,3));return geo;}
export function createChaseProps({wood,vehiclePaint,vehicleGlass,vehicleGrille,vehicleTyre}={}){
  const cache=new Map(),paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.25}),livery=new THREE.MeshStandardMaterial({map:vehiclePaint,roughness:.48,metalness:.24}),timber=new THREE.MeshStandardMaterial({vertexColors:true,map:wood,roughness:.92}),lamps=new THREE.MeshBasicMaterial({vertexColors:true});
  const glassMaterial=new THREE.MeshStandardMaterial({map:vehicleGlass,color:0xa9bdd5,roughness:.22,metalness:.45}),grilleMaterial=new THREE.MeshStandardMaterial({map:vehicleGrille,roughness:.62,metalness:.65}),tyreMaterial=new THREE.MeshStandardMaterial({map:vehicleTyre,roughness:.94});
  function make(kind){
    if(cache.has(kind))return cache.get(kind);
    const parts=[],add=(geo,x,y,z,color,rx=0,rz=0)=>{geo.rotateX(rx);geo.rotateZ(rz);geo.translate(x,y,z);const g=colourGeometry(geo,color);g.userData.category=[0xffe8b0,0xffe9a4,0xdf4968,0xcc324e].includes(color)?2:[0x18796f,0x6b338f,0x693b8c,0x9b64ad].includes(color)?1:[0x183e50,0x15384b,0x1a4052,0x143b50,0x183d50].includes(color)?3:color===0x758089?4:color===0x172029?5:0;parts.push(g);};
    const block=(x,y,z,w,h,d,color,r=.06,rx=0)=>add(new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/4,h/4,d/4)),x,y,z,color,rx);
    const wheel=(x,y,z,r)=>add(new THREE.CylinderGeometry(r,r,.14,12),x,y,z,0x172029,0,Math.PI/2);
    if(kind==='train'){
      // The visible walkable roof ends at exactly 3.2m, matching HAZARDS.train.
      block(0,1.7,0,1.72,2.5,7,0x18796f,.13);block(0,3.11,0,1.68,.18,6.9,0xd8c596,.055);
      block(0,.48,0,1.5,.36,6.8,0x192936,.05);block(0,1.45,3.42,1.62,1.3,.30,0xd8c596,.09);
      block(0,2.25,3.52,1.42,.83,.06,0x143b50,.035);block(0,1.45,3.62,1.45,.10,.04,0xe2bd61,.015);
      block(0,.92,3.57,.78,.25,.08,0x758089,.02);
      for(const side of [-1,1]){
        for(const z of [-2.5,2.5])wheel(side*.79,.32,z,.31);
        for(let n=0;n<6;n++){const z=-2.77+n*1.08;block(side*.87,2.26,z,.035,.74,.81,0x183d50,.018);block(side*.89,1.78,z,.035,.065,1.0,0xe2bd61,.01);}
        block(side*.57,1.19,3.61,.22,.16,.04,0xffe9a4,.02);block(side*.56,1.10,-3.51,.17,.2,.04,0xcc324e,.015);
      }
    }else if(kind==='car'){
      block(0,.46,0,1.65,.44,3.4,0x6b338f,.13);block(0,.8,-.3,1.35,.43,1.55,0x693b8c,.12);
      block(0,.85,.48,1.18,.29,.055,0x183e50,.02,-.35);block(0,.84,-1.08,1.2,.27,.05,0x15384b,.02,.25);
      block(0,1.035,-.3,1.3,.07,1.25,0x9b64ad,.03);
      for(const side of [-1,1]){for(const z of [-1.05,1.05])wheel(side*.78,.24,z,.24);block(side*.53,.49,1.72,.32,.13,.045,0xffe8b0,.02);block(side*.57,.5,-1.72,.24,.12,.04,0xdf4968,.02);block(side*.694,.83,-.3,.045,.25,1.1,0x1a4052,.01);block(side*.71,.53,-.15,.04,.04,.22,0xdcb66b,.01);}
      block(0,.25,1.69,1.5,.14,.14,0x292d3d,.03);
    }else if(kind==='bus'){
      block(0,1.5,0,1.85,2.35,5.6,0x18796f,.16);block(0,2.72,0,1.75,.16,5.3,0xd8c596,.05);block(0,.46,0,1.65,.34,5.35,0x192936,.05);
      block(0,2.03,2.83,1.6,.95,.06,0x143b50,.04);block(0,1.24,2.84,1.65,.12,.06,0xe2bd61,.02);
      block(0,.72,2.835,.76,.28,.08,0x758089,.025);
      for(const x of [-.39,.39])block(x,1.8,2.88,.035,.49,.025,0x232d33,.005,-.24);
      for(const side of [-1,1]){
        for(const z of [-1.8,1.8])wheel(side*.85,.37,z,.37);
        for(let i=0;i<5;i++){const z=-2.1+i*.98;block(side*.939,2.08,z,.035,.79,.76,0x183d50,.015);block(side*.956,1.6,z,.035,.065,.88,0xcdae69,.012);}
        block(side*.6,.96,2.85,.25,.18,.05,0xffe9a4,.025);block(side*.6,.92,-2.84,.2,.23,.06,0xcc324e,.025);
      }
      block(0,2.76,-.9,.9,.08,1.1,0x647d7c,.02);
    }else if(kind==='ramp'){
      const wedge=new THREE.BoxGeometry(1.74,1,6.6),positions=wedge.attributes.position;
      for(let i=0;i<positions.count;i++)positions.setY(i,positions.getY(i)>0?(3.3-positions.getZ(i))/6.6*3.2:0);
      wedge.computeVertexNormals();add(wedge,0,0,0,0xb7b0a5);
      for(const x of [-.84,.84])block(x,1.66,0,.055,.07,7.33,0xe2bd61,.01,Math.atan(3.2/6.6));
    }else if(kind==='crate'){
      block(0,.42,0,1.75,.84,.7,0xb7b0a5,.04);
      for(const y of [.12,.7])block(0,y,.37,1.8,.09,.06,0x514039,.01);
      for(const x of [-.7,.7])block(x,.43,.39,.1,.78,.055,0x6e5640,.01);
      block(0,.45,.39,1.55,.1,.055,0xe2c06a,.01);
    }else{
      for(const x of [-.9,.9]){block(x,.95,0,.12,1.9,.18,0x9b844c,.02);block(x,.08,0,.36,.16,.5,0x282d40,.03);}
      block(0,1.76,0,1.9,.58,.5,0xb84453,.05);
      for(const x of [-.64,-.21,.22,.65]){const stripe=new THREE.BoxGeometry(.13,.48,.025);add(stripe,x,1.76,.264,0xf6d690,0,-.38);}
    }
    const categories=[0,1,2,3,4,5].map(i=>parts.filter(p=>p.userData.category===i)),merged=categories.map(list=>list.length?mergeGeometries(list):null);parts.forEach(p=>p.dispose());cache.set(kind,merged);return merged;
  }
  return {create(kind){const root=new THREE.Group();make(kind).forEach((geometry,i)=>{if(!geometry)return;const mesh=new THREE.Mesh(geometry,[['crate','ramp'].includes(kind)?timber:paint,livery,lamps,glassMaterial,grilleMaterial,tyreMaterial][i]);mesh.castShadow=i!==2;root.add(mesh);});return root;}};
}
async function atlasTextures(quality){
  const image=new Image();image.src='assets/medina-materials-v3.webp';await image.decode();const size=Math.min(image.width/2,quality==='low'?256:quality==='high'?1024:512);
  return Array.from({length:4},(_,i)=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=size;canvas.getContext('2d').drawImage(image,(i%2)*image.width/2,Math.floor(i/2)*image.height/2,image.width/2,image.height/2,0,0,size,size);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;return texture;});
}
function palmGeometry(){
  const root=createLowPolyPalmTree(THREE,{height:4.4}),geometries=[];root.updateMatrixWorld(true);
  root.traverse(n=>{if(n.isMesh){const g=n.geometry.clone();g.applyMatrix4(n.matrixWorld);geometries.push(colourGeometry(g,n.material.color));}});
  const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());root.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});return geometry;
}
export async function createRunnerWorld(scene,materials,{quality='auto',theme='night'}={}){
  if(theme==='day')return dayWorld(scene,materials,{quality});
  const textures=await atlasTextures(quality),[plaster,zellige,cobbles,wood]=textures;
  const vehicleImage=new Image();vehicleImage.src='assets/vehicle-materials-v1.webp';await vehicleImage.decode();
  const [vehiclePaint,vehicleGlass,vehicleTyre,vehicleGrille]=Array.from({length:4},(_,i)=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=quality==='low'?256:512;canvas.getContext('2d').drawImage(vehicleImage,i%2*vehicleImage.width/2,Math.floor(i/2)*vehicleImage.height/2,vehicleImage.width/2,vehicleImage.height/2,0,0,canvas.width,canvas.height);const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;});
  const shopImage=new Image();shopImage.src='assets/medina-shopfronts-v1.webp';await shopImage.decode();
  const shopMaps=Array.from({length:4},(_,i)=>{const c=document.createElement('canvas');c.width=c.height=quality==='low'?256:512;c.getContext('2d').drawImage(shopImage,i%2*shopImage.width/2,Math.floor(i/2)*shopImage.height/2,shopImage.width/2,shopImage.height/2,0,0,c.width,c.height);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;});
  const shopFaces=shopMaps.slice(0,3).map(map=>batch(scene,new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffc889,emissiveIntensity:.22,roughness:.8}),16));
  plaster.repeat.set(2,2);zellige.repeat.set(4,1);cobbles.repeat.set(3,28);
  const wallMat=new THREE.MeshStandardMaterial({map:plaster,bumpMap:plaster,bumpScale:.045,roughness:.94,color:0xf0e5d9}),tileMat=new THREE.MeshStandardMaterial({map:zellige,roughness:.54,color:0xc8d0c9}),woodMat=new THREE.MeshStandardMaterial({map:wood,bumpMap:wood,bumpScale:.025,roughness:.92,color:0xb1bdb9});
  const stoneMat=new THREE.MeshStandardMaterial({color:0xb9a692,roughness:.83}),darkMat=new THREE.MeshStandardMaterial({color:0x10222e,roughness:.7}),brassMat=new THREE.MeshStandardMaterial({color:0xe5b768,roughness:.4,metalness:.65});
  const glowMat=new THREE.MeshBasicMaterial({color:0xffce8c}),roofMat=new THREE.MeshStandardMaterial({color:0x34726b,roughness:.7});
  const walls=batch(scene,new RoundedBoxGeometry(1,1,1,1,.025),wallMat,32),stone=batch(scene,boxGeo,stoneMat,400),tiles=batch(scene,boxGeo,tileMat,80),doors=batch(scene,new THREE.PlaneGeometry(1,1),woodMat,32);
  const glass=batch(scene,new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({map:shopMaps[3],emissiveMap:shopMaps[3],emissive:0xffac56,emissiveIntensity:.42,roughness:.65}),112);
  const rails=batch(scene,boxGeo,brassMat,650),dark=batch(scene,boxGeo,darkMat,240),roofs=batch(scene,boxGeo,roofMat,40);
  const arches=batch(scene,new THREE.TorusGeometry(.64,.1,6,18,Math.PI*1.14),stoneMat,32),lights=batch(scene,new THREE.CylinderGeometry(.11,.17,.4,6),glowMat,80);
  const caps=batch(scene,new THREE.ConeGeometry(.2,.19,6),brassMat,80),palms=batch(scene,palmGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),8);
  const domes=batch(scene,new THREE.SphereGeometry(1,12,8,0,Math.PI*2,0,Math.PI/2),roofMat,12);
  const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=512;const pen=signCanvas.getContext('2d');
  ['قهوة المدينة','دار الزربية','سوق العطار','مخبزة الحومة'].forEach((label,i)=>{const x=i%2*256,y=Math.floor(i/2)*256;pen.fillStyle=['#123d3c','#4b2540','#263b58','#614021'][i];pen.fillRect(x,y,256,256);pen.strokeStyle='#d8af62';pen.lineWidth=8;pen.strokeRect(x+12,y+55,232,146);pen.fillStyle='#ffe3a0';pen.font='bold 29px sans-serif';pen.textAlign='center';pen.fillText(label,x+128,y+139);});
  const signMap=new THREE.CanvasTexture(signCanvas);signMap.colorSpace=THREE.SRGBColorSpace;
  const signGeometry=new THREE.PlaneGeometry(1,1),signUV=signGeometry.attributes.uv;
  const signs=Array.from({length:4},(_,i)=>{const g=signGeometry.clone(),uv=g.attributes.uv;for(let n=0;n<uv.count;n++)uv.setXY(n,(signUV.getX(n)+i%2)/2,(signUV.getY(n)+1-Math.floor(i/2))/2);return batch(scene,g,new THREE.MeshStandardMaterial({map:signMap,emissiveMap:signMap,emissive:0xe8bb70,emissiveIntensity:.5,side:THREE.DoubleSide,roughness:.7}),8);});signGeometry.dispose();
  walls.castShadow=true;walls.count=28;
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(7.2,150),new THREE.MeshStandardMaterial({map:cobbles,roughness:.68,color:0x92a6b0,metalness:.08}));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.015,-50);ground.receiveShadow=true;scene.add(ground);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(145,20,12),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:'varying vec3 skyDirection;void main(){skyDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 skyDirection;void main(){float y=clamp(normalize(skyDirection).y,0.,1.);vec3 color=mix(vec3(.18,.105,.23),vec3(.018,.034,.105),pow(y,.45));gl_FragColor=vec4(color,1.);}'}));scene.add(sky);
  const starsGeo=new THREE.BufferGeometry(),stars=new Float32Array(180*3);for(let i=0;i<180;i++){const a=i*2.399963,r=100,y=30+(i%29)*2.2;stars.set([Math.cos(a)*r,y,Math.sin(a)*r],i*3);}starsGeo.setAttribute('position',new THREE.BufferAttribute(stars,3));scene.add(new THREE.Points(starsGeo,new THREE.PointsMaterial({color:0xbccbea,size:.14,sizeAttenuation:true,fog:false})));
  const crescent=new THREE.Shape(),radius=3.2,innerRadius=2.95,cx=1.3,cy=.7,distanceToCenter=Math.hypot(cx,cy),angle=Math.atan2(cy,cx),intersection=Math.acos((distanceToCenter**2+radius**2-innerRadius**2)/(2*distanceToCenter*radius));
  const a=angle+intersection,b=angle+Math.PI*2-intersection;const first=new THREE.Vector2(Math.cos(a)*radius,Math.sin(a)*radius),last=new THREE.Vector2(Math.cos(b)*radius,Math.sin(b)*radius);
  crescent.absarc(0,0,radius,a,b,false);crescent.absarc(cx,cy,innerRadius,Math.atan2(last.y-cy,last.x-cx),Math.atan2(first.y-cy,first.x-cx),true);crescent.closePath();
  const moon=new THREE.Mesh(new THREE.ShapeGeometry(crescent),new THREE.MeshBasicMaterial({color:0xe9d5b1,fog:false}));moon.position.set(-22,29,-105);scene.add(moon);
  const walkers=batch(scene,new THREE.CapsuleGeometry(.17,.65,3,6),new THREE.MeshStandardMaterial({color:0xa36864,roughness:.9}),8),heads=batch(scene,new THREE.SphereGeometry(.13,8,6),new THREE.MeshStandardMaterial({color:0xb18a6b,roughness:.9}),8);
  const stalls=batch(scene,boxGeo,woodMat,8),canopies=batch(scene,boxGeo,tileMat,8);
  const limbs=batch(scene,new THREE.CapsuleGeometry(.065,.34,2,5),new THREE.MeshStandardMaterial({color:0x526b87,roughness:.85}),32);
  const baskets=batch(scene,new THREE.CylinderGeometry(.19,.14,.22,7),woodMat,16),produce=batch(scene,new THREE.IcosahedronGeometry(.09,0),new THREE.MeshStandardMaterial({color:0xe5b34c,roughness:.72}),48);
  const awnings=batch(scene,boxGeo,new THREE.MeshStandardMaterial({color:0x6d2947,roughness:.88}),16);
  const minarets=batch(scene,boxGeo,stoneMat,3);for(let i=0;i<3;i++){put(minarets,i,(i-1)*24,9,-100-i*8,4,18,4);}minarets.instanceMatrix.needsUpdate=true;
  const colour=[0xadc5bd,0x9c8caa,0xc1ac99,0x859fba].map(v=>new THREE.Color(v));
  function update(distance){
    let s=0,t=0,d=0,w=0,r=0,k=0,l=0,roof=0,arch=0,palm=0,dome=0,awning=0;const shops=[0,0,0],signCounts=[0,0,0,0];
    const wrap=(offset,length=112)=>18-((offset-distance%length+length*2)%length);
    for(let n=0;n<14;n++)for(const side of [-1,1]){
      const z=wrap(n*8),height=4.5+((n*7+(side>0?2:0))%5)*.72,x=side*6.55,front=side*4.2;
      put(walls,n*2+(side>0?1:0),x,height/2,z,4.7,height,7.5,0,colour[n%4]);
      put(stone,s++,x,height+.08,z,4.9,.16,7.7);put(stone,s++,front,height+.36,z,.15,.55,7.7);
      for(const end of [-1,1])put(stone,s++,x,height+.36,z+end*3.72,4.8,.55,.16);
      put(tiles,t++,front,.56,z,.1,1.12,7.4);put(stone,s++,side*3.82,.08,z,.9,.18,8);
      put(doors,d++,side*4.12,1.35,z+2.25,1.14,2.65,1,side>0?-Math.PI/2:Math.PI/2);
      put(arches,arch++,side*3.99,2.12,z+2.25,1,1,1,side>0?-Math.PI/2:Math.PI/2);
      if(n%2===0){const type=(Math.floor(n/2)+(side>0?1:0))%3;put(shopFaces[type],shops[type]++,side*4.04,1.43,z-.65,3.15,2.85,1,side>0?-Math.PI/2:Math.PI/2);put(awnings,awning++,side*3.7,2.98,z-.65,1.1,.12,3.35);}
      if(n%2===0){const type=(n/2+(side>0?1:0))%4;put(signs[type],signCounts[type]++,side*3.48,2.45,z+.75,.72,.72,1);put(rails,r++,side*3.75,2.89,z+.75,.9,.045,.045);}
      for(const q of [-1,1])put(stone,s++,side*3.99,.95,z+2.25+q*.59,.14,1.9,.14);
      for(const offset of [-2,.1])for(let floor=0;floor<(height>6?2:1);floor++){
        const y=3.35+floor*2.3,zz=z+offset;
        put(dark,k++,front,y,zz,.21,1.58,1.17);put(glass,w++,side*4.07,y,zz,1.03,1.43,1,side>0?-Math.PI/2:Math.PI/2);
        put(stone,s++,side*3.92,y-.85,zz,.72,.17,1.43);put(stone,s++,side*3.94,y+.86,zz,.7,.13,1.43);
        put(rails,r++,side*3.61,y-.5,zz,.045,.045,1.4);
        for(const q of [-1,0,1])put(rails,r++,side*3.61,y-.66,zz+q*.6,.045,.36,.035);
        for(const q of [-1,1])put(rails,r++,side*4.02,y,zz+q*.37,.045,1.48,.035);
      }
      if(n%2===0){put(roofs,roof++,side*3.93,2.76,z+2.25,1.3,.11,1.8,0);put(rails,r++,side*3.4,1.4,z+3,.05,2.8,.05);}
      put(rails,r++,side*3.96,2.65,z-3,.55,.07,.07);put(lights,l,side*3.7,2.35,z-3);put(caps,l++,side*3.7,2.65,z-3);
      if(n%4===0&&quality!=='low')put(palms,palm++,side*3.82,.18,z-1.3,.82,.82,.82,n*.7);
      if(n%3===0){put(roofs,roof++,x,height+.6,z,1.2,1.05,1.2);put(domes,dome++,x,height+1.12,z,.85,.85,.85);}
    }
    for(let n=0;n<5;n++){
      const z=wrap(n*22.4);put(rails,r++,0,5.1,z,8.2,.04,.04);
      for(const x of [-2,0,2]){const y=4.7+Math.abs(x)*.13;put(lights,l,x,y,z);put(caps,l++,x,y+.29,z);}
    }
    for(let n=0;n<8;n++){
      const side=n%2?1:-1,z=wrap(n*14+Math.sin(distance*.006+n)*2),x=side*3.75,step=Math.sin(distance*.7+n)*.2;
      put(walkers,n,x,.85+Math.sin(distance*.9+n)*.018,z,.9,.85,.9);put(heads,n,x,1.42,z);
      for(const [j,sign]of [[0,-1],[1,1]]){put(limbs,n*4+j,x+sign*.12,.28,z+step*sign,1,1,1);put(limbs,n*4+2+j,x+sign*.2,.85,z-step*sign*.6,.8,.9,.8);}
      put(stalls,n,side*4.02,.48,z+3.7,.7,.9,1.7);put(canopies,n,side*3.95,1.98,z+3.7,1.25,.08,2.1);
      for(let j=0;j<2;j++){put(baskets,n*2+j,side*3.84,1.04,z+3.3+j*.65);for(let q=0;q<3;q++)put(produce,n*6+j*3+q,side*3.84+(q-1)*.07,1.17,z+3.3+j*.65+(q%2)*.1);}
    }for(const m of [walkers,heads,stalls,canopies,limbs,baskets,produce])m.instanceMatrix.needsUpdate=true;
    shopFaces.forEach((m,i)=>{m.count=shops[i];m.instanceMatrix.needsUpdate=true;});signs.forEach((m,i)=>{m.count=signCounts[i];m.instanceMatrix.needsUpdate=true;});awnings.count=awning;awnings.instanceMatrix.needsUpdate=true;
    for(const [mesh,count] of [[stone,s],[tiles,t],[doors,d],[glass,w],[rails,r],[dark,k],[roofs,roof],[arches,arch],[lights,l],[caps,l],[palms,palm],[domes,dome]]){mesh.count=count;mesh.instanceMatrix.needsUpdate=true;}
    walls.instanceMatrix.needsUpdate=true;walls.instanceColor.needsUpdate=true;cobbles.offset.y=(distance/5.35)%1;
  }
  update(0);return {update,texture:plaster,propsMaterials:{wood,vehiclePaint,vehicleGlass,vehicleTyre,vehicleGrille},theme:'night'};
}
