import * as T from 'three';

// Fixed far layer for the north-facing chase camera. One painted elevation and
// one instanced staircase, beyond the last playable obstacle at z = -57.
export function kasbahHorizon(scene){
 const canvas=document.createElement('canvas');
 canvas.width=1536;canvas.height=512;
 const c=canvas.getContext('2d');
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 function arch(x,y,r,color){
  c.beginPath();c.moveTo(x-r,y);c.lineTo(x-r,y-r);
  c.bezierCurveTo(x-1.25*r,y-1.7*r,x-.68*r,y-2.3*r,x,y-2.55*r);
  c.bezierCurveTo(x+.68*r,y-2.3*r,x+1.25*r,y-1.7*r,x+r,y-r);
  c.lineTo(x+r,y);c.closePath();c.fillStyle=color;c.fill();
 }
 function rampart(x,y,width,shade){
  const plaster=c.createLinearGradient(0,y,0,512);
  plaster.addColorStop(0,shade);plaster.addColorStop(1,'#996249');
  rect(x,y,width,512-y,plaster);
  for(let a=x;a<x+width-12;a+=24){
   rect(a,y-18,14,19,shade);rect(a+2,y-22,10,5,shade);
   rect(a+11,y-18,3,18,'#88583880');
   rect(a+4,y-12,3,6,'#6e4337');
  }
  rect(x,y+4,width,5,'#84473490');rect(x,y,width,4,'#ffd59c');
  rect(x+width-12,y+9,12,512-y,'#66352448');
  for(let a=x+16;a<x+width-10;a+=36)rect(a,y+28,5,15,'#713e32');
  for(let k=0;k<8;k++)rect(x,y+55+24*k,width,1,'#ab704660');
 }
 rampart(0,196,1536,'#dfa16a');
 for(const x of [337,555,878,1096]){
  rampart(x,141,104,'#f2b77d');
  arch(x+49,263,14,'#975436');arch(x+49,262,10,'#593532');
 }
 rampart(659,166,219,'#efbb86');
 for(const [r,color] of [[80,'#ad6d46'],[75,'#ffda97'],[66,'#d79353'],[61,'#fff0ca'],[53,'#8d4834'],[48,'#382e36']])
  arch(768,390,r,color);
 rect(762,350,12,39,'#714636');
 // Paint distance haze once so the dark doorway stays legible at 70 m.
 c.globalCompositeOperation='source-atop';
 rect(0,0,1536,512,'#ffe4dd4a');
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 const wall=new T.Mesh(new T.PlaneGeometry(25.2,8.4),new T.MeshBasicMaterial({map,alphaTest:.5,toneMapped:false,fog:false}));
 wall.position.set(0,4.2,-70);wall.name='Kasbah ramparts';scene.add(wall);
 const stairs=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial({fog:false}),14);
 const m=new T.Matrix4();
 for(let i=0;i<14;i++){
  const height=(i+1)*.15;
  stairs.setMatrixAt(i,m.makeScale(6.8,height,.87).setPosition(0,height/2,-58.43-i*.86));
  stairs.setColorAt(i,new T.Color(i%5===4?0xb88770:0xd5ab92));
 }
 stairs.name='Distant approach';scene.add(stairs);
}
