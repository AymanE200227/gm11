// Package-only specializations. Never change the online hunt or the original
// runner bundle. Reject stale source anchors when the shared engine changes.
export function spliceSource(code,start,end,body){
 const a=code.indexOf(start),b=code.indexOf(end,a+start.length);
 if(a<0||b<0)throw Error('Catch adapter needs review: '+start);
 return code.slice(0,a)+body+code.slice(b);
}
export function specialize(name,code){
 if(name==='kasbah-round'){
  code=code.replace('g.runner=1;',`g.runner=1;
  // 90 seconds at the maximum reachable speed fits well inside 64 rows.
  g.track=Array.from({length:64},(_,index)=>{
   const row=courseRow(seed,index);
   for(const obstacle of row.obstacles){obstacle.id=index;obstacle.distance=row.distance}
   return row;
  });
  g.gaps=new Float64Array(4);`)
  .replace('courseRow(g.seed,n)','g.track[n]')
  .replace('row.obstacles.some(o=>o.lane===lane)','row.obstacles[0].lane===lane||row.obstacles[1]?.lane===lane')
  .replace('g.hands.some(h=>Math.abs(p.x-h.x)<.7&&g.elapsed-h.bornAt>115&&h.id%3===i-1)','g.hands.length&&Math.abs(p.x-g.hands[0].x)<.7&&g.elapsed-g.hands[0].bornAt>115&&g.hands[0].id%3===i-1')
  .replace('for(const p of g.members.slice(1)){','for(let i=1;i<g.members.length;i++){const p=g.members[i];')
  .replace("['grab','hand-hit'].includes(e.type)","(e.type==='grab'||e.type==='hand-hit')")
  // Only one hand can be active. Its maximum lifetime is shorter than the cooldown.
  .replace(/if\(g.hands.length\)g.hands=g.hands.filter[^\n]+/,`if(g.hands.length){
    const h=g.hands[0],extra=h.reach||g.elapsed-h.bornAt>=HUNT.handWindup?HUNT.handSpeed/60:0;
    if(duelCover(g,h.x,h.reach+extra))g.hands.length=0;
   }`);
  code=code.replace('const target=g.members.slice(1).filter(r=>!r.caught).sort((a,b)=>a.gap-b.gap)[0];',
   'let target;for(let j=1;j<g.members.length;j++){const r=g.members[j];if(!r.caught&&(!target||r.gap<target.gap))target=r;}');
  return code;
 }
 if(name==='hunt-simulation'){
  code=spliceSource(code,'  const rows=new Map();','  while(g.totalTicks',
   '  const previousGaps=g.gaps;\n');
  return code.replace('courseRow(g.seed,i)','g.track[i]')
   .replace('rowAt(position+4)','g.track[courseIndex(position+4)]')
   .replace('rowAt(position)','g.track[courseIndex(position)]')
   .replace('g.hands=g.hands.filter(h=>h.hit===null&&h.reach<HUNT.handRange);',
    'if(g.hands[0].hit!==null||g.hands[0].reach>=HUNT.handRange)g.hands.length=0;')
   .replace('g.members.every((p,i)=>i===0||p.caught)','g.members[1].caught&&g.members[2].caught&&g.members[3].caught')
   .replace('g.coins=Math.max(0,...g.members.map((p,i)=>i>0?(p.caught?0:p.tokens):0));',
    'g.coins=0;for(let i=1;i<n;i++){const p=g.members[i];if(!p.caught)g.coins=Math.max(g.coins,p.tokens)}')
   .replace('g.members.filter(isRunner).filter(r=>!r.caught).length','Number(!g.members[1].caught)+Number(!g.members[2].caught)+Number(!g.members[3].caught)');
 }
 if(name==='game-effects-source'){
  return code.replace("const color=new THREE.Color(type==='hit'?0xff7b58:type==='coin'?0xffd17c:0xceb891);",
   'const color=this.palette[type]||this.palette.dust;')
   .replace('this.limit=low?', 'this.palette={dust:new THREE.Color(0xceb891),hit:new THREE.Color(0xff7b58),coin:new THREE.Color(0xffd17c)};this.limit=low?')
   .replace(/Object.assign\(p,\{x,y,z,.*?\}\);/,
    "p.x=x;p.y=y;p.z=z;p.vx=Math.cos(a)*speed;p.vy=1.1+(i%4)*.35;p.vz=Math.sin(a)*speed;p.life=p.max=type==='dust'?.38:.65;p.color=color;")
   .replace('this.positions.set([p.x,p.y,p.z],i*3);this.colours.set([p.color.r,p.color.g,p.color.b],i*3);',
    'const j=i*3;this.positions[j]=p.x;this.positions[j+1]=p.y;this.positions[j+2]=p.z;this.colours[j]=p.color.r;this.colours[j+1]=p.color.g;this.colours[j+2]=p.color.b;')
   .replace('for(const a of Object.values(this.mesh.geometry.attributes))a.needsUpdate=true;',
    'const a=this.mesh.geometry.attributes;a.position.needsUpdate=a.color.needsUpdate=a.life.needsUpdate=true;');
 }
 if(name==='game-audio-source'){
  return code.replace('this.voices=this.voices.filter(v=>v!==s);','const i=this.voices.indexOf(s);if(i>=0)this.voices.splice(i,1);')
   .replace('s.buffer=buffer;s.connect(g);','s.buffer=buffer;s.loop=false;s.connect(g);')
   .replace('g.gain.linearRampToValueAtTime(1,t+.004);g.gain.setValueAtTime(1,t+','const volume=kind==="step"?.18:1;g.gain.linearRampToValueAtTime(volume,t+.004);g.gain.setValueAtTime(volume,t+');
 }
 return code;
}

export function presentation(code){
 // Only the visible controls need cooldown updates. Kasbah owns its own
 // clock, health and distance labels. Keep the existing input buttons.
 code=spliceSource(code,'  return function update(g,seat,players){','    if(seat===0){',`  return function update(g,seat){
    const own=g.members[seat];
    if(controls.hidden!==own.caught)controls.hidden=own.caught;
`);
 code=spliceSource(code,'    for(let i=0;i<actors.length;i++){','    // Effects follow','');
 code=spliceSource(code,"      if(e.type==='grab'||e.type==='hand-hit'){",'    }\n    const h=g.hands','');
 return code.replace("if(e.type==='lunge')","if(e.type==='lunge'&&g.humanSeat===0)")
  .replace('let lastEvent=0,hand,lastGame;', 'const base=new THREE.Vector3();let lastEvent=0,hand,lastGame;')
  .replace('const base=up.clone()', 'base.copy(up)')
  .replace('d.spring={bone:hand.name,error:base.distanceTo(wrist),length:tether.scale.y,returning:!!pose?.returning};',
   'const s=d.spring;s.bone=hand.name;s.error=base.distanceTo(wrist);s.length=tether.scale.y;s.returning=!!pose?.returning;')
  .replace('const base=new THREE.Vector3();','window.daylightReport.spring={};const base=new THREE.Vector3();')
  .replace('button.hidden=false;','if(button.hidden)button.hidden=false;')
  .replace('button.disabled=left>0;', 'if(!button.disabled&&left<=0)return;button.disabled=left>0;');
}

export function streetHud(code){
 code=code.replace('let prev=-1;', 'let prev=-1,seconds=-1,survivors=-1,oldStatus=null;')
  .replace('ui.hidden=pause.hidden=!active;', 'if(ui.hidden===active||pause.hidden===active)ui.hidden=pause.hidden=!active;')
  .replace('clock.textContent=', 'if(seconds!==s){seconds=s;clock.textContent=')
  .replace("padStart(2,'0');","padStart(2,'0');}")
  .replace("alive.textContent='♟ '+huntAlive(g)+'/3';","const count=huntAlive(g);if(survivors!==count){survivors=count;alive.textContent='♟ '+count+'/3'}")
  .replace('status.textContent=role?', 'const message=role?')
  .replace('for(const {key,b,svg} of buttons){','if(oldStatus!==message)status.textContent=oldStatus=message;for(const {key,b,svg} of buttons){')
  .replace('b.disabled=remaining>0||p.caught;', 'const disabled=remaining>0||p.caught;if(b.disabled!==disabled)b.disabled=disabled;');
 return code;
}

export function streetLoop(code){
 // Replace only the Catch presenter in the packaged build, leaving the
 // other game entry points and their authenticated simulation untouched.
 code=spliceSource(code,'function syncObstacles(', 'function firstRow(',`function update(dt){
  if(!simulation)return;
  advanceChase(simulation,now());
  if(simulation.winner!==null||simulation.draw){finish();return}
  const alpha=Math.max(0,Math.min(1,(now()-simulation.startedAt-simulation.elapsed)/CHASE.step));
  roundView.update(simulation,dt,alpha);
}
`);
 return code
  .replace('if(elapsed>21)slowFrames++;else slowFrames=Math.max(0,slowFrames-2);','')
  .replace("state='result';finishAt=", "audio.stopVoices();state='result';finishAt=")
  .replaceAll("['playing','waiting','ready','result'].includes(state)", "(state==='playing'||state==='waiting'||state==='ready'||state==='result')");
}
