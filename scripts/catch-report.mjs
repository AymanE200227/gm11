import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2],read=f=>JSON.parse(readFileSync(join(dir,f+'.json')));
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const round=v=>v==null?null:Math.round(v*100)/100;
function describe(samples){
 if(!samples.length)return null;
 const a=samples.slice().sort((x,y)=>x-y),p=x=>round(a[Math.floor(x*(a.length-1))]);
 return {n:a.length,mean:round(avg(a)),p50:p(.5),p95:p(.95),p99:p(.99),max:round(a.at(-1))};
}
const results={};
for(const role of ['runner','catcher']){
 const w=read(role+'-world'),r=read(role+'-run'),p=w.profile;
 const slow=p.dt.slice().sort((x,y)=>y-x).slice(0,Math.ceil(p.dt.length*.01));
 results[role]={seed:r.seed,quality:r.quality,bundle:w.bundle,readyMs:r.readyMs,frameTimes:r.qa.frames,
  meanRenderUpdateHz:round(1000/avg(p.dt)),onePercentLowHz:round(1000/avg(slow)),
  intervalMs:describe(p.dt),cpuSubmitMs:describe(p.cpu),gpuMs:describe(p.gpu),inputToSubmitMs:describe(p.inputToSubmit),
  longTasksMs:describe(p.longTasks),heapBytes:describe(p.heap),draws:describe(p.draws),triangles:describe(p.triangles),
  finalMemoryCounts:w.memory,colliders:w.colliders,placements:w.placements.length,
  actionSamples:[...new Set(r.qa.states.map(row=>row[3]))],springMaxError:w.maxError,retracted:w.retracted,
  end:r.shots.at(-1).g.elapsed,errors:r.errors};
}
writeFileSync(join(dir,'profile.json'),JSON.stringify(results,null,2));
console.log(results);
