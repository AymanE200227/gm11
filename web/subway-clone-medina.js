import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {Sky} from 'three/examples/jsm/objects/Sky.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {medinaDistricts, medinaDistantLots} from './subway-medina-districts.js';
import {addSaleLandmarks,saleLots} from './sale-tram-district.js';
import saleCatalog from './sale-tram-assets.json' with {type:'json'};
import rabatCatalog from './rabat-runner-assets.json' with {type:'json'};
import {addRabatLandmarks,rabatLots} from './rabat-runner-district.js';

const CHUNK = 180;
const imperialGatewayZ=416;
const districts = ['gate', 'railway', 'street', 'station', 'palace'];
const sharedPowers = ['Magnet','SuperSneakers','2xScore','Jetpack'];
export const medinaModels=Object.freeze({house:'royal-house',gateway:'imperial-gateway',gatewayLod:'imperial-gateway-lod',facade:'carved-facade',facadeLod:'carved-facade-lod',facadeFar:'carved-facade-far',coachTeal:'imperial-coach',palm:'date-palm',palmFar:'date-palm-far',palace:'palace-cupola',minaret:'imperial-minaret',minaretFar:'imperial-minaret-far',souq:'souq-corner',terrace:'roof-terrace',court:'riad-court',kasbah:'kasbah-wall',bridge:'alley-bridge',cargo:'blue-cargo'});
export const medinaFabricMaps=Object.freeze(['T_WovenSilk_N.png','T_WovenSilk_R.png']);
const firstPlayModels=new Set(['gatewayLod','facadeLod','palmFar','coachTeal']);
const lodFamilies=[
  ['gateway','gatewayLod'],['facade','facadeLod','facadeFar'],
  ['palm','palmFar'],['minaret','minaretFar'],
];
const cylinder = (top, bottom, height, sides = 12) => new THREE.CylinderGeometry(top, bottom, height, sides);
const stoneTints = {
  clay:0xbc7046, sand:0xe9a56b, rose:0xc98165, ivory:0xf4c892, paver:0xbd9477,
  limewash:0xf4e4c9, ochre:0xc29b71, bluewash:0x557887,
};

export function medinaLayout({shadows=true,lowPower=false}={}) {
  const items = [];
  const place = (prefab, layer, x, z) => items.push({prefab, layer, pos:[x,0,z]});
  for (let block = 0; block < 6; block++) {
    const origin = block * CHUNK * districts.length;
    for (let i = 0; i < districts.length; i++) {
      const z = origin + i * CHUNK;
      place('rails', 'track', 0, z);
      place(districts[(i + block) % districts.length], 'environment', 0, z);
    }
    // Each set leaves an open lane. Side cars frame the entrance and the
    // first barrier comes after the introductory center-lane pickup stream.
    const side = block % 2 ? -20 : 20;
    place('royalTeal', 'train', 20, origin + 226);
    place('royalCrimson', 'train', -20, origin + 226);
    place('barrierJump', 'obstacle', 0, origin + 378);
    place('cargoBlue', 'train', side, origin + 456);
    place('railRamp', 'train', -side, origin + 509);
    place(side === 20 ? 'royalCrimson' : 'royalTeal', 'train', -side, origin + 576);
    place('barrierRoll', 'obstacle', side, origin + 624);
    place('crate', 'obstacle', 0, origin + 746);
  }
  return {length:CHUNK * districts.length * 6, items, startClearance:165, backBuffer:80, visualAhead:720,shadows,lowPower};
}

function zelligeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.scale(4,4);
  ctx.fillStyle = '#123f57';
  ctx.fillRect(0, 0, 128, 128);
  function star(x,y,outer,inner,color) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      const radius = i % 2 ? inner : outer;
      ctx.lineTo(x + Math.cos(angle)*radius, y + Math.sin(angle)*radius);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#d4a45f';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const x of [0, 128]) for (const y of [0, 128]) star(x,y,42,25,'#208d89');
  star(64,64,52,31,'#1d638a');
  star(64,64,25,14,'#54b4ae');
  for(const [x,y] of [[32,32],[96,32],[32,96],[96,96]]){
    star(x,y,16,9,'#eee0b8');
    star(x,y,8,4.8,'#207d99');
  }
  ctx.lineWidth=.65;
  ctx.strokeStyle='#d8bf7d';
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    ctx.beginPath();
    ctx.moveTo(64+Math.cos(a)*28,64+Math.sin(a)*28);
    ctx.lineTo(64+Math.cos(a)*47,64+Math.sin(a)*47);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function stoneTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ded6cd';
  ctx.fillRect(0,0,128,128);
  let seed=0x15e1;
  const noise=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  for(let i=0;i<1300;i++){
    const x=noise()*128,y=noise()*128,size=.5+noise()*2.4;
    ctx.fillStyle=i%4?'#5c3b2b14':'#fff9e62b';
    ctx.fillRect(x,y,size,size*.7);
  }
  for(let row=0;row<8;row++){
    const y=row*16;
    ctx.fillStyle='#6c4f3d3d';
    ctx.fillRect(0,y,128,.7);
    for(let x=row%2?8:0;x<128;x+=16)ctx.fillRect(x,y,.75,16);
    ctx.fillStyle='#fffdf346';
    ctx.fillRect(0,y+.78,128,.55);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function ornamentTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.strokeStyle='#ffe1a0';
  ctx.fillStyle='#ffe1a0';
  ctx.lineWidth=2.2;
  for(let cell=0;cell<8;cell++){
    const x=cell*64+32;
    for(const sign of [-1,1]){
      ctx.beginPath();
      ctx.moveTo(x,64);
      ctx.bezierCurveTo(x+sign*33,30,x+sign*30,12,x+sign*12,25);
      ctx.bezierCurveTo(x-sign*1,36,x+sign*5,50,x+sign*14,39);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x,64);
      ctx.bezierCurveTo(x+sign*34,90,x+sign*26,117,x+sign*10,103);
      ctx.bezierCurveTo(x-sign*2,93,x+sign*9,82,x+sign*15,96);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x,43);ctx.lineTo(x+8,64);ctx.lineTo(x,85);ctx.lineTo(x-8,64);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.arc(x,64,2.5,0,Math.PI*2);ctx.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function grainTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#c5a17f';
  ctx.fillRect(0,0,256,512);
  for(let strand=0;strand<96;strand++){
    const x=strand*2.7;
    ctx.strokeStyle=strand%3?'#65361560':'#f7d4a23d';
    ctx.lineWidth=strand%7===0?2.4:.8;
    ctx.beginPath();
    ctx.moveTo(x,0);
    ctx.bezierCurveTo(x+Math.sin(strand)*9,150,x-6,340,x+Math.cos(strand)*6,512);
    ctx.stroke();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function gravelTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#8e735c';ctx.fillRect(0,0,256,256);
  let seed=1948;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<1900;i++){
    const x=random()*256,y=random()*256,r=1+random()*3;
    const level=Math.floor(105+random()*75);
    ctx.fillStyle='rgb('+level+','+Math.floor(level*.89)+','+Math.floor(level*.76)+')';
    ctx.beginPath();
    for(let corner=0;corner<5;corner++){
      const angle=corner*Math.PI*.4,rad=r*(.7+random()*.4);
      ctx.lineTo(x+Math.cos(angle)*rad,y+Math.sin(angle)*rad);
    }
    ctx.closePath();ctx.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return map;
}

function materials(compact=false) {
  const paint = (color, roughness=.78, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
  return {
    stone:new THREE.MeshStandardMaterial({map:compact?null:stoneTexture(),vertexColors:true,roughness:.84}),
    ballast:new THREE.MeshStandardMaterial({map:gravelTexture(),roughness:1}),
    shade:paint(0x805746), iron:paint(0x28272a,.53,.22),
    trainShadow:new THREE.MeshBasicMaterial({color:0x34251d,transparent:true,opacity:.26,depthWrite:false}),
    glass:paint(0x1e414b,.12,.28), steel:paint(0xb4c4cf,.24,.66),
    brass:paint(0xf1ba59,.28,.66),
    gold:new THREE.MeshStandardMaterial({color:0xffc948,emissive:0x6b3800,emissiveIntensity:.12,roughness:.24,metalness:.68}),
    cedar:new THREE.MeshStandardMaterial({color:0x765135,map:grainTexture(),roughness:.85}),
    wood:new THREE.MeshStandardMaterial({color:0xbb8051,map:grainTexture(),roughness:.78}),
    gilt:new THREE.MeshStandardMaterial({map:ornamentTexture(),metalness:.65,roughness:.27,transparent:true,alphaTest:.3,depthWrite:false,side:THREE.DoubleSide}),
    leaf:paint(0x4b6730), leafLight:paint(0x7e963e),
    teal:paint(0x047b77,.3,.22), darkTeal:paint(0x0d4f5b,.37,.18),
    crimson:paint(0x8d1331,.33,.22), blue:paint(0x155b86,.35,.2),
    cream:paint(0xf4e3cb), red:paint(0xb82728), river:paint(0x39758d,.32,.08),
    mosaic:new THREE.MeshStandardMaterial({map:zelligeTexture(),roughness:.42}),
  };
}

function builder(materials) {
  const groups = new Map();
  const transform = new THREE.Object3D();
  function add(name, geometry, x=0, y=0, z=0, yaw=0, pitch=0, roll=0) {
    transform.position.set(x,y,z);
    transform.rotation.set(pitch,yaw,roll,'YXZ');
    transform.updateMatrix();
    geometry.applyMatrix4(transform.matrix);
    const mesh = geometry.index ? geometry.toNonIndexed() : geometry;
    if (mesh !== geometry) geometry.dispose();
    if(Object.hasOwn(stoneTints,name)){
      const tint=new THREE.Color(stoneTints[name]);
      const {position,normal,uv}=mesh.attributes;
      const colors=new Float32Array(position.count*3);
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
        const horizontal=Math.abs(normal.getY(i))>.7;
        const across=Math.abs(normal.getX(i))>.7;
        uv.setXY(i,(across?z:x)/12,(horizontal?z:y)/12);
        const shade=.88+Math.min(1,Math.max(0,y)/14)*.12;
        colors.set([tint.r*shade,tint.g*shade,tint.b*shade],i*3);
      }
      mesh.setAttribute('color',new THREE.BufferAttribute(colors,3));
      name='stone';
    }
    if(name==='ballast'){
      const {position,uv}=mesh.attributes;
      for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/11,position.getZ(i)/11);
    }
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(mesh);
  }
  function box(name,x,y,z,w,h,d,yaw=0) {
    add(name,new THREE.BoxGeometry(w,h,d),x,y,z,yaw);
  }
  function rounded(name,x,y,z,w,h,d,radius=.15) {
    add(name,new RoundedBoxGeometry(w,h,d,2,radius),x,y,z);
  }
  function line(name,points,radius=.065){
    add(name,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),Math.max(8,points.length*3),radius,5,false));
  }
  function finish() {
    const root = new THREE.Group();
    for (const [name, parts] of groups) {
      const merged = mergeGeometries(parts);
      merged.computeBoundingBox();
      const mesh=new THREE.Mesh(merged,materials[name]);
      mesh.name=name;
      root.add(mesh);
      for (const part of parts) part.dispose();
    }
    root.updateMatrixWorld(true);
    return root;
  }
  return {add,box,rounded,line,finish};
}

// Monotonic spring-to-tip profile, including shallow carved openings.
function pointed(span, spring, rise, steps=12) {
  const half = span / 2;
  const right = Array.from({length:steps+1}, (_, i) => {
    const t=i/steps;
    return new THREE.Vector2(half*(1-t*t),spring+rise*t);
  });
  return [...right, ...right.slice(0,-1).reverse().map(p=>new THREE.Vector2(-p.x,p.y))];
}

function solid(points, depth) {
  const shape = new THREE.Shape(points);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1});
}

function tiledRibbon(inner, outer, repeat) {
  const points=[], uv=[];
  for (let i=0;i<inner.length-1;i++) {
    for (const [p,t,v] of [[inner[i],i,0],[inner[i+1],i+1,0],[outer[i],i,1],
      [outer[i],i,1],[inner[i+1],i+1,0],[outer[i+1],i+1,1]]) {
      points.push(p.x,p.y,0);
      uv.push(t*repeat/(inner.length-1),v);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  return geometry;
}

function portal(b,x,z,span=67,spring=27,rise=39,roof=82) {
  const interior = pointed(span,spring,rise);
  const border = pointed(span+8,spring,rise+5);
  const rim = pointed(span+12,spring,rise+7);
  b.add('sand',solid([...rim,new THREE.Vector2(rim.at(-1).x,roof),new THREE.Vector2(rim[0].x,roof)],12),x,0,z);
  b.add('ivory',solid([...interior,...rim.toReversed()],10),x,0,z);
  b.add('mosaic',tiledRibbon(interior,border,10),x,0,z-.04);
  b.add('brass',tiledRibbon(border,rim,1),x,0,z-.05);
  for(const path of [interior,rim]){
    b.line('brass',path.map(p=>new THREE.Vector3(p.x+x,p.y,z-.23)),.17);
  }
  for(let i=1;i<rim.length-1;i++){
    const p=rim[i],tangent=rim[i+1].clone().sub(rim[i-1]).normalize();
    b.add('ivory',new RoundedBoxGeometry(.55,1.9,.7,1,.08),p.x+x,p.y,z-.33,0,0,-Math.atan2(tangent.x,tangent.y));
  }
  for(const side of [-1,1]) {
    b.box('mosaic',x+side*(span/2+2),spring/2,z-.06,4,spring,.13);
    b.box('sand',x+side*(span/2+8),roof/2,z+5,12,roof,15);
    b.box('ivory',x+side*(span/2+10),6,z+5,15,12,17);
    const pillar=x+side*(span/2+4.9);
    b.add('ivory',cylinder(.78,1.05,spring,12),pillar,spring/2,z-.85);
    for(const y of [1.4,spring-1.4]){
      b.add('brass',cylinder(1.22,1.22,.38,12),pillar,y,z-.85);
      b.box('ivory',pillar,y+(y>2?.65:-.65),z-.85,2.9,1.1,2.9);
    }
  }
  b.box('mosaic',x,roof-3,z-.08,span+27,3,.2);
  for(const side of [-1,1]){
    b.box('mosaic',x+side*(span*.38),roof*.77,z-.12,12,14,.21);
    b.box('sand',x+side*(span*.38),roof*.77-7.1,z-.21,13,.42,.45);
    for(let row=0;row<5;row++)for(let column=0;column<3;column++){
      const px=x+side*(span*.38)+(column-1)*3.4,py=roof*.75+(row-2)*2.4;
      b.line('ivory',[
        new THREE.Vector3(px,py+2.1,z-.4),new THREE.Vector3(px+1.6,py,z-.4),
        new THREE.Vector3(px,py-2.1,z-.4),new THREE.Vector3(px-1.6,py,z-.4),
        new THREE.Vector3(px,py+2.1,z-.4),
      ],.12);
    }
  }
  b.box('ivory',x,roof,z+5,span+31,2.2,17);
  for(let at=-span/2-10;at<=span/2+10;at+=5) b.box('clay',x+at,roof+2,z+4,2.9,3.5,12);
}

function tower(b,x,z,height,width,dome=false) {
  b.box('clay',x,height/2,z,width,height,width);
  for(const y of [height*.2,height*.74,height-4]) {
    b.box('sand',x,y,z,width+1.8,1.35,width+1.8);
    b.box('ivory',x,y+.85,z,width+2.5,.65,width+2.5);
  }
  for(const face of [-1,1]) {
    for(const offset of [-width*.24,width*.24]) {
      const aperture = pointed(width*.24,2.8,2.6,5);
      const window = solid([...aperture,new THREE.Vector2(aperture.at(-1).x,0),new THREE.Vector2(aperture[0].x,0)],.18);
      b.add('shade',window,x+offset,height*.77,z+face*(width/2+.05),face<0?0:Math.PI);
    }
  }
  if (dome) {
    b.add('ivory',cylinder(width*.52,width*.57,4,16),x,height+1.5,z);
    const profile=[new THREE.Vector2(0,0),new THREE.Vector2(width*.49,0)];
    for(let i=1;i<=12;i++) {
      const a=i*Math.PI/24;
      profile.push(new THREE.Vector2(width*.49*Math.cos(a)**.84,width*.7*Math.sin(a)));
    }
    b.add('teal',new THREE.LatheGeometry(profile,20),x,height+3.6,z);
    b.add('brass',cylinder(.07,.4,3.5,8),x,height+width*.7+5,z);
  } else {
    for(const sx of [-1,1]) for(const sz of [-1,1]) {
      b.box('sand',x+sx*(width*.41),height+2,z+sz*(width*.41),3,4,3);
    }
  }
}

function palm(b,x,z,height,turn) {
  const crown = new THREE.Vector3(x+2,height,z-1);
  for(let i=0;i<7;i++){
    const ratio=(i+.5)/7;
    b.add(i%2?'wood':'cedar',cylinder(1.1-ratio*.44,1.26-ratio*.47,height/7+.5,8),
      x+ratio*2,ratio*height,z-ratio,0,-.04,-.08);
  }
  for(let frond=0;frond<15;frond++) {
    const angle=turn+frond*Math.PI*2/15;
    const dir=new THREE.Vector3(Math.cos(angle),0,Math.sin(angle));
    const side=new THREE.Vector3(-dir.z,0,dir.x);
    const span=height*(frond%2?.4:.49);
    const curve=t=>crown.clone().addScaledVector(dir,t*span).add(new THREE.Vector3(0,span*(.84*t-1.18*t*t),0));
    const vertices=[],uv=[];
    for(let i=0;i<10;i++) {
      const start=i/10,end=(i+1)/10,base=curve(start),tip=curve(end);
      const half=span*.26*Math.sin(Math.PI*(start+.07));
      for(const sign of [-1,1]) {
        const edge=curve(Math.min(1,start+.14)).addScaledVector(side,sign*half);
        edge.y-=half*.5;
        for(const p of (sign<0?[base,tip,edge]:[base,edge,tip])){
          vertices.push(...p);
          uv.push(start,sign);
        }
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    b.add(frond%2?'leafLight':'leaf',g);
  }
}

function facade(b,side,z,width,height,kind) {
  const x=side*43;
  const yaw=-side*Math.PI/2;
  const tone=['sand','rose','clay'][kind%3];
  const frontage=new THREE.Shape([
    new THREE.Vector2(-width/2,0),new THREE.Vector2(width/2,0),
    new THREE.Vector2(width/2,height),new THREE.Vector2(-width/2,height),
  ]);
  const doorway=pointed(width*.38,7.1,4.1,12);
  frontage.holes.push(new THREE.Path([
    ...doorway,new THREE.Vector2(doorway.at(-1).x,0),new THREE.Vector2(doorway[0].x,0),
  ]));
  for(const off of [-.28,.28]){
    const at=off*width,wy=height*.66;
    frontage.holes.push(new THREE.Path([
      new THREE.Vector2(at-1.8,wy-2.4),new THREE.Vector2(at+1.8,wy-2.4),
      new THREE.Vector2(at+1.8,wy+2.4),new THREE.Vector2(at-1.8,wy+2.4),
    ]));
  }
  b.add(tone,new THREE.ExtrudeGeometry(frontage,{depth:14,bevelEnabled:false}),x,0,z,side*Math.PI/2);
  b.box('ivory',x+side*7,height-.5,z,15,1.25,width+.7);
  b.box('sand',x+side*7,height+1.1,z,14.5,1,width);
  b.box('shade',x+side*6,1,z,16,2,width);
  b.box('mosaic',x-side*.04,4,z,.13,2.4,width-.7);
  const reveal=pointed(width*.49,8,4.9,8);
  const opening=pointed(width*.38,7.1,4.1,8);
  b.add('ivory',solid([...reveal,...opening.toReversed()],.5),x+side*.02,0,z,yaw);
  for(const offset of [-1,1])b.box('ivory',x-side*.3,4,z+offset*width*.22,.8,8,1.25);
  b.add('cedar',solid([...opening,new THREE.Vector2(opening.at(-1).x,0),new THREE.Vector2(opening[0].x,0)],.65),x+side*1.25,0,z,yaw);
  for(let i=-2;i<=2;i++)b.box('wood',x+side*.56,3.4,z+i*width*.064,.18,6.6,.16);
  for(const off of [-.28,.28]){
    const windowZ=z+off*width, wy=height*.66;
    for(const offset of [-1,1]){
      b.box('ivory',x-side*.17,wy,windowZ+offset*2.1,.55,5.8,.55);
      b.box('ivory',x-side*.17,wy+offset*2.65,windowZ,.55,.5,4.7);
    }
    b.box('shade',x+side*1.1,wy,windowZ,.25,4.8,3.6);
    for(let k=-1;k<=1;k++)b.box('cedar',x-side*.74,wy,windowZ+k, .2,4.7,.16);
    b.box('cedar',x-side*.76,wy,windowZ,.25,.18,3.6);
    b.box('sand',x-side*.72,wy-2.75,windowZ,1.5,.65,5.3);
    if(kind%3===0){
      b.box('cedar',x-side*1.4,wy-2.6,windowZ,3.1,.35,6);
      for(let j=-3;j<=3;j++)b.box('iron',x-side*2.8,wy-1.5,windowZ+j*.8,.14,2.1,.13);
      b.box('iron',x-side*2.8,wy-.45,windowZ,.18,.18,5.3);
    }
  }
  if(kind%2) {
    b.box('iron',x-side*1.5,9,z-width*.34,1.8,.25,.3);
    b.add('brass',cylinder(.54,.73,1.55,6),x-side*2.4,8.18,z-width*.34);
    b.add('cream',cylinder(.46,.55,1.12,6),x-side*2.4,7.73,z-width*.34);
  }
}

function compactDistrict(b,name) {
  const profile=districts.indexOf(name);
  for(const side of [-1,1]){
    b.box('paver',side*57,-.16,CHUNK/2,44,.25,CHUNK);
    for(let lot=0;lot<4;lot++){
      const z=lot*45+23, x=side*(59+(lot+profile)%3*2);
      const width=28+(lot%2)*4,height=22+((lot*11+profile*9+(side>0?4:0))%19);
      const wall=['ivory','sand','rose','paver'][(lot+profile+(side>0?1:0))%4];
      const edge=x-side*width*.5;
      b.box(wall,x,height*.5,z,width,height,34);
      b.box('shade',edge,.65,z,1.6,1.3,34);
      for(const band of [11,height-1.8,height]){
        b.box('ivory',x,band,z,width+1.3,.56,35.3);
      }
      for(const localZ of [-9,0,9]){
        b.box('shade',edge-side*.24,5.3,z+localZ,.5,8.9,5.6);
        b.box(localZ===0?'darkTeal':'cedar',edge-side*.58,4.7,z+localZ,.38,7.7,4.4);
        for(let y=15;y<height-3;y+=8){
          b.box('shade',edge-side*.19,y,z+localZ,.46,5.2,4.9);
          b.box('glass',edge-side*.49,y+.12,z+localZ,.23,4.6,4.16);
          b.box('ivory',edge-side*.61,y+.1,z+localZ,.32,4.5,.22);
          if((lot+profile)%2===0){
            b.box(wall,edge-side*2,y-2.7,z+localZ,4.3,.5,6);
            b.box('iron',edge-side*4,y-1.6,z+localZ,.33,.22,5.65);
            for(const offset of [-2.5,0,2.5]) b.box('iron',edge-side*4,y-2.11,z+localZ+offset,.25,1,.2);
          }
        }
      }
      if((lot+profile)%2===0) b.box(lot%2?'crimson':'darkTeal',edge-side*2.9,9.1,z,5.9,.5,23);
      b.box('shade',x+side*3,height+2.3,z-5,15,4.4,15);
      b.box('ivory',x+side*3,height+4.65,z-5,16.2,.33,16);
    }
    palm(b,side*(42+profile%2),37+profile*5,21+profile,profile+side);
  }
  if(name==='gate')portal(b,0,imperialGatewayZ,65,25,39,82);
  if(name==='palace')tower(b,-88,143,54,16,false);
}

function rabatDistrict(b,name,agdal) {
  const profile=districts.indexOf(name);
  for(const side of [-1,1]){
    b.box(agdal?'paver':'ochre',side*59,-.18,90,46,.26,CHUNK);
    b.box(agdal?'limewash':'bluewash',side*48,.16,90,1.2,.13,CHUNK);
    for(let lot=0;lot<4;lot++){
      const index=lot+profile+(side===1?1:0);
      const z=lot*45+23+(index%3-1)*2, height=(agdal?30:17)+index%4*5;
      const edge=side*(52+(index%3)*2);
      const at=depth=>edge-side*depth;
      const width=agdal?39:36;
      const paint=agdal?(index%3===0?'ivory':'limewash'):['limewash','ochre','limewash','ivory'][index%4];
      const accent=agdal?'ivory':index%3===1?'darkTeal':'bluewash';
      // Recesses are open space between a rear wall and the front piers.
      b.box(paint,at(-11.2),height/2,z,18,height,width);
      b.box(accent,at(-.6),.9,z,3,1.8,width);
      for(const bayEdge of [-width/2+1,-6,6,width/2-1]){
        b.box(paint,edge,height/2,z+bayEdge,4.4,height,2.6);
      }
      b.box(paint,at(-.6),10,z,3.9,1.35,width);
      for(const offset of [-12,0,12]){
        const opening=z+offset;
        const door=pointed(agdal?6.6:5.5,agdal?5.8:4.3,agdal?1.1:2.5,5);
        b.add('shade',solid([new THREE.Vector2(door[0].x,0),...door,new THREE.Vector2(door.at(-1).x,0)],.12),
          at(-1.66),1,opening,-side*Math.PI/2);
        b.box(accent,at(.52),.42,opening,3.1,.64,7);
        if(!agdal&&offset===0){
          b.box('cedar',at(2.2),7.2,opening,4.9,.29,10.2);
          b.add(index%2?'crimson':'darkTeal',new THREE.BoxGeometry(5.7,.32,10.3),at(2.6),8.25,opening,0,0,-side*.17);
          b.box('brass',at(5.25),7.76,opening,.28,.25,10.2);
        }
        for(let y=13;y<height-3;y+=7.4){
          b.box(agdal?'glass':accent,at(-1.95),y+1.8,opening,.32,4.2,6.8);
          b.box(paint,at(-.5),y+4.3,opening,3.7,1.45,9.3);
          b.box(agdal?'limewash':'ochre',at(.5),y-.5,opening,2.8,.73,8.4);
          if(agdal||offset===0&&index%2===0){
            b.box(paint,at(2),y-.53,opening,4.8,.63,8.8);
            b.box(agdal?'glass':'cedar',at(4.28),y+.42,opening,.20,.26,8.5);
            for(const n of [-3.9,0,3.9])b.box('iron',at(4.28),y+.05,opening+n,.19,1.1,.17);
          }else{
            b.box('cedar',at(-1.65),y+1.65,opening,.13,.16,6.6);
            b.box('cedar',at(-1.65),y+1.73,opening,.13,3.8,.17);
          }
        }
      }
      b.box(paint,at(-10),height,z,24,1,width+1.3);
      b.box(accent,at(.46),height+.65,z,.82,1.15,width);
      b.box(paint,at(-10),height+.65,z-width/2,22,1.18,.66);
      b.box(paint,at(-10),height+.65,z+width/2,22,1.18,.66);
      if(index%2===0){
        b.box(agdal?'ivory':'ochre',at(-12),height+1.7,z-7,11,3.2,12);
        b.box(accent,at(-12),height+3.25,z-7,11.7,.26,12.9);
      }
      if(index%3===0){
        b.box(agdal?'limewash':'clay',at(5.6),.57,z+15,4.2,1.15,5.6);
        b.add('leaf',new THREE.IcosahedronGeometry(2.5,0),at(5.6),2.65,z+15);
      }
    }
    if((profile+side+1)%3!==0)palm(b,side*46,45+profile*18,21+profile,profile+side);
  }
  if(name==='gate'&&!agdal)portal(b,0,imperialGatewayZ,65,25,39,82);
  if(name==='palace'){
    for(const side of [-1,1])b.box(agdal?'limewash':'ochre',side*83,22,139,18,44,32);
    if(!agdal)tower(b,-88,119,53,13,false);
  }
}

function rabatLandmarkDistrict(b,name,kit) {
  const waterfront=name==='station', tramline=waterfront||name==='railway';
  b.box('paver',-72,-.16,90,78,.48,CHUNK);
  b.box('ivory',waterfront?43:77,-.16,90,waterfront?24:91,.48,CHUNK);
  b.box('ivory',-33,.16,90,1.2,.4,CHUNK);
  b.box('paver',32,.16,90,1.2,.4,CHUNK);
  if(tramline){
    b.box('shade',47,.08,90,14,.19,CHUNK);
    for(const x of [42.8,51.2])b.box('steel',x,.20,90,.43,.22,CHUNK);
  }
  if(waterfront){
    b.box('river',133,-4.3,90,153,.2,CHUNK);
    if(!kit.has('bouregreg-quay'))b.box('ochre',56,-4.1,90,3.1,8.2,CHUNK);
  }
  if(!kit.size){rabatDistrict(b,name,false);return;}
  for(const {model,edge,z,height} of rabatLots[name]){
    if(!height||['souk-cart','roadwork-barrier','bouregreg-quay'].includes(model)||kit.has(model))continue;
    const x=edge+Math.sign(edge)*10;
    b.box('limewash',x,height*.36,z,20,height*.72,24);
    b.box('ivory',x,height*.72,z,21,.8,25);
  }
  if(name==='gate')palm(b,40,52,21,1);
  if(name==='palace'){
    palm(b,37,47,21,0);
    palm(b,-37,157,24,3);
    for(const z of [33,50,67])b.add('ivory',cylinder(1.28,1.5,4,10),-33,2,z);
  }
}

function district(b,name,kit,staged,lowPower=false,compact=false,map='imperial') {
  if(map==='rabat-landmarks'){rabatLandmarkDistrict(b,name,kit);return;}
  if(map==='sale-tram'){
    // Stone promenade, separate tramway, raised platform and station furniture.
    b.box('paver',-77,-.17,90,90,.48,CHUNK);
    b.box('ivory',82,-.19,90,98,.5,CHUNK);
    b.box('shade',47,.08,90,14,.19,CHUNK);
    for(const x of [42.8,51.2])b.box('steel',x,.21,90,.43,.22,CHUNK);
    for(const z of [18,104]){
      b.box('iron',56,10,z,.38,20,.38);
      b.box('iron',51.5,19.8,z,9,.27,.29);
    }
    b.box('iron',47,19.8,90,.13,.13,CHUNK);
    for(const side of [-1,1]){
      const x=side<0?-35:57;
      b.box('paver',x,.35,90,4,.56,CHUNK);
      b.box('brass',x-1.4,.65,90,.25,.11,CHUNK);
      palm(b,side<0?-49:68,name==='gate'?85:96,22,side+districts.indexOf(name));
    }
    if(!kit.size){rabatDistrict(b,name,true);return;}
    for(const {model,edge,z,height} of saleLots[name]){
      if(kit.has(model)||model==='tram')continue;
      const x=edge+Math.sign(edge)*10;
      b.box('limewash',x,height*.37,z,20,height*.74,24);
      b.box('ivory',x,height*.74,z,21,.8,25);
    }
    return;
  }
  if(map!=='imperial'){rabatDistrict(b,name,map==='agdal');return;}
  if(compact){compactDistrict(b,name);return;}
  const profile=districts.indexOf(name);
  if (kit?.get('souq')?.children.length) {
    for (const side of [-1,1]) b.box('sand',side*104,-.62,CHUNK/2,109,1.18,CHUNK);
    for (const [side,z,width] of medinaDistricts[name].streets) {
      b.box('paver',side*91,.065,z,83,.18,width);
      for (const edge of [-1,1]) b.box('ivory',side*90,.165,z+edge*width/2,81,.20,.52);
    }
    return;
  }
  for(const side of [-1,1]) {
    for(let i=0;i<4;i++){
      const z=i*45+22.5;
      const height=23+((i*9+profile*7+(side+1)*4)%19);
      if(!kit?.get('facade')?.children.length&&!(name==='gate'&&side===1&&i===1&&kit?.get('house')?.children.length)){
        facade(b,side,z,44.5,height,i+profile+(side>0?1:0));
      }
    }
    if(!kit?.get('palm')?.children.length){
      palm(b,side*37,18+profile*8,24+profile*3,side+profile);
      palm(b,side*38,115+profile*6,31-profile,side*2);
    }
    if(!kit?.get('minaret')?.children.length){
      tower(b,side*(65+profile*3),83,49+profile*5,17,side>0||profile===4);
      tower(b,side*88,140,67-profile*4,13,profile===4);
    }
    if(name==='railway'){
      for(const z of [21,66,111,156]){
        b.box('paver',side*38.4,.6,z,4.6,1.15,42);
        b.box('ivory',side*36.25,1.25,z,.46,.25,42);
      }
    }
    if(name==='street'){
      for(const z of [23,68,113]){
        for(let stripe=-4;stripe<=4;stripe++){
          b.add(stripe%2?'crimson':'cream',new THREE.BoxGeometry(5.8,.24,1.45),
            side*40.1,10,z+stripe*1.45,0,0,side*.18);
        }
        b.box('wood',side*37.7,2.2,z,1.2,4.4,10.5);
      }
    }
    if(name==='station'){
      for(const z of [23,51,79,107,135]){
        b.box('sand',side*35.3,6.7,z,1.8,13.4,1.8);
        b.box('ivory',side*35.3,1.1,z,2.7,2.2,2.7);
        b.box('ivory',side*35.3,12.8,z,2.55,1.2,2.55);
      }
      b.box('darkTeal',side*40,14,79,11,1.6,125);
      b.box('mosaic',side*34.4,13.6,79,.18,1.9,125);
    }
  }
  if(name==='gate'&&!kit?.get('gateway')?.children.length)portal(b,0,staged?imperialGatewayZ:330,65,25,39,82);
  if(!staged&&name==='station'&&!kit?.get('gateway')?.children.length)portal(b,0,135,67,27,27,64);
  if(name==='palace'){
    tower(b,75,41,55,26,true);
    tower(b,-65,61,56,23,true);
  }
}

function railway(b,compact=false) {
  b.box('ballast',0,-1.1,CHUNK/2,115,2,CHUNK);
  for(const x of [-20,0,20]){
    for(let z=3;z<CHUNK;z+=6) {
      b.box(z%4===1?'wood':'cedar',x,-.02,z,15,.44,1.8);
      if(!compact||z%12===3)for(const side of [-1,1]) b.box('iron',x+side*5.7,.29,z,1.57,.22,1.58);
    }
    for(const side of [-1,1]){
      const at=x+side*5.7;
      b.box('iron',at,.16,CHUNK/2,.94,.55,CHUNK);
      b.box('steel',at,.55,CHUNK/2,.59,.34,CHUNK);
    }
  }
  for(const side of [-1,1]) {
    b.box('sand',side*36,-.07,CHUNK/2,1.2,.65,CHUNK);
    b.box('paver',side*43,.06,CHUNK/2,13,.49,CHUNK);
    for(let z=2;z<CHUNK;z+=compact?10:5)b.box('shade',side*42,.315,z,10,.06,.13);
  }
}

function rollingStock(b,body) {
  const cargo=body==='blue';
  const half=38;
  b.add('trainShadow',new THREE.PlaneGeometry(15.4,half*2),0,.015,0,0,-Math.PI/2);
  b.box('iron',0,2.8,0,15,2.15,half*2);
  b.rounded(body,0,8.1,0,15,9.2,half*2,.37);
  const roofShape=[[-7.5,12.65],[-6.8,13.55],[-5.5,14],[5.5,14],[6.8,13.55],[7.5,12.65]].map(p=>new THREE.Vector2(...p));
  b.add(cargo?'blue':'darkTeal',solid(roofShape,half*2),0,0,-half);
  for(const side of [-1,1]){
    const x=side*7.55;
    for(const y of [4.9,6.3,11.9]) b.box('brass',x,y,0,.17,.32,half*2);
    for(let z=-29;z<=29;z+=9.7) {
      b.box('brass',x,9.15,z,.23,4.05,7.05);
      b.box(cargo?'wood':'glass',x+side*.15,9.15,z,.16,3.5,6.42);
      b.add('gilt',new THREE.PlaneGeometry(8.4,2.1),x+side*.21,5.4,z,side*Math.PI/2);
      if(cargo)for(const offset of [-2,0,2])b.box('cedar',x+side*.26,9.15,z+offset,.15,3.5,.12);
    }
    for(const z of [-28,-21,21,28]){
      b.add('iron',cylinder(1.5,1.5,1.15,12),side*6.35,1.48,z,0,0,Math.PI/2);
      b.add('steel',cylinder(.61,.61,.14,8),side*7,1.48,z,0,0,Math.PI/2);
    }
  }
  for(const sign of [-1,1]) {
    const face=sign*(half+.04);
    b.box('brass',0,8.7,face,10.7,7,.12);
    b.box(cargo?'cedar':'glass',0,8.7,face+sign*.15,10.15,6.55,.18);
    if(!cargo){
      b.box('iron',0,8.7,face+sign*.27,.2,6.45,.13);
      b.box('brass',0,5.2,face+sign*.26,10.45,.24,.16);
      b.box('mosaic',0,4.43,face+sign*.24,3.8,.9,.11);
    }
    if(cargo)for(const x of [-3.75,-2.5,-1.25,0,1.25,2.5,3.75]){
      b.box('wood',x,8.7,face+sign*.26,.9,6.38,.08);
    }
    for(const x of [-5.7,5.7])b.box('cream',x,4.5,face+sign*.25,1.25,.94,.35);
    b.box('iron',0,2.8,face+sign*.4,3.5,1.8,.75);
  }
}

function barrier(b,roll) {
  const w=13.8, h=roll?4.3:5.8, top=roll?8.9:6.6, y=top-h/2;
  for(const x of [-6.2,6.2]) {
    b.box('iron',x,top/2,0,.88,top,1.28);
    b.box('steel',x,.28,0,2.05,.56,2.5);
  }
  b.box('cream',0,y,0,w,h,.72);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const left=i*1.5,right=left+.86,topShift=1.1;
      const edge=x=>side*Math.min(w/2,x);
      const points=[[edge(left),y-h/2],[edge(right),y-h/2],[edge(right+topShift),y+h/2],[edge(left+topShift),y+h/2]];
      b.add('red',solid(points.map(p=>new THREE.Vector2(...p)),.025),0,0,-.39);
    }
  }
  for(const x of [-6.35,6.35]) {
    b.add('iron',cylinder(.41,.41,.22,10),x,top-.52,-.48,0,Math.PI/2);
  }
}

function createMedallion(b) {
  b.add('gold',cylinder(3.75,3.75,1,28),0,0,0,0,Math.PI/2);
  for(const sign of [-1,1]) {
    b.add('gold',new THREE.TorusGeometry(3.27,.28,6,28),0,0,sign*.55);
    const star=Array.from({length:16},(_,i)=>{
      const angle=i*Math.PI/8, r=i%2?1.16:2.47;
      return new THREE.Vector2(r*Math.cos(angle),r*Math.sin(angle));
    });
    b.add('brass',solid(star,.11),0,0,sign*.58,sign>0?0:Math.PI);
  }
}

function makePrefab(name, mats, kit, staged,lowPower=false,compact=false,map='imperial') {
  const b=builder(mats);
  let bounds=new THREE.Box3(), surface=[];
  const setBounds=(x,y,lowZ,highZ)=>bounds.set(new THREE.Vector3(-x,0,lowZ),new THREE.Vector3(x,y,highZ));
  if(districts.includes(name))district(b,name,kit,staged,lowPower,compact,map);
  else if(name==='rails')railway(b,compact);
  else if(name==='Coin')createMedallion(b);
  else if(['royalCrimson','royalTeal','cargoBlue'].includes(name)) {
    rollingStock(b,{royalCrimson:'crimson',royalTeal:'teal',cargoBlue:'blue'}[name]);
    setBounds(7.7,14,-38,38);
    surface=[[-38,14],[38,14]];
  } else if(name==='railRamp') {
    const shape=[[-29,0],[29,0],[29,14],[-29,.1]].map(p=>new THREE.Vector2(...p));
    b.add('blue',solid(shape,14.6),7.3,0,0,-Math.PI/2);
    for(const x of [-6.8,6.8]){
      b.add('brass',new THREE.BoxGeometry(.34,.26,59.55),x,7.1,0,0,-Math.atan(13.9/58));
    }
    setBounds(7.3,14,-29,29);
    surface=[[-29,.1],[29,14]];
  } else if(name==='barrierJump'||name==='barrierRoll') {
    const roll=name==='barrierRoll';
    barrier(b,roll);
    setBounds(6.9,roll?8.9:6.6,-1.25,1.25);
  } else if(name==='crate') {
    b.box('cedar',0,4.6,0,12,9.2,10);
    for(let x=-5;x<=5;x+=2)b.box('wood',x,4.6,-5,.14,8.6,.16);
    for(const x of [-5.7,5.7])b.box('blue',x,4.6,-5.1,.6,9.2,.42);
    for(const y of [.38,8.8])b.box('blue',0,y,-5.1,12,.75,.45);
    setBounds(6,9.2,-5.32,5);
  } else throw new Error('Unknown medina prefab '+name);
  const root=b.finish();
  if((map==='sale-tram'||map==='rabat-landmarks')&&districts.includes(name)){
    if(map==='sale-tram')addSaleLandmarks(root,name,kit,lowPower);
    else addRabatLandmarks(root,name,kit,lowPower);
    root.updateMatrixWorld(true);
    return {root,bounds,surface,visualBounds:new THREE.Box3().setFromObject(root)};
  }
  const place=(id,x,z,yaw,near,far,scale=1,uniform=false)=>{
    const model=kit?.get(id);
    if(!model)return;
    const instance=model.clone(true);
    instance.position.set(x,0,z);
    instance.rotation.y=yaw;
    if (uniform) instance.scale.setScalar(scale);
    else instance.scale.y=scale;
    instance.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      mesh.userData.instanceKey=mesh.geometry.uuid+':'+mats.map(mat=>mat.uuid).join(',');
      const smallOrnament=uniform&&['souq','court','terrace'].includes(id)&&mats.every(mat=>['petal','lampAmber','flagGreen'].includes(mat.name));
      Object.assign(mesh.userData,{detailNear:smallOrnament?Math.min(near??Infinity,190):near,detailFar:far,detailZ:z});
    });
    root.add(instance);
  };
  const authoredDistrict = districts.includes(name) && kit?.get('souq')?.children.length;
  if (authoredDistrict) {
    const design = medinaDistricts[name];
    const low = lowPower || typeof window !== 'undefined' && new URLSearchParams(location.search).get('quality') === 'low';
    const placeLot = (lot, model=lot.model, near, far) => place(model,lot.x,lot.z,lot.yaw,near,far,lot.scale,true);
    for (const lot of design.fronts) {
      const near = low ? 55 : 110;
      if (lot.model === 'facade') {
        placeLot(lot,'facade',near);
        placeLot(lot,'facadeLod',300,near);
        placeLot(lot,'facadeFar',undefined,300);
      } else if (kit.get(lot.model+'Lod')) {
        placeLot(lot,lot.model,near);
        placeLot(lot,lot.model+'Lod',290,near);
        placeLot(lot,lot.model+'Far',undefined,290);
      } else {
        placeLot(lot);
      }
    }
    for (const lot of design.middle) placeLot(lot);
    for (const lot of name==='palace'?design.towers.slice(0,1):[]) {
      placeLot(lot,'minaret',170);
      placeLot(lot,'minaretFar',undefined,170);
    }
    for (const [x,z,scale] of design.palms) {
      place('palm',x,z,x*.31,190,undefined,scale,true);
      place('palmFar',x,z,x*.31,undefined,190,scale,true);
    }
    if (name==='gate') {
      place('gateway',0,imperialGatewayZ,Math.PI,160,undefined);
      place('gatewayLod',0,imperialGatewayZ,Math.PI,undefined,160);
      place('palace',75,490,Math.PI+.12,undefined,undefined,1.26);
      for (const lot of medinaDistantLots.filter(lot=>lot.model!=='minaretFar')) placeLot(lot);
    }
  } else if(districts.includes(name)&&kit?.get('facade')?.children.length){
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const hero=name==='gate'&&side===1&&i===1;
      const z=i*45+22.5,yaw=-side*(Math.PI/2+(i%2?.10:-.04)),scale=1+((i+districts.indexOf(name))%3)*.045;
      if(hero)place('house',side*47.5,z,yaw,undefined,undefined);
      else {
        const near=lowPower||typeof window!=='undefined'&&new URLSearchParams(location.search).get('quality')==='low'?45:90;
        place('facade',side*47.5,z,yaw,near,undefined,scale);
        place('facadeLod',side*47.5,z,yaw,280,near,scale);
        place('facadeFar',side*47.5,z,yaw,undefined,280,scale);
      }
    }
  }else if(name==='gate'){
    place('house',47.5,67.5,-Math.PI/2-.12);
  }
  if(!authoredDistrict&&name==='gate'&&kit?.get('gateway')){
    const z=staged?imperialGatewayZ:330;
    place('gateway',0,z,Math.PI,160,undefined);
    place('gatewayLod',0,z,Math.PI,undefined,160);
    place('palace',66,490,Math.PI,undefined,undefined,1.45);
    place('palace',-70,610,Math.PI,undefined,undefined,1.22);
  }
  if(!staged&&!authoredDistrict&&name==='station'&&kit?.get('gateway')){
    place('gateway',0,135,Math.PI,160,undefined,.82);
    place('gatewayLod',0,135,Math.PI,undefined,160,.82);
  }
  if(!authoredDistrict&&districts.includes(name)&&kit?.get('palm')?.children.length){
    const profile=districts.indexOf(name);
    for(const side of [-1,1]){
      for(const [z,yaw,scale] of [[18+profile*8,side*.8+profile,.85+profile*.05],[115+profile*6,side*1.7,1.03-profile*.025]]){
        place('palm',side*(z<100?36.8:37.5),z,yaw,220,undefined,scale);
        place('palmFar',side*(z<100?36.8:37.5),z,yaw,undefined,220,scale);
      }
    }
  }
  if(!authoredDistrict&&districts.includes(name)&&kit?.get('minaret')?.children.length){
    const profile=districts.indexOf(name);
    for(const side of [-1,1]){
      for(const [x,z,yaw,scale] of [[side*(66+profile*3),83+profile*6,side*Math.PI/2,.78+profile*.065],...(profile%2===0?[[side*88,148,Math.PI,1.12-profile*.04]]:[])]){
        place('minaret',x,z,yaw,180,undefined,scale);
        place('minaretFar',x,z,yaw,undefined,180,scale);
      }
    }
  }
  if(['royalTeal','royalCrimson','cargoBlue'].includes(name)){
    const model = {royalTeal:'coachTeal',royalCrimson:'coachCrimson',cargoBlue:'cargo'}[name];
    const coach=kit?.get(model);
    if(coach?.children.length){
      for(const mesh of [...root.children]){mesh.geometry.dispose();root.remove(mesh);}
      place(model,0,0,Math.PI);
    }
    root.updateMatrixWorld(true);
  }
  root.updateMatrixWorld(true);
  return {root,bounds,surface,visualBounds:new THREE.Box3().setFromObject(root)};
}

export class SubwayMedinaAssets {
  constructor(shared,loader=new GLTFLoader(),{lowPower=false,compact=false,map='imperial'}={}) {
    this.shared=shared;
    this.loader=loader;
    this.lowPower=lowPower;
    this.compact=compact;
    this.map=map;
    this.kit=new Map();
    this.fabricMaps={};
    this.officialCoin=null;
    this.mats=materials(compact);
    this.mats.leaf.side=this.mats.leafLight.side=THREE.DoubleSide;
    // The tile ribbon is visible from the approaching (+Z) chase camera.
    this.mats.mosaic.side=THREE.DoubleSide;
    this.cache=new Map();
    this.missing=[];
    this.transfers=new AbortController();
  }
  prefab(name) {
    if(sharedPowers.includes(name))return this.shared.prefab(name);
    if(name==='Coin'&&this.officialCoin)return {root:this.officialCoin.root.clone(true)};
    if(!this.cache.has(name)){
      const kit=this.staged?new Map(this.kit):this.kit;
      if(this.staged)for(const family of lodFamilies){
        const available=family.find(id=>kit.has(id));
        if(available)for(const id of family)if(!kit.has(id))kit.set(id,kit.get(available));
      }
      this.cache.set(name,makePrefab(name,this.mats,kit,this.staged,this.lowPower,this.compact,this.map));
    }
    return this.cache.get(name);
  }
  async loadModels(entries,{base,fallback,progress=()=>{},concurrency=4}) {
    let complete=0;
    const deadline=performance.now()+95000;
    const signal=this.transfers.signal;
    const loadModel=async([id,file,integrity])=>{
      const url=base+'/'+file+'.glb';
      try{
        let model;
        if(fallback||integrity){
          const remaining=Math.floor(deadline-performance.now());
          if(remaining<=0)throw Error('Scenery download budget expired');
          const timeout=AbortSignal.timeout(remaining);
          const response=await fetch(url,{signal:AbortSignal.any([signal,timeout]),integrity});
          if(!response.ok)throw Error('HTTP '+response.status);
          model=await this.loader.parseAsync(await response.arrayBuffer(),base+'/');
        }else model=await this.loader.loadAsync(url);
        if(integrity&&(!model.scene.getObjectByName('Near')||!model.scene.getObjectByName('Far')))throw Error('Missing scenery LOD');
        this.kit.set(id,model.scene);
      }catch(error){
        if(!fallback)throw error;
        if(!signal.aborted){
          this.missing.push(file);
          console.warn('Medina scenery fallback',url,error.message);
        }
      }finally{if(!signal.aborted)progress(++complete,entries.length);}
    };
    if(fallback){
      // Limit concurrent transfers so large GLBs do not all stall together on a
      // cold connection. Keep one overall budget for the launcher's ready gate.
      let next=0;
      this.pendingModels=Promise.all(Array.from({length:concurrency},async()=>{
        while(next<entries.length&&!signal.aborted)await loadModel(entries[next++]);
      }));
    }else this.pendingModels=Promise.all(entries.map(loadModel));
    await this.pendingModels;
  }
  finishModels(){
    const sharedMaterials=new Map(),discardedTextures=new Set();
    for(const [id,root] of this.kit)if(id!=='coachCrimson')root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const source=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      const canonical=source.map(material=>{
        const existing=sharedMaterials.get(material.name);
        if(!existing){sharedMaterials.set(material.name,material);return material;}
        if(existing!==material){
          for(const value of Object.values(material))if(value?.isTexture)discardedTextures.add(value);
          material.dispose();
        }
        return existing;
      });
      mesh.material=canonical.length===1?canonical[0]:canonical;
    });
    const sharedStoneMaps=new Map();
    for (const material of sharedMaterials.values()) {
      for (const [slot,texture] of Object.entries(material)) {
        if (!texture?.isTexture || !/^T_Sandstone_/.test(texture.name)) continue;
        const key=[texture.name,texture.colorSpace,texture.wrapS,texture.wrapT].join(':');
        const existing=sharedStoneMaps.get(key);
        if (!existing) sharedStoneMaps.set(key,texture);
        else if (existing!==texture) {
          material[slot]=existing;
          discardedTextures.add(texture);
        }
      }
    }
    const usedTextures=new Set();
    for(const material of sharedMaterials.values())for(const value of Object.values(material))if(value?.isTexture)usedTextures.add(value);
    const usedImages=new Set([...usedTextures].map(texture=>texture.source.data));
    for(const texture of discardedTextures)if(!usedTextures.has(texture)){
      texture.dispose();
      if(!usedImages.has(texture.source.data))texture.source.data?.close?.();
    }
    const crimson=this.kit.has('coachCrimson')?null:this.kit.get('coachTeal')?.clone(true);
    crimson?.traverse(mesh=>{
      if(mesh.isMesh&&mesh.material.name==='coachPaint'){
        mesh.material=mesh.material.clone();mesh.material.color.set(0xae1930);
      }
    });
    if(crimson)this.kit.set('coachCrimson',crimson);
  }
  async preload(items,{base='assets/medina',fallback=false,progress=()=>{},staged=false}={}) {
    const sale=this.map==='sale-tram', rabat=this.map==='rabat-landmarks';
    const pack=sale?saleCatalog:rabat?rabatCatalog:null;
    this.staged=staged&&!pack;
    // The compact tier uses authored procedural shells for trains and
    // scenery, so only the actual runner and game assets need downloading.
    const entries=this.compact?[]:Object.entries(medinaModels);
    this.deferred=this.staged?entries.filter(([id])=>!firstPlayModels.has(id)):[];
    if(pack){
      const models=Object.entries(pack).map(([id,asset])=>{
        const digest=Uint8Array.from(asset.sha256.match(/../g),hex=>parseInt(hex,16));
        return [id,asset.file.slice(0,-4),'sha256-'+btoa(String.fromCharCode(...digest))];
      });
      await this.loadModels(models,{base:'assets/'+this.map,fallback,progress,concurrency:3});
      // The side-line tram is scenery. Use the game's authored, collision-
      // matched passenger coach for playable trains on the standard tier.
      if(!this.lowPower&&!this.transfers.signal.aborted){
        await this.loadModels([['coachTeal',medinaModels.coachTeal]],{base,fallback,progress});
      }
    }else await this.loadModels(this.staged?entries.filter(([id])=>firstPlayModels.has(id)):entries,{base,fallback,progress});
    if(this.transfers.signal.aborted)return;
    this.finishModels();
    if(fallback){
      try{
        const gltf=await this.loader.loadAsync('../subway-runner/assets/coin-ten.glb');
        const root=gltf.scene;root.updateMatrixWorld(true);
        const bounds=new THREE.Box3().setFromObject(root),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
        const scale=7.5/Math.max(size.x,size.y,size.z);
        root.scale.setScalar(scale);root.position.set(-center.x*scale,-center.y*scale,-center.z*scale);root.updateMatrixWorld(true);
        this.officialCoin={root};
      }catch(error){
        this.missing.push('coin-ten.glb');
        console.warn('Official Medina coin unavailable',error);
      }
    }
    const textures=new THREE.TextureLoader();
    if(typeof window!=='undefined'&&!this.compact&&!pack){
      const textureRequests=medinaFabricMaps.map(file=>textures.loadAsync(base+'/materials/'+file));
      const [normal,roughness]=fallback
        ? (await Promise.allSettled(textureRequests)).map(result=>result.value)
        : await Promise.all(textureRequests);
      if(normal&&roughness){
        normal.colorSpace=roughness.colorSpace=THREE.NoColorSpace;
        this.fabricMaps={normal,roughness};
      }else{
        normal?.dispose();roughness?.dispose();
        this.missing.push('woven-silk');
      }
    }
    this.shared.total=sharedPowers.length;
    await Promise.all(sharedPowers.map(name=>this.shared.prefab(name)));
    for(const name of new Set(items.map(item=>item.prefab)))this.prefab(name);
  }
  async loadDeferred(base){
    await this.loadModels(this.deferred,{base,fallback:true,concurrency:2});
    if(!this.transfers.signal.aborted)this.finishModels();
  }
  applyDeferred(world){
    const previous=this.cache;
    const changed=[...districts,'royalTeal','royalCrimson','cargoBlue'];
    this.cache=new Map(previous);
    for(const name of changed)this.cache.delete(name);
    // Authored meshes share GLB geometry. Only generated fallback parts are
    // owned by the replaced prefab.
    const discard=cache=>{
      for(const name of changed)cache.get(name)?.root.traverse(mesh=>{
        if(mesh.isMesh&&!mesh.userData.instanceKey)mesh.geometry.dispose();
      });
    };
    try{world.replaceVisuals(name=>this.prefab(name));}
    catch(error){discard(this.cache);this.cache=previous;throw error;}
    discard(previous);
  }
  diagnostics(){
    return {officialCoinLoaded:!!this.officialCoin,models:[...this.kit].map(([id,root])=>{
      let meshes=0,triangles=0;
      root.traverse(node=>{
        if(!node.isMesh)return;
        meshes++;
        triangles+=(node.geometry.index?.count??node.geometry.attributes.position.count)/3;
      });
      return {id,meshes,triangles};
    })};
  }
  async dispose() {
    this.transfers.abort();
    await this.pendingModels?.catch(()=>{});
    const geometries=new Set(),materials=new Set(Object.values(this.mats)),textures=new Set(Object.values(this.fabricMaps));
    const roots=[...this.kit.values(),this.officialCoin?.root,...[...this.cache.values()].map(asset=>asset.root)].filter(Boolean);
    for(const root of roots)root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      geometries.add(mesh.geometry);
      for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material])materials.add(mat);
    });
    for(const mat of materials){
      for(const value of Object.values(mat))if(value?.isTexture)textures.add(value);
      mat.dispose();
    }
    for(const geometry of geometries)geometry.dispose();
    for(const texture of textures)texture.dispose();
    this.kit.clear();
    this.cache.clear();
    this.officialCoin=null;
    await this.shared.dispose();
  }
}

export function medinaLights(graded=false,compact=false) {
  const rig=new THREE.Group();
  const sunlight=new THREE.DirectionalLight(graded?0xffefd9:0xffd0a2,compact?2.45:graded?2.15:2.2);
  sunlight.position.set(-55,36,-32);
  sunlight.target.position.set(0,0,38);
  sunlight.castShadow=true;
  sunlight.shadow.mapSize.set(1024,1024);
  Object.assign(sunlight.shadow.camera,{left:-60,right:60,top:95,bottom:-65,near:.5,far:245});
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.bias=-.00015;
  sunlight.shadow.normalBias=.09;
  sunlight.shadow.radius=2;
  const facadeSpots=[-1,1].map(side=>{
    const spot=new THREE.SpotLight(graded?0xffdfc8:0xffc58a,graded?1000:850,155,.72,.72,2);
    spot.position.set(side*78,34,8);
    spot.target.position.set(side*45,11,56);
    return spot;
  });
  const hemisphere=new THREE.HemisphereLight(graded?0xd9eaff:0xffdfc0,compact?0xc19a75:graded?0x46534f:0x92745f,compact?1.35:graded?.76:.62);
  const coolFill=graded?new THREE.DirectionalLight(0xa6cde8,.38):null;
  if(coolFill){coolFill.position.set(55,24,32);coolFill.target.position.set(0,8,35);}
  rig.add(hemisphere,sunlight,sunlight.target,...(!compact&&coolFill?[coolFill,coolFill.target]:[]),...(!compact?[...facadeSpots,...facadeSpots.map(spot=>spot.target)]:[]));
  return rig;
}

export function medinaEnvironment(renderer) {
  const sky=new Sky();
  sky.scale.setScalar(450000);
  const uniforms=sky.material.uniforms;
  uniforms.turbidity.value=3.2;
  uniforms.rayleigh.value=1.2;
  uniforms.mieCoefficient.value=.004;
  uniforms.mieDirectionalG.value=.78;
  uniforms.sunPosition.value.copy(new THREE.Vector3(-55,36,-70).normalize());
  const environmentScene=new THREE.Scene();
  environmentScene.add(sky);
  const generator=new THREE.PMREMGenerator(renderer);
  const target=generator.fromScene(environmentScene,.035,.1,500000);
  generator.dispose();
  sky.geometry.dispose();
  sky.material.dispose();
  return target;
}
