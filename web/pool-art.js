// Draw the fixed scene once. The cue, aim geometry and balls all use table units.
import {TABLE,POCKETS} from './pool-engine.js';
import {trace} from './pool-controls.js';
const {w,h,r,pocket}=TABLE;
const TAU=Math.PI*2;
const brass=['#662807','#ffc654','#fff7b6','#b9510b','#ffcc5c','#6b320e'];
function gradient(g,...colors){
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
function rect(c,x,y,width,height,radius,fill,edge,weight=1){
  c.beginPath();c.roundRect(x,y,width,height,radius);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=weight;c.strokeStyle=edge;c.stroke()}
}
function disc(c,x,y,size,fill,edge,weight=1){
  c.beginPath();c.arc(x,y,size,0,TAU);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=weight;c.strokeStyle=edge;c.stroke()}
}
function rosette(c,x,y,size,ink){
  c.save();c.translate(x,y);c.scale(size,size);c.strokeStyle=ink;c.lineWidth=.018;
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);c.beginPath();c.moveTo(0,-1);c.lineTo(.27,-.49);c.lineTo(0,-.24);c.lineTo(-.27,-.49);c.closePath();c.stroke();
    c.strokeRect(-.61,-.61,1.22,1.22);
  }
  c.restore();
}
function grain(c,wood){
  const tile=document.createElement('canvas');tile.width=256;tile.height=128;
  const t=tile.getContext('2d'),data=t.createImageData(256,128);
  let seed=117;
  for(let j=0;j<128;j++)for(let i=0;i<256;i++){
    seed=Math.imul(seed,1664525)+1013904223|0;
    const line=wood?Math.sin(.86*j+2*Math.sin(i*TAU/128)+Math.sin(j*.25+i*TAU/256)):0;
    const k=(j*256+i)*4;
    data.data[k]=data.data[k+1]=data.data[k+2]=seed>0?255:0;
    data.data[k+3]=wood?16+line*11:(seed>>>27)*.64;
  }
  t.putImageData(data,0,0);return c.createPattern(tile,'repeat');
}
export function paintTable(c){
  c.save();c.translate(50,50);
  const gold=gradient(c.createLinearGradient(0,0,w,180),...brass,...brass);
  const wood=gradient(c.createLinearGradient(0,0,0,h),'#bd692c','#552203','#7a320e','#421706','#a74917');
  rect(c,-46,-39,w+92,h+88,39,'#2b0d03',gold,2);
  rect(c,-46,-46,w+92,h+87,38,wood,gold,4);
  rect(c,-44,-44,w+88,h+82,35,grain(c,true),'#ffdb8c',1.4);
  rect(c,-39,-39,w+78,h+75,30,'#0000','#381301',2);
  rect(c,-23,-23,w+46,h+46,18,'#062219',gold,3);
  for(const x of [0,500,1000])for(const y of [0,h]){
    rect(c,x-37,y-43,74,81,18,gold,'#592600',2);
    rect(c,x-33,y-39,66,73,16,'#ffc86040','#ffeb9b',1);
  }
  const cloth=gradient(c.createRadialGradient(490,175,30,490,210,580),'#10895d','#08734f','#004830');
  c.fillStyle=cloth;c.fillRect(0,0,w,h);
  c.fillStyle=grain(c,false);c.fillRect(0,0,w,h);
  for(let x=25;x<w;x+=50)for(let y=25;y<h;y+=50)rosette(c,x,y,16,'#adffd818');
  rosette(c,500,250,97,'#fdd67946');rosette(c,500,250,42,'#fdd67940');
  function rail(x,y,angle,length){
    c.save();c.translate(x,y);c.rotate(angle);
    const inlay=gradient(c.createLinearGradient(0,-45,0,-21),...brass);
    rect(c,30,-45,length-60,24,6,gradient(c.createLinearGradient(0,-45,0,-22),'#833312','#f18932','#99451d','#762308','#421405','#a85019'),inlay,1.3);
    // Split the rail at each pocket. Engrave leaf-shaped arabesques in the lacquer.
    c.save();c.beginPath();c.rect(32,-43,length-64,19);c.clip();
    for(let k=0;k<23;k++){
      c.strokeStyle=k%2?'#310c064f':'#ffca6845';c.lineWidth=.7;c.beginPath();
      for(let x=30;x<=length-30;x+=4)c.lineTo(x,-44+k+1.8*Math.sin(x*.06+k*.53)+Math.cos(x*.12+k));
      c.stroke();
    }
    c.restore();
    for(const x of [48,length-48,250]){
      c.save();c.translate(x,-33);c.strokeStyle=inlay;c.lineWidth=1.2;
      for(const sign of [-1,1]){
        c.beginPath();c.moveTo(sign*5,0);c.bezierCurveTo(sign*16,-11,sign*28,7,sign*49,0);
        c.bezierCurveTo(sign*27,11,sign*24,-7,sign*5,0);c.stroke();
      }
      c.rotate(Math.PI/4);rect(c,-8,-8,16,16,1,'#03402c','#ffe29b',1.6);
      disc(c,0,0,4.5,gradient(c.createRadialGradient(-1,-2,.1,0,0,5),'#fff','#39ffac','#005436'),'#f5cb68',1);
      c.restore();
    }
    c.beginPath();c.moveTo(18,-19);c.lineTo(length-18,-19);c.lineTo(length-31,0);c.lineTo(31,0);c.closePath();
    c.fillStyle=gradient(c.createLinearGradient(0,-19,0,0),'#04221a','#13916a','#015036','#001e17');
    c.shadowColor='#001b14';c.shadowBlur=10;c.shadowOffsetY=4;c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
    c.lineWidth=1.3;c.strokeStyle='#e2fff22f';c.stroke();
    for(let i=1;i<=3;i++){
      const u=length*i/4;
      if(i===2)continue;
      else{c.save();c.translate(u,-31);c.rotate(Math.PI/4);rect(c,-3,-3,6,6,1,'#ffefb4','#a55808');c.restore()}
    }
    c.restore();
  }
  for(const x of [0,500]){rail(x,0,0,500);rail(x+500,h,Math.PI,500)}
  rail(0,h,-Math.PI/2,h);rail(w,0,Math.PI/2,h);
  for(const {x,y} of POCKETS){
    c.save();c.translate(x,y);
    c.shadowColor='#ff9f2a';c.shadowBlur=9;disc(c,0,0,pocket+7,gradient(c.createLinearGradient(0,-33,0,33),...brass),'#ffeb90',1);c.restore();
    disc(c,x,y,pocket+5,gradient(c.createLinearGradient(x,y-27,x,y+27),'#fde195','#39210a','#091c12','#eab263'));
    disc(c,x,y,pocket+1,gradient(c.createRadialGradient(x,y-8,11,x,y,27),'#020202','#0e0704','#4a2610'),'#090604',2);
  }
  c.restore();
}
const paints={white:['#fffef5','#fff7d6','#97866b'],red:['#ff7360','#ef0f13','#6c0100'],black:['#53636b','#171825','#020105'],yellow:['#ffef73','#ffb300','#953200']};
const sprites=new Map();
function sphere(color){
  if(sprites.has(color))return sprites.get(color);
  const tile=document.createElement('canvas');tile.width=tile.height=100;
  const c=tile.getContext('2d');c.translate(50,50);
  disc(c,0,0,48,gradient(c.createRadialGradient(-15,-23,1,0,0,48),...paints[color]),'#14090888',1);
  c.beginPath();c.arc(0,0,45,.25,2.35);c.lineWidth=2;c.strokeStyle='#ffb76099';c.stroke();
  if(color==='black'){
    disc(c,0,0,25,'#fff4d7');c.fillStyle='#100c0a';c.font='bold 44px Arial';c.textAlign='center';c.fillText('8',0,16);
  }
  disc(c,-19,-30,8,'#ffffffbf');disc(c,-5,-34,3,'#fff9');disc(c,33,-7,4,'#ffffff57');
  sprites.set(color,tile);return tile;
}
const rolling=new WeakMap();
export function drawBalls(c,balls,tilt,motion=true){
  for(const b of balls)if(b.active){
    const x=b.x,y=b.y;
    disc(c,x+3,y+4,r+2,gradient(c.createRadialGradient(x+3,y+4,4,x+3,y+4,r+2),'#00130eee','#00110b00'));
  }
  for(const b of balls)if(b.active){
    const height=tilt?29:25;
    c.drawImage(sphere(b.color),b.x-12.5,b.y-height+11,25,height);
    // Rotate the surface glint with distance travelled while room reflections stay fixed.
    if(motion&&Math.hypot(b.vx,b.vy)>4){
      const prior=rolling.get(b)||{x:b.x,y:b.y,phase:0};
      const phase=prior.phase+Math.hypot(b.x-prior.x,b.y-prior.y)/r;
      rolling.set(b,{x:b.x,y:b.y,phase});
      const angle=Math.atan2(b.vy,b.vx);
      c.save();c.translate(b.x,b.y);c.rotate(angle);
      c.beginPath();c.ellipse(8*Math.sin(phase),0,.6+Math.abs(Math.cos(phase))*1.8,6,0,0,TAU);
      c.fillStyle='#fff5bf5a';c.fill();c.restore();
    }
  }
}
export function sinkBall(c,event,p,t){
  const size=25*(1-t*t);
  const x=event.x+(p.x-event.x)*t,y=event.y+(p.y-event.y)*t;
  c.save();
  c.globalAlpha=1-t*t;
  c.drawImage(sphere(event.color),x-size/2,y-size/2,size,size);
  c.beginPath();c.arc(p.x,p.y,24+t*12,0,2*Math.PI);
  c.strokeStyle='#ffdd7b';c.lineWidth=2;c.stroke();c.restore();
}
export function drawCue(c,x,y,angle,pull){
  c.save();c.translate(x,y);c.rotate(angle);c.translate(-r-3-pull,0);
  c.shadowBlur=6;c.shadowOffsetY=5;c.shadowColor='#000b';
  c.beginPath();c.moveTo(0,-2.6);c.lineTo(-320,-7);c.lineTo(-320,7);c.lineTo(0,2.6);c.closePath();
  c.fillStyle=gradient(c.createLinearGradient(0,-5,0,5),'#532705','#fff5c9','#ecaf61','#491706');c.fill();c.clip();c.shadowBlur=0;c.shadowOffsetY=0;
  c.fillStyle=gradient(c.createLinearGradient(0,-7,0,7),'#4e1608','#de8142','#9d3b10','#501808');c.fillRect(-315,-7,245,14);
  for(const [at,len] of [[-315,126],[-162,21],[-9,6]])c.fillStyle='#19131e',c.fillRect(at,-8,len,16);
  c.fillStyle=gradient(c.createLinearGradient(0,-7,0,7),...brass);
  for(const at of [-290,-270,-265,-220,-211,-194,-168,-159,-150,-15])c.fillRect(at,-7,4,14);
  for(const x of [-253,-233,-178,-130,-115,-100]){
    c.save();c.translate(x,0);c.rotate(Math.PI/4);rect(c,-3,-3,6,6,0,'#06523b','#ffe789',1.2);c.restore();
  }
  c.fillStyle='#79bdd1';c.fillRect(-3,-4,3,8);
  c.restore();
}
export function targetLine(c,hit,ghostX,ghostY,balls){
  const dx=(hit.x-ghostX)/(2*r),dy=(hit.y-ghostY)/(2*r);
  const {end}=trace(balls,hit,Math.atan2(dy,dx));
  const d=Math.min(Math.hypot(hit.x-end.x,hit.y-end.y),160);
  c.strokeStyle='#fff9c6cf';c.lineWidth=2;c.beginPath();c.moveTo(hit.x,hit.y);c.lineTo(hit.x+d*dx,hit.y+d*dy);c.stroke();
}
