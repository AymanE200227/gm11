const KEY='game11-medina-records';
export function readPracticeRecords(storage){try{const v=JSON.parse(storage.getItem(KEY)||'{}'),safe=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;return {runs:safe(v.runs),bestScore:safe(v.bestScore),bestDistance:safe(v.bestDistance),coins:safe(v.coins),jumps:safe(v.jumps),completed:Array.isArray(v.completed)?v.completed.filter(k=>['distance','coins','jumps'].includes(k)):[]};}catch{return {runs:0,bestScore:0,bestDistance:0,coins:0,jumps:0,completed:[]};}}
export function savePracticeRun(storage,g){
  if(g.mode!=='medina'||g.phase!=='finished'||g.recordSaved)return readPracticeRecords(storage);
  const previous=readPracticeRecords(storage),goals=[...(g.distance>=500?['distance']:[]),...(g.members[0].tokens>=25?['coins']:[]),...(g.actions.jumps>=10?['jumps']:[])];
  const record={runs:previous.runs+1,bestScore:Math.max(previous.bestScore,g.score),bestDistance:Math.max(previous.bestDistance,Math.floor(g.distance)),coins:previous.coins+g.members[0].tokens,jumps:previous.jumps+g.actions.jumps,completed:[...new Set([...previous.completed,...goals])]};
  storage.setItem(KEY,JSON.stringify(record));g.recordSaved=true;return record;
}
