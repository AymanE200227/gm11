// Opt in to timing queries with ?profile=1. No gl.finish() or blocking readback.
export function profile(renderer,report){
 const gl=renderer.getContext();
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const queue=[],idle=[];
 const stats=report.profile={gpuTimer:!!ext,cpu:[],gpu:[],dt:[],inputToSubmit:[],longTasks:[],draws:[],triangles:[],heap:[]};
 const observer=PerformanceObserver.supportedEntryTypes?.includes('longtask')?new PerformanceObserver(list=>{
  for(const e of list.getEntries())if(stats.longTasks.length<300)stats.longTasks.push(e.duration);
 }):null;
 observer?.observe({type:'longtask'});
 let last=0,start=0,input=0,query,active=false;
 const push=(a,v)=>{if(a.length<12000)a.push(v)};
 const mark=()=>{input=performance.now()};
 for(const name of ['keydown','pointerdown'])addEventListener(name,mark,{capture:true,passive:true});
 addEventListener('pagehide',()=>{
  observer?.disconnect();
  for(const q of [...queue,...idle])gl.deleteQuery(q);
 },{once:true});
 return {
  begin(){
   active=true;start=performance.now();
   if(last)push(stats.dt,start-last);last=start;
   if(!ext)return;
   const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
   while(queue.length&&(disjoint||gl.getQueryParameter(queue[0],gl.QUERY_RESULT_AVAILABLE))){
    const q=queue.shift();
    if(!disjoint)push(stats.gpu,gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
    idle.push(q);
   }
   if(queue.length<6){
    query=idle.pop()||gl.createQuery();
    if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
   }
  },
  end(){
   if(!active)return;
   if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push(query);query=null}
   const now=performance.now();
   push(stats.cpu,now-start);
   push(stats.draws,renderer.info.render.calls);push(stats.triangles,renderer.info.render.triangles);
   if(stats.dt.length%120===0&&performance.memory)push(stats.heap,performance.memory.usedJSHeapSize);
   if(input){push(stats.inputToSubmit,now-input);input=0}
   active=false;
  }
 };
}
