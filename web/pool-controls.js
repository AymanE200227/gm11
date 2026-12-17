import {TABLE,POCKETS} from './pool-engine.js';
const {w,h,r}=TABLE;
const turned=()=>matchMedia('(orientation:portrait)').matches;
export function pointAt(e,element){
  const box=element.getBoundingClientRect();
  const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
  return turned()?{x:y,y:1-x}:{x,y};
}
export function unproject(p,tilt){
  const x=p.x-.5,y=p.y-.5;
  const v=tilt?y/(.79+.26*y):y;
  return {x:w/2+1100*(tilt?x*(1-.26*v)/.86:x),y:h/2+600*v};
}
export function projectPoint({x,y},tilt){
  const u=(x-w/2)/1100,v=(y-h/2)/600,k=1-.26*v;
  return {x:.5+(tilt?.86*u/k:u),y:.5+(tilt?.79*v/k:v)};
}
function rayDistance(x,y,dx,dy){
  return Math.min(dx>0?(w-r-x)/dx:dx<0?(r-x)/dx:Infinity,dy>0?(h-r-y)/dy:dy<0?(r-y)/dy:Infinity);
}
// A moving centre hits another ball at 2r, a cushion at r and a pocket at its mouth.
export function trace(balls,c,angle){
  const dx=Math.cos(angle),dy=Math.sin(angle);
  let d=rayDistance(c.x,c.y,dx,dy),hit=null;
  for(const b of balls){
    if(!b.active||b.id===c.id)continue;
    const x=b.x-c.x,y=b.y-c.y,t=x*dx+y*dy;
    const disc=4*r*r-(x*dy-y*dx)**2;
    if(t<0||disc<0)continue;
    const dist=Math.max(0,t-Math.sqrt(disc));
    if(dist<d){d=dist;hit=b;}
  }
  for(const p of POCKETS){
    const x=p.x-c.x,y=p.y-c.y,t=x*dx+y*dy;
    const disc=TABLE.pocket**2-(x*dy-y*dx)**2;
    if(t<=0||disc<0)continue;
    const dist=t-Math.sqrt(disc);
    if(dist<d){d=Math.max(0,dist);hit=null}
  }
  const end={x:c.x+d*dx,y:c.y+d*dy};
  return {end,hit};
}
export function gesture(p,c,angle,inHand,tolerance){
  const dx=p.x-c.x,dy=p.y-c.y,ux=Math.cos(angle),uy=Math.sin(angle);
  const behind=-(dx*ux+dy*uy),offset=Math.abs(dx*uy-dy*ux);
  if(!c.active||inHand&&Math.hypot(dx,dy)<tolerance)return 'place';
  if(behind>r&&behind<=342&&offset<tolerance)return 'pull';
  // A cue against the rail can also be pulled along its sight line from in front.
  if(behind<-r&&behind>-170&&offset<tolerance*.65&&rayDistance(c.x,c.y,-ux,-uy)<135)return 'extension';
  return 'aim';
}
