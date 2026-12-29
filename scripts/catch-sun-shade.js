import * as T from 'three';

// Baked directional palm silhouettes, not a costly screen-space shadow pass.
// Anchors come from the same authored palm sockets as the scenery.
export function createSunShade(scene,anchors,wrap){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
 const c=canvas.getContext('2d');
 c.fillStyle='#33263b';c.strokeStyle='#33263b';c.lineCap='round';c.lineJoin='round';
 c.globalAlpha=.92;c.lineWidth=7;c.beginPath();c.moveTo(12,21);c.quadraticCurveTo(52,60,106,104);c.stroke();
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4+.24,len=48+(i%3)*9,dx=Math.cos(a),dy=Math.sin(a),sx=-dy,sy=dx;
  c.beginPath();c.moveTo(106,104);c.quadraticCurveTo(106+dx*len*.55+sx*12,104+dy*len*.55+sy*12,106+dx*len,104+dy*len);c.lineWidth=5;c.stroke();
  for(let k=1;k<8;k++){
   const u=k/9,x=106+dx*len*u+sx*12*4*u*(1-u),y=104+dy*len*u+sy*12*4*u*(1-u),w=12*Math.sin(u*Math.PI)+3;
   for(const side of [-1,1]){
    c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*13+sx*w*side,y+dy*13+sy*w*side);c.lineTo(x+dx*5,y+dy*5);c.closePath();c.fill();
   }
  }
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.34,toneMapped:false});
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat,anchors.length);
 mesh.frustumCulled=false;mesh.name='Baked afternoon palm shadows';scene.add(mesh);
 const m=new T.Matrix4();
 return (distance,cameraZ)=>{
  let n=0;
  for(const anchor of anchors){
   const z=wrap(anchor+distance);
   if(z<-44||z>cameraZ+6)continue;
   m.makeScale(8.0,1,6.7).setPosition(-1.35,.057,z+1.25);
   mesh.setMatrixAt(n++,m);
  }
  mesh.count=n;mesh.visible=n>0;if(n)mesh.instanceMatrix.needsUpdate=true;
 };
}
