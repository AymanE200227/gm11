import * as T from 'three';

// The 7.2 m road has a 1.48 m rail gauge centered at x = 2.45 m.
export function paving(adaptive=false,action=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const c=canvas.getContext('2d');
 let seed=713;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 c.fillStyle=action?'#795b4c':'#665049';c.fillRect(0,0,1024,1024);
 function stone(x,y,w,h,light){
  const v=light+random()*(adaptive?6:10);
  c.fillStyle='hsl('+(13+random()*13)+' 22% '+v+'%)';
  c.beginPath();c.roundRect(x+.45,y+.45,w-.9,h-.9,1.6);c.fill();
  c.fillStyle='#ffe1b745';c.fillRect(x+2,y,w-4,1.4);
 }
 for(let j=0;j<32;j++)for(let i=-1;i<16;i++)stone(64*i+32*(j%2),32*j,64,32,action?48:adaptive?41:38);
 for(const x of [56,368,656,968])for(let j=0;j<16;j++)stone(x-10,j*64,20,64,action?64:adaptive?60:67);
 const pixels=c.getImageData(0,0,1024,1024);
 for(let i=0;i<pixels.data.length;i+=4){
  const n=(random()+random()-1)*(action?3:adaptive?5:26);
  for(let k=0;k<3;k++)pixels.data[i+k]+=n;
 }
 c.putImageData(pixels,0,0);
 for(const x of [755,966]){
  for(const [offset,width,color] of [[-10,20,'#76584a'],[-7,14,'#443632'],[-6,5,'#c4b4a2'],[2,3,'#e3cdb2']]){
   c.fillStyle=color;c.fillRect(x+offset,0,width,1024);
  }
 }
 // Soft baked edge occlusion along the bases of the arcades.
 const shade=c.createLinearGradient(0,0,1024,0);
 for(const t of [0,.16,.84,1])shade.addColorStop(t,t===0||t===1?'#25162a73':'#25162a00');
 c.fillStyle=shade;c.fillRect(0,0,1024,1024);
 const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;
 map.colorSpace=T.SRGBColorSpace;map.repeat.set(1,16);map.anisotropy=4;return map;
}

export function sky(scene){
 const c=document.createElement('canvas');c.width=4;c.height=512;
 const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512);
 g.addColorStop(0,'#25a8ea');g.addColorStop(.23,'#76c8f0');g.addColorStop(.41,'#ffe5c5');
 ctx.fillStyle=g;ctx.fillRect(0,0,4,512);
 scene.background=new T.CanvasTexture(c);scene.background.colorSpace=T.SRGBColorSpace;
 scene.fog=new T.Fog(0xffe4dd,28,100);
 for(const l of scene.children){
  if(l.isPointLight)l.intensity=0;
  if(l.isHemisphereLight){l.color.set(0xd5eaff);l.groundColor.set(0xe0ac90);l.intensity=1.83}
  if(l.isDirectionalLight){
   const main=l.castShadow||l.position.x<0;
   l.color.set(main?'#ffe0b6':'#fff3dd');
   l.intensity=main?3.25:1.18;
   if(main){l.position.set(-7,12,-7);l.shadow.normalBias=.024;l.shadow.bias=-.0005}
  }
 }
}

// A single linear texture carries crevice AO (R) and surface roughness (G).
// Both maps share the road's scrolling transform. No per-frame texture upload.
export function stoneMaterial(map,enhanced){
 const material=new T.MeshStandardMaterial({map,roughness:.94});
 if(!enhanced)return material;
 const size=512,canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='rgb(125,252,0)';ctx.fillRect(0,0,size,size);
 function tile(x,y,w,h,r){
  ctx.fillStyle='rgb(207,245,0)';ctx.fillRect(x,y,w,h);
  ctx.fillStyle='rgb(250,'+r+',0)';ctx.fillRect(x+1,y+1,w-2,h-2);
 }
 for(let row=0;row<32;row++)for(let col=-1;col<16;col++)
  tile(32*col+16*(row%2),16*row,32,16,193+((row*37+col*13+43)%38));
 for(const x of [28,184,328,484])for(let j=0;j<16;j++)tile(x-5,j*32,10,32,206);
 for(const x of [377,483]){
  ctx.fillStyle='rgb(153,202,0)';ctx.fillRect(x-5,0,10,size);
  ctx.fillStyle='rgb(245,91,0)';ctx.fillRect(x-3,0,3,size);
 }
 const mask=new T.CanvasTexture(canvas);
 mask.wrapS=mask.wrapT=T.RepeatWrapping;
 mask.anisotropy=2;mask.matrixAutoUpdate=false;mask.matrix=map.matrix;
 material.roughness=1;material.aoMap=mask;material.roughnessMap=mask;
 return material;
}
