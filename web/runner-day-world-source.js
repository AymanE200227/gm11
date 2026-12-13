import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {CHASE} from './chase-simulation.js';
export const LANE_SPACING=CHASE.lane;
const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3();
const unitBox=new THREE.BoxGeometry(1,1,1);
function atlasPlane(column,row) {
  const geometry=new THREE.PlaneGeometry(1,1),uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(column+uv.getX(i))*.5,(1-row+uv.getY(i))*.5);
  return geometry;
}
function batch(scene,geometry,material,count) {
  const mesh=new THREE.InstancedMesh(geometry,material,count);mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);return mesh;
}
function instance(mesh,index,x,y,z,w,h,d,angle=0,color) {
  position.set(x,y,z);scale.set(w,h,d);rotation.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,angle);
  matrix.compose(position,rotation,scale);mesh.setMatrixAt(index,matrix);if(color)mesh.setColorAt(index,color);
}
// Merge reusable vehicle parts to one draw call, with actual depth rather than a facade texture.
export function createChaseProps() {
  const cache=new Map(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.18});
  function geometry(kind) {
    if(cache.has(kind))return cache.get(kind);
    const pieces=[];
    const part=(x,y,z,w,h,d,color,rounded=false,angle=0)=>{
      let geo=rounded?new RoundedBoxGeometry(w,h,d,1,.11):new THREE.BoxGeometry(w,h,d);
      if(geo.index){const raw=geo;geo=geo.toNonIndexed();raw.dispose();}
      geo.rotateZ(angle);geo.translate(x,y,z);
      const c=new THREE.Color(color),colors=new Float32Array(geo.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3){colors[i]=c.r;colors[i+1]=c.g;colors[i+2]=c.b;}
      geo.setAttribute('color',new THREE.BufferAttribute(colors,3));pieces.push(geo);
    };
    if(kind==='train') {
      part(0,1.7,0,1.72,2.5,7,0x116f70,true);part(0,2.93,0,1.68,.16,6.8,0xf1dfb5,true);
      part(0,.52,0,1.5,.35,6.8,0x263b42);part(0,1.4,3.45,1.6,1.35,.45,0xe9ddbb,true);
      part(0,2.23,3.56,1.35,.8,.1,0x173946,true);part(0,1.62,3.75,1.45,.12,.09,0xe3ad4a);
      part(0,.78,3.68,1.6,.22,.22,0x172c35,true);
      for(const side of [-1,1]) {
        part(side*.57,1.2,3.71,.2,.2,.08,0xffefad,true);
        for(let n=0;n<5;n++){const z=-2.7+n*1.18;part(side*.868,2.22,z,.04,.78,.85,0x163943);part(side*.895,1.71,z,.04,.055,.95,0xe9bd63);part(side*.9,2.65,z,.055,.055,.98,0xe4d7b0);}
        for(const z of [-2.3,2.3])part(side*.73,.31,z,.24,.57,.92,0x182c32,true);
      }
      part(0,3.12,-.8,.85,.22,1.2,0xa7b8ab,true);part(0,3.14,1.3,.75,.18,.9,0x2b5556,true);
    } else if(kind==='crate') {
      part(0,.45,0,1.75,.9,.65,0xb74238,true);
      for(const x of [-.55,0,.55])part(x,.46,.345,.18,.72,.025,0xffe0a0,false,-.45);
      for(const x of [-.65,.65])part(x,.95,0,.08,.13,.45,0xc59346);
    } else {
      for(const side of [-1,1]){part(side*.89,1,0,.12,2,.24,0xe1ac4d);part(side*.89,.1,0,.32,.18,.5,0x33474b);}
      part(0,1.82,0,1.9,.58,.38,0xac3544,true);
      for(const x of [-.65,-.2,.25,.7])part(x,1.83,.205,.14,.44,.025,0xffdfa6,false,-.45);
    }
    const merged=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());cache.set(kind,merged);return merged;
  }
  return {create(kind){const group=new THREE.Group();group.add(new THREE.Mesh(geometry(kind),material));return group;}};
}
export async function createRunnerWorld(scene,materials,{quality='auto'}={}) {
  const image=new Image();image.src='assets/city-atlas.png';await image.decode();
  const resolution=quality==='low'?512:1024,canvas=document.createElement('canvas');canvas.width=canvas.height=resolution;
  canvas.getContext('2d').drawImage(image,0,0,resolution,resolution);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const atlas=new THREE.MeshStandardMaterial({map:texture,roughness:.85}),painted=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85});
  const bodies=batch(scene,unitBox,painted,120),stone=batch(scene,unitBox,materials.ivory,450);
  const windows=batch(scene,atlasPlane(0,0),atlas,100),doors=batch(scene,atlasPlane(1,0),atlas,40);
  const pavingGeometry=atlasPlane(1,1);pavingGeometry.rotateX(-Math.PI/2);
  const paving=batch(scene,pavingGeometry,atlas,48),dark=batch(scene,unitBox,materials.dark,400);
  const gold=batch(scene,unitBox,materials.gold,550),leaves=batch(scene,new THREE.ConeGeometry(.68,2.7,4),materials.teal,32);
  const arches=batch(scene,new THREE.TorusGeometry(.63,.12,5,14,Math.PI),materials.ivory,40);
  const colors=['#efe0bf','#cb7460','#41a3a0','#d4b583'].map(c=>new THREE.Color(c));
  const rails=batch(scene,unitBox,materials.rail,6);
  for(let lane=-1;lane<=1;lane++)for(let side=0;side<2;side++)instance(rails,(lane+1)*2+side,lane*LANE_SPACING+(side?.52:-.52),.065,-52,.085,.13,150);
  rails.instanceMatrix.needsUpdate=true;
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(24,160),materials.stone);ground.rotation.x=-Math.PI/2;ground.position.set(0,-.14,-55);scene.add(ground);
  function update(distance) {
    let b=0,s=0,w=0,d=0,g=0,k=0,a=0,l=0;
    for(let n=0;n<16;n++)for(const side of [-1,1]) {
      const z=18-((n*8-distance%128+256)%128),height=5+(n%4)*1.1,x=side*6.8,front=side*4.6;
      instance(bodies,b++,x,height/2,z,4.4,height,7.5,0,colors[n%4]);
      instance(stone,s++,x,height+.13,z,4.6,.26,7.7);instance(stone,s++,front,height+.45,z,.2,.65,7.7);
      for(const end of [-1,1])instance(stone,s++,x,height+.45,z+end*3.7,4.6,.65,.18);
      instance(stone,s++,side*4.4,.2,z,.5,.4,7.75);
      instance(bodies,b++,side*4.28,1.42,z+2.3,.48,2.85,1.5,0,colors[2]);
      instance(doors,d++,side*4.02,1.31,z+2.3,1.22,2.6,1,side>0?-Math.PI/2:Math.PI/2);
      instance(arches,a++,side*3.99,2.15,z+2.3,1,1,1,side>0?-Math.PI/2:Math.PI/2);
      for(const offset of [-1.9,.25])for(let floor=0;floor<(height>7?2:1);floor++) {
        const y=3.35+floor*2.55,zz=z+offset;
        instance(dark,k++,side*4.5,y,zz,.2,1.65,1.25);
        instance(windows,w++,side*4.36,y,zz,1.1,1.5,1,side>0?-Math.PI/2:Math.PI/2);
        instance(stone,s++,side*4.14,y-.85,zz,.85,.16,1.55);instance(gold,g++,side*3.8,y-.49,zz,.065,.065,1.5);
        for(const q of [-1,0,1])instance(gold,g++,side*3.8,y-.64,zz+q*.64,.06,.4,.045);
        instance(stone,s++,side*4.13,y+.9,zz,.85,.16,1.55);
      }
      if(n%2===0){instance(bodies,b++,side*4.03,2.67,z+2.3,1.25,.12,2,0,colors[(n+1)%4]);instance(gold,g++,side*3.52,1.35,z+3.1,.065,2.7,.065);}
      instance(stone,s++,side*3.9,.07,z,1.05,.26,8);
      if(n%4===0&&quality!=='low') {
        instance(dark,k++,side*3.8,2,z-2.4,.14,4,.14);
        for(let f=0;f<4;f++){position.set(side*3.8,4.05,z-2.4);scale.set(.65,.85,.32);rotation.setFromEuler(new THREE.Euler(1.1,f*Math.PI/2,.2));matrix.compose(position,rotation,scale);leaves.setMatrixAt(l++,matrix);}
      }
      instance(gold,g++,side*4.1,2.6,z-3,.45,.07,.07);instance(gold,g++,side*3.85,2.3,z-3,.22,.45,.22);
      instance(dark,k++,x,height+.7,z,.7,1.1,.8);
    }
    for(let n=0;n<64;n++){const z=14-((n*2-distance%128+256)%128);for(let lane=-1;lane<=1;lane++)instance(dark,k++,lane*LANE_SPACING,-.015,z,1.5,.12,.24);}
    for(let n=0;n<24;n++)for(const side of [-1,1])instance(paving,n*2+(side>0?1:0),side*3.9,.205,14-((n*5.5-distance%132+264)%132),1.02,1,5.5);
    bodies.count=b;stone.count=s;windows.count=w;doors.count=d;gold.count=g;dark.count=k;arches.count=a;leaves.count=l;
    for(const mesh of [bodies,stone,windows,doors,paving,dark,gold,arches,leaves])mesh.instanceMatrix.needsUpdate=true;
    bodies.instanceColor.needsUpdate=true;
  }
  update(0);return {update,texture};
}
