// Shared collision contact policy. Feet that sweep down through a solid top
// land on it; touching that top is never a frontal impact. Visual IK is separate.
export function runnerContact(p,previousY,position,obstacle,spec,elapsed,laneSpacing,previousPosition=position){
  const dx=Math.abs(p.x-obstacle.lane*laneSpacing),dz=position-obstacle.distance;
  if(Math.abs(dz)>spec.depth/2+.26||dx>spec.width/2+.24)return null;
  if(obstacle.kind==='ramp'){
    const height=Math.max(0,Math.min(1,(dz+spec.depth/2)/spec.depth))*spec.height;
    const previousHeight=Math.max(0,Math.min(1,(previousPosition-obstacle.distance+spec.depth/2)/spec.depth))*spec.height;
    return p.y>=height-.04||previousY>=previousHeight-.04?{support:height}:{collision:{...obstacle,kind:'crate'}};
  }
  if(!spec.bottom){
    if(p.vy<=0&&previousY>=spec.height-.04&&p.y<=spec.height+.04)return {support:spec.height};
    if(p.y>=spec.height-.04)return null;
  }
  if(spec.bottom&&p.y>=spec.height+.03)return null;
  const top=p.y+(elapsed<p.slideUntil?1.32:p.character==='moroccan-red'?1.84:1.8);
  if(spec.bottom&&top<spec.bottom)return null;
  return {collision:{...obstacle,glancing:dx>spec.width/2-.15&&Math.abs(p.x-p.lane*laneSpacing)>.1}};
}

export function confineRunner(p,laneSpacing){
  p.lane=Math.max(-1,Math.min(1,p.lane));
  p.fromX=Math.max(-laneSpacing,Math.min(laneSpacing,p.fromX));
  p.x=Math.max(-laneSpacing,Math.min(laneSpacing,p.x));
}
