import {CHASE,courseIndex,courseRow,chaseInput} from './chase-simulation.js';
export function updateRunnerBot(g,seat,now){
  if(g.phase!=='running'||now-(g.botAt||0)<180)return;
  g.botAt=now;const p=g.members[seat],distance=g.distance-(seat===g.runner?0:g.gap);
  const rows=[courseIndex(distance),courseIndex(distance)+1].map(i=>courseRow(g.seed,i));
  const next=rows.find(r=>r.distance>=distance-1),speed=g.speed||9.5;
  let command;
  if(next&&next.distance-distance<speed*1.6&&next.obstacles.some(h=>h.lane===p.lane))command=next.safeLane<p.lane?'left':'right';
  else if(p.role==='police'&&g.gap<=2.1){const runner=g.members[g.runner];command=runner.lane!==p.lane?runner.lane<p.lane?'left':'right':runner.y>.3&&p.y===0?'jump':'catch';}
  else if(p.role==='runner'&&g.elapsed-(g.botEvade||0)>1800){g.botEvade=g.elapsed;command=p.lane===0?(Math.floor(g.elapsed/1800)%2?'left':'right'):p.lane<0?'right':'left';}
  if(command)try{chaseInput(g,seat,command,p.seq+1,now);}catch{}
}
