import * as T from 'three';
import {ACTION,actionIndex} from './catch-action.js';
import {cueCatchSound} from './catch-sound.js';

const palette={shoot:0xffb845,shield:0x51efff,parry:0x7dffff,block:0x61dcef,boost:0xffc338,token:0xffd153,roof:0x75ffd2,
 'hand-hit':0xff6943,grab:0xff6943,collision:0xffbd81,caught:0xf97960,miss:0xffb845,cover:0xffd694};
const colors=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,new T.Color(v)]));
const RED=new T.Color(0xff3c20),GOLD=new T.Color(0xffa21d),CYAN=new T.Color(0x62edff);

// One particle draw, one instanced ripple draw and one instanced telegraph
// draw. No runtime creation, transparency sorting per particle or shadow pass.
export function createActionEffects(scene,audio,seat,camera,actors){
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const cap=144,position=new Float32Array(cap*3),rgb=new Float32Array(cap*3),data=new Float32Array(cap*3);
 const particles=Array.from({length:cap},()=>({life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,mode:0,duration:0,r:0,g:0,b:0}));
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(position,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('tint',new T.BufferAttribute(rgb,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('fx',new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
 uniforms:{scale:{value:Math.min(devicePixelRatio||1,1.5)}},
 vertexShader:`attribute vec3 tint; attribute vec3 fx; varying vec3 c; varying vec3 v; uniform float scale;
 void main(){c=tint;v=fx;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
 gl_PointSize=fx.x>.001?clamp(fx.y*scale*108./max(1.,-p.z),1.,48.):0.;}`,
 fragmentShader:`varying vec3 c; varying vec3 v;
 void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float a=1.-smoothstep(.15,1.,r);
 if(v.z>1.5){a=max(0.,1.-abs(p.x)*2.5)*max(0.,1.-abs(p.y));}
 else if(v.z>.5){a=max(0.,1.-(abs(p.x)+abs(p.y)))*.75+max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y))* .5;}
 gl_FragColor=vec4(mix(c,vec3(1.),.38*a),a*v.x*.88);}`});
 const stars=new T.Points(geometry,material);stars.frustumCulled=false;stars.name='Action sparks';scene.add(stars);

 const rippleMat=new T.MeshBasicMaterial({transparent:true,opacity:.65,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,vertexColors:false});
 const ripple=new T.InstancedMesh(new T.RingGeometry(.86,1,28).rotateX(-Math.PI/2),rippleMat,8);
 ripple.name='Shockwave rings';ripple.frustumCulled=false;scene.add(ripple);
 const waves=Array.from({length:8},()=>({at:-1000,x:0,z:0,color:CYAN,duration:450,radius:1}));
 const warningMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:`varying vec2 v;varying vec3 c;void main(){v=uv;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v; varying vec3 c; void main(){float side=smoothstep(.36,.48,abs(v.x-.5));float edge=smoothstep(.36,.48,abs(v.y-.5));float stripes=step(.78,fract(v.y*12.+abs(v.x-.5)*2.));gl_FragColor=vec4(c,max(max(side*.7,edge*.55),.12+stripes*.14));}`});
 const warning=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),warningMat,4);
 warning.name='Locked glove and tram warning lanes';warning.frustumCulled=false;scene.add(warning);
 // Seed instanceColor before warm-up, or the shader would be compiled without it.
 const matrix=new T.Matrix4(),color=new T.Color();
 for(let i=0;i<8;i++){ripple.setMatrixAt(i,matrix);ripple.setColorAt(i,CYAN);if(i<4){warning.setMatrixAt(i,matrix);warning.setColorAt(i,RED)}}
 ripple.count=warning.count=1;
 const shell=new T.Mesh(new T.IcosahedronGeometry(1,2),new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:`varying float v;varying vec3 p;void main(){vec4 q=modelViewMatrix*vec4(position,1.);p=position;v=1.-abs(dot(normalize(normalMatrix*normal),normalize(-q.xyz)));gl_Position=projectionMatrix*q;}`,
 fragmentShader:`varying float v;varying vec3 p;void main(){vec2 q=abs(fract(p.xy*6.)-.5);float cell=smoothstep(.41,.5,max(q.x,q.y));gl_FragColor=vec4(.18,.94,1.,.045+.15*cell+.72*pow(v,2.));}`}));
 const shells=[shell,shell.clone(),shell.clone()];for(const mesh of shells){mesh.scale.set(.8,1.12,.8);scene.add(mesh)}
 let cursor=0,waveCursor=0,round=null,seen=0,lastDistance=0,lastTrail=0,noticeAt=-1000,noticeText='';
 const burst=(x,y,z,kind,num,at)=>{
  const tint=colors[kind]||GOLD;
  for(let i=0;i<(reduce?Math.ceil(num*.45):num);i++){
   const p=particles[cursor++%cap],angle=(i+cursor)*2.399963,force=.8+(i%7)*.6;
   p.x=x;p.y=y;p.z=z;p.vx=Math.cos(angle)*force;p.vy=.8+(i%6)*.65;p.vz=Math.sin(angle)*force;
   p.duration=p.life=.32+(i%5)*.095;p.size=.65+(i%4)*.20;p.mode=kind==='boost'?2:kind==='collision'?0:1;
   p.r=tint.r;p.g=tint.g;p.b=tint.b;
  }
  if(kind==='parry'||kind==='shield'||kind==='block'||kind==='roof'||kind==='collision'||kind==='hand-hit'){
   const w=waves[waveCursor++%waves.length];w.x=x;w.z=z;w.at=at;w.color=tint;w.duration=kind==='parry'?550:380;w.radius=kind==='parry'?2.8:1.5;
  }
 };
 function clear(){
  for(const p of particles)p.life=0;for(const w of waves)w.at=-10000;
  stars.visible=ripple.visible=warning.visible=false;for(const mesh of shells)mesh.visible=false;
 }
 return {
  hide:clear,
  update(g,ref,distance,dt){
   if(round!==g){round=g;seen=0;lastDistance=distance;lastTrail=0;noticeAt=-1000;clear()}
   const t=g.elapsed,own=g.members[seat],travel=distance-lastDistance;lastDistance=distance;
   for(const e of g.events){
    if(e.id<=seen)continue;seen=e.id;
    if(t-e.at>350)continue;
    const p=g.members[e.seat],root=actors[e.seat]?.root;
    if(!root||!palette[e.type])continue;
    const num=e.type==='shoot'?12:e.type==='parry'?36:e.type==='boost'?24:e.type==='token'?9:e.type==='shield'?18:20;
    burst(root.position.x,root.position.y+.65,root.position.z,e.type,num,t);
    if((e.type==='parry'||e.type==='block'||e.type==='roof')&&(e.seat===seat||seat===0&&e.type!=='roof')){
     noticeText=e.type==='parry'?'صدّ مثالي!':'درع ناجح!';if(e.type==='roof')noticeText='+20 طاقة · فوق الطرام';
     noticeAt=t;cueCatchSound(audio,e.type==='roof'?'coin':'shield',560,.19,'sine',1080);
    }
   }
   if(t-lastTrail>=50){
    lastTrail=t;
    for(let i=1;i<4;i++){
     const p=g.members[i],root=actors[i].root;
     if(p.boost>t&&root.visible)burst(root.position.x,root.position.y+.15,root.position.z+.35,'boost',4,t);
    }
   }
   let live=0;
   for(let i=0;i<cap;i++){
    const p=particles[i],at=i*3;
    if(p.life>0){
     p.life=Math.max(0,p.life-dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt+travel;p.vy-=5*dt;
     position[at]=p.x;position[at+1]=p.y;position[at+2]=p.z;rgb[at]=p.r;rgb[at+1]=p.g;rgb[at+2]=p.b;live++;
    }
    data[at]=p.life/p.duration||0;data[at+1]=p.size;data[at+2]=p.mode;
   }
   stars.visible=live>0;
   if(live){geometry.attributes.position.needsUpdate=geometry.attributes.tint.needsUpdate=geometry.attributes.fx.needsUpdate=true}
   let count=0;
   for(const w of waves){
    w.z+=travel;const u=(t-w.at)/w.duration;if(u<0||u>=1)continue;
    const scale=.25+u*w.radius;
    matrix.makeScale(scale,1,scale).setPosition(w.x,.075,w.z);
    ripple.setMatrixAt(count,matrix);ripple.setColorAt(count++,color.copy(w.color).multiplyScalar((1-u)*1.35));
   }
   ripple.count=count;ripple.visible=count>0;if(count){ripple.instanceMatrix.needsUpdate=ripple.instanceColor.needsUpdate=true}
   count=0;
   const h=g.hands[0];
   if(h&&h.reach>0&&t%90<dt*1000&&actors[0].root.visible)
    burst(h.x,.85,ref-h.reach,'shoot',3,t);
   let danger=0;
   if(h){
    const r=h.range,age=t-h.bornAt;
    matrix.makeScale(1.38,1,r).setPosition(h.x,.079,ref-r/2);
    warning.setMatrixAt(count,matrix);warning.setColorAt(count++,h.locked?RED:GOLD);
    if(seat&&Math.abs(own.x-h.x)<.85&&own.gap<=r+.2)danger=h.x<own.x-.25?-1:h.x>own.x+.25?1:2;
   }
   const index=actionIndex(distance);
   for(let n=Math.max(0,index-1);n<=index+2&&count<4;n++)for(const o of g.track[n].obstacles){
    if(!o.moving)continue;
    const z=distance-o.distance;if(z< -20||z>5)continue;
    matrix.makeScale(1.9,1,Math.min(9,-z+10)).setPosition(o.lane*2.25,.078,z+5);
    warning.setMatrixAt(count,matrix);warning.setColorAt(count++,GOLD);
    if(seat&&own.lane===o.lane&&z<0&&z>-12&&!danger)danger=3;
   }
   warning.count=count;warning.visible=count>0;if(count){warning.instanceMatrix.needsUpdate=warning.instanceColor.needsUpdate=true}
   for(let i=1;i<4;i++){
    const mesh=shells[i-1],p=g.members[i],root=actors[i].root;
    mesh.visible=i!==seat&&root.visible&&p.shield>t;
    if(mesh.visible){mesh.position.copy(root.position);mesh.position.y+=.95}
   }
   // Keep this bounded state available for the DOM overlay, no generated frames.
   hud.danger=danger;hud.notice=t-noticeAt<1100?noticeText:'';
  }
 };
 // hoisted via closure below
}
const hud={danger:0,notice:''};
export function actionHUD(seat){
 const meter=document.createElement('section');meter.id='catch-action-hud';
 meter.innerHTML='<div class="catch-energy"><span></span><i><b></b></i><strong></strong></div><div class="catch-alert" hidden></div>';
 document.body.append(meter);meter.hidden=true;
 const row=meter.querySelector('.catch-energy'),label=row.querySelector('span'),bar=row.querySelector('b'),value=row.querySelector('strong'),alert=meter.querySelector('.catch-alert');
 const buttons=document.querySelector('#kasbah footer').children;
 let prev='',oldEnergy=-1,oldGuard=-1;
 return (g,active)=>{
  if(meter.hidden===active)meter.hidden=!active;
  if(!active)return;
  const p=g.members[seat],energy=Math.floor(p.energy);
  if(seat){
   if(energy!==oldEnergy){bar.style.transform='scaleX('+energy/100+')';value.textContent=energy;oldEnergy=energy}
   if(p.guard!==oldGuard){label.textContent='طاقة · '+(p.guard===2?'♥ ♥':p.guard===1?'♥ ·':'· ·');oldGuard=p.guard}
   for(let i=0;i<2;i++){
    const b=buttons[i];if(!b)continue;
    const cost=i?ACTION.dashCost:ACTION.shieldCost,remaining=p[(i?'boost':'shield')+'Ready']>g.elapsed;
    const disabled=p.caught||remaining||p.energy<cost;
    if(b.disabled!==disabled)b.disabled=disabled;
   }
  }else{
   let caught=0;for(let i=1;i<4;i++)if(g.members[i].caught)caught++;
   if(oldGuard!==caught){oldGuard=caught;label.textContent='شدّ جوج باش تربح';value.textContent=caught+'/2';bar.style.transform='scaleX('+caught/2+')'}
  }
  const text=hud.notice||(hud.danger===3?'! طرام جاي · بدّل الخط أو نقز':hud.danger?'! القبضة جاية · درع / تفادى':'');
  if(text!==prev){prev=text;alert.textContent=text;alert.hidden=!text}
 };
}
