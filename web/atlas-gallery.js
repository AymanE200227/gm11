import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Pack the carved gallery, lanterns and zellige into one reusable sRGB texture.
function galleryMap(low){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=low?256:512;
  const c=canvas.getContext('2d');c.scale(canvas.width/512,canvas.height/512);
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  function star(x,y,r,color){
    c.beginPath();
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,t=i%2?r*.57:r;
      c.lineTo(x+t*Math.cos(angle),y+t*Math.sin(angle));
    }
    c.closePath();c.fillStyle=color;c.fill();
  }
  rect('#432139',0,0,512,512);
  for(let y=0;y<512;y+=32)for(let x=0;x<512;x+=32){
    star(x,y,20,'#9c7147');star(x,y,17,'#124642');star(x,y,7,'#e8b65c');
  }
  for(const [inset,color] of [[0,'#270e13'],[5,'#f4bd5b'],[11,'#723220'],[20,'#d28a39'],[26,'#310e1e'],[33,'#132337']]){
    const x=44+inset;
    c.beginPath();c.moveTo(x,512);c.lineTo(x,254);
    c.bezierCurveTo(x-40,155,112,94+inset,256,28+inset);
    c.bezierCurveTo(400,94+inset,552-x,155,512-x,254);
    c.lineTo(512-x,512);c.closePath();c.fillStyle=color;c.fill();
  }
  c.save();c.clip();
  const sky=c.createLinearGradient(0,50,0,415);
  sky.addColorStop(0,'#0c1534');sky.addColorStop(.6,'#5c3666');sky.addColorStop(1,'#d07335');
  rect(sky,0,0,512,512);
  for(let i=1;i<46;i++)star(i*137%512,60+i*89%240,i%3+1,'#fff5b0');
  for(let i=0;i<15;i++){
    const x=i*36,y=286+i*47%80;
    rect('#1a192e',x,y,40,260);
    for(let w=0;w<3;w++)rect('#ffbd6c',x+5+w*10,y+11,4,9);
  }
  rect('#25192a',171,218,45,180);rect('#41222d',166,213,55,11);
  rect('#332134',181,174,25,40);star(194,163,10,'#ffdf73');
  for(let n=0;n<3;n++)rect('#ffdd79',176+n*13,238,6,21);
  for(const x of [121,368]){
    const g=c.createRadialGradient(x,207,2,x,207,85);
    g.addColorStop(0,'#ffc141');g.addColorStop(1,'#fd5e0800');
    rect(g,x-85,122,170,170);rect('#c48136',x-2,0,4,195);
    rect('#70370d',x-15,182,30,51);rect('#fff6aa',x-10,186,20,42);
    star(x,182,17,'#eebb58');star(x,233,13,'#d79b3a');
  }
  c.restore();
  for(const y of [8,398,472])rect('#d8a752',0,y,512,6);
  for(let x=0;x<512;x+=42){star(x,438,23,'#edb659');star(x,438,19,'#06514e')}
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function dressRing(scene,fighters,low){
  const bays=new THREE.InstancedMesh(new THREE.PlaneGeometry(3.55,4.85),
    new THREE.MeshBasicMaterial({map:galleryMap(low),toneMapped:false}),8);
  const d=new THREE.Object3D();
  for(let i=0;i<8;i++){
    const a=(i-3.5)*.377;
    d.position.set(Math.sin(a)*8.94,2.43,-Math.cos(a)*8.94);
    d.rotation.y=-a;d.updateMatrix();bays.setMatrixAt(i,d.matrix);
  }
  scene.add(bays);
  const gold=new THREE.MeshStandardMaterial({color:0xf6b742,metalness:.54,roughness:.32});
  const pieces=[];
  for(const [r,y] of [[.305,1.07],[.308,1.02],[.269,1.85],[.243,1.96],[.391,.68]]){
    pieces.push(new THREE.TorusGeometry(r,.018,5,18).rotateX(Math.PI/2).translate(0,y,0));
  }
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)pieces.push(new THREE.OctahedronGeometry(.033).translate(.14*side,1.16+i*.08,.31));
    pieces.push(new THREE.BoxGeometry(.042,.39,.028).rotateZ(side*.46).translate(.115*side,1.37,.312));
    pieces.push(new THREE.TorusGeometry(.095,.015,4,10).rotateY(Math.PI/2).translate(.235*side,1.81,0));
  }
  const plate=mergeGeometries(pieces.map(g=>g.index?g.toNonIndexed():g));
  pieces.forEach(p=>p.dispose());
  for(const f of fighters)f.body.add(new THREE.Mesh(plate,gold));
  const rim=new THREE.DirectionalLight(0xffb753,1.7);rim.position.set(0,5,-5);scene.add(rim);
}
