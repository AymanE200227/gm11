// Original native units/tuning; gameplay rules below are independently implemented.
// This local practice game never sends account, economy or multiplayer commands.
export const SUBWAY_TUNING=Object.freeze({laneWidth:20,laneDuration:.27,gravity:-200,jumpHeight:20,rollDuration:.6,colliderHeight:9,initialSpeed:110,targetSpeed:220,speedIncreaseTime:179,skipHolesLookahead:4,surfaceUpSpeed:75,footRadius:1.6,roofContactTolerance:.75});
export const SUBWAY_MAGNET_RANGE=72;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const TIMED_FIELDS=['roll','board','magnet','sneakers','jetpack','multiplier','invulnerable','guard'];
const PICKUP_FIELDS={Magnet:'magnet',SuperSneakers:'sneakers',Jetpack:'jetpack','2xScore':'multiplier'};
export function bridgeSubwayRoof(samples,maxHeight){
  const surface=samples.map(p=>[...p]),spacing=surface.length>1?(surface.at(-1)[0]-surface[0][0])/(surface.length-1):0;
  // The native game has a distinct TrainGapCollider (SurfaceKind 2).
  // Reconstruct only enclosed carriage couplings within a bounded footprint;
  // never seal train ends or independent/wide route gaps.
  const maxSpan=2*SUBWAY_TUNING.skipHolesLookahead+2*SUBWAY_TUNING.footRadius+spacing;
  // Roof ornaments can be several units taller than the traversable deck.
  // Use its sampled level rather than letting one vent invalidate every gap.
  const levels=surface.map(p=>p[1]).filter(h=>h!==null&&h>=maxHeight*.5).sort((a,b)=>a-b),deckHeight=levels[Math.floor(levels.length/2)]??maxHeight;
  const deck=h=>h!==null&&h>=deckHeight*.9;
  for(let i=0;i<surface.length;i++){if(deck(surface[i][1]))continue;const left=i-1;let right=i;while(right<surface.length&&!deck(surface[right][1]))right++;
    if(left>=0&&right<surface.length){const [lz,ly]=surface[left],[rz,ry]=surface[right];if(rz-lz<=maxSpan&&Math.abs(ly-ry)<=2)for(let j=i;j<right;j++)surface[j][1]=ly+(ry-ly)*(surface[j][0]-lz)/(rz-lz);}
    i=right-1;
  }
  return surface;
}
export function newSubwayRun(){return {phase:'ready',time:0,distance:90,speed:110,x:0,lane:0,fromX:0,laneTime:1,y:0,vy:0,ground:0,grounded:true,coyote:.15,roll:0,coins:0,score:0,distancePoints:0,boards:3,board:0,magnet:0,sneakers:0,jetpack:0,multiplier:0,invulnerable:0,guard:0,stumbles:0,collected:new Set(),cleared:new Set(),events:[]};}
export function subwayInput(s,action){if(s.phase!=='playing')return false;
  if(action==='left'||action==='right'){const lane=clamp(s.lane+(action==='left'?1:-1),-1,1);if(lane===s.lane)return false;s.fromX=s.x;s.lane=lane;s.laneTime=0;return true;}
  if(action==='jump'&&(s.grounded||s.coyote>0)&&!s.jetpack){s.roll=0;s.coyote=0;s.grounded=false;s.vy=Math.sqrt(-2*SUBWAY_TUNING.gravity*SUBWAY_TUNING.jumpHeight)*(s.sneakers?1.55:1);s.events.push('jump');return true;}
  if(action==='roll'&&!s.jetpack){s.roll=.6;if(s.y>s.ground+.1)s.vy=-90;s.events.push('roll');return true;}
  if(action==='board'&&!s.board&&s.boards>0){s.boards--;s.board=30;s.events.push('board');return true;}return false;
}
export function subwaySurface(c,z){if(!c.surface?.length)return c.maxY;const t=clamp((z-c.z-c.minZ)/(c.maxZ-c.minZ),0,1)*(c.surface.length-1),i=Math.floor(t),a=c.surface[i][1],b=c.surface[Math.min(i+1,c.surface.length-1)][1];if(a===null||b===null)return t-i<.5?a:b;return a+(b-a)*(t-i);}
export function subwayFootSupport(c,z){
  const inside=z>=c.z+c.minZ&&z<=c.z+c.maxZ,center=inside?subwaySurface(c,z):null;
  if(c.ramp)return center;
  // Look ahead from the front of the contact footprint, not its centre.
  let height=null;for(const offset of [-SUBWAY_TUNING.footRadius,0,SUBWAY_TUNING.footRadius,SUBWAY_TUNING.footRadius+SUBWAY_TUNING.skipHolesLookahead]){const at=z+offset;if(at<c.z+c.minZ||at>c.z+c.maxZ)continue;const h=subwaySurface(c,at);if(h!==null&&h>=c.maxY*.5)height=Math.max(height??-Infinity,h);}return height??center;
}
function crash(s,id,reason){if(s.invulnerable||s.cleared.has(id))return;if(s.board){s.board=0;s.invulnerable=2;s.cleared.add(id);s.events.push('shield');return;}s.phase='over';s.reason=reason;s.events.push('crash');}
export function stepSubway(s,dt,colliders=[],pickups=[]){if(s.phase!=='playing')return;s.time+=dt;s.speed=Math.min(220,110+110*s.time/SUBWAY_TUNING.speedIncreaseTime);const previousZ=s.distance,previousY=s.y,previousGround=s.ground,previousSupport=s.supportId,wasGrounded=s.grounded;s.distance+=s.speed*dt;
  s.laneTime=Math.min(1,s.laneTime+dt/.27);s.x=s.fromX+(s.lane*20-s.fromX)*s.laneTime;s.x=clamp(s.x,-20,20);s.coyote=Math.max(0,s.coyote-dt);
  for(const k of TIMED_FIELDS)s[k]=Math.max(0,s[k]-dt);
  s.supportId=null;
  if(s.jetpack){s.y+=(120-s.y)*Math.min(1,dt*6);s.vy=0;s.ground=0;s.grounded=false;}else{s.vy-=200*dt;s.y+=s.vy*dt;let support=0,supportId=null;
    for(const c of colliders){if(!c.roof||s.cleared.has(c.id)||Math.abs(s.x-c.x)>c.halfX+SUBWAY_TUNING.footRadius)continue;let h=subwayFootSupport(c,s.distance);if(h===null)continue;
      const sameDeckStep=wasGrounded&&previousSupport===c.id&&h-previousGround<=SUBWAY_TUNING.colliderHeight/3+SUBWAY_TUNING.roofContactTolerance&&(h>=previousGround||h>=c.maxY*.5);
      if(sameDeckStep)h=clamp(h,previousGround-SUBWAY_TUNING.surfaceUpSpeed*dt,previousGround+SUBWAY_TUNING.surfaceUpSpeed*dt);
      const sticks=wasGrounded&&(sameDeckStep||h-previousGround<=SUBWAY_TUNING.surfaceUpSpeed*dt+.05);
      if(s.vy<=0&&(previousY>=h-SUBWAY_TUNING.roofContactTolerance||sticks)&&h>=support){support=h;supportId=c.id;}}
    s.ground=support;s.grounded=s.y<=support||wasGrounded&&supportId!==null&&Math.abs(support-previousGround)<=SUBWAY_TUNING.surfaceUpSpeed*dt+.05&&s.vy<=0;
    if(s.grounded){s.y=support;s.vy=0;s.coyote=.15;s.supportId=supportId;}}
  const height=s.roll>0?3:9;
  for(const c of colliders){if(s.cleared.has(c.id)||s.jetpack||s.grounded&&s.supportId===c.id||Math.abs(s.x-c.x)>c.halfX+1.6)continue;const lo=c.z+c.minZ,hi=c.z+c.maxZ;if(s.distance+1.5<lo||previousZ-1.5>hi)continue;
    const top=c.roof?subwaySurface(c,clamp(s.distance+SUBWAY_TUNING.footRadius,lo,hi)):c.maxY;
    if(top===null||s.y>=top-(c.roof?SUBWAY_TUNING.roofContactTolerance:.15))continue;if(c.kind==='roll'&&height<=3)continue;
    // Small side contacts summon the guard; a second stumble within 7 seconds catches.
    const edge=Math.abs(s.x-c.x)>c.halfX-2;
    if(edge&&c.kind!=='pillar'){if(!s.invulnerable){if(s.guard)crash(s,c.id,'الحارس شدّك');else{s.guard=7;s.stumbles++;s.invulnerable=.75;s.events.push('stumble');}}}
    else crash(s,c.id,c.kind==='train'?'ضربتي فالقطار':'ضربتي فالحاجز');
    if(s.phase==='over')break;
  }
  if(s.phase!=='playing')return;
  for(const p of pickups){if(s.collected.has(p.id))continue;const magnet=p.kind==='coin'&&s.magnet>0;
    const range=magnet?Math.max(SUBWAY_MAGNET_RANGE,s.speed*dt+1):Math.max(4,s.speed*dt+1);
    if(Math.abs(p.z-s.distance)>range||!magnet&&(Math.abs(p.x-s.x)>7||Math.abs(p.y-(s.y+5))>9))continue;
    s.collected.add(p.id);if(p.kind==='coin'){s.coins++;s.events.push('coin');}else{const key=PICKUP_FIELDS[p.kind];if(key){s[key]=key==='jetpack'?10:15;s.events.push(p.kind);}}}
  s.distancePoints+=(s.distance-previousZ)/10*(s.multiplier?2:1);s.score=Math.floor(s.distancePoints)+s.coins*5;
}
