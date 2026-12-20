// Scope retries to a single game iframe. Keep the underlying template cache,
// clone per actor as before, and never change the character requested by the server.
export function huntRosterLoader(load,{wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),onRetry=()=>{}}={}){
  const tasks=new Map();
  let stopped=false;
  async function resolve(id){
    for(let attempt=0;;attempt++){
      if(stopped)throw new DOMException('Room closed','AbortError');
      try{return await load(id)}
      catch(error){
        const status=error?.response?.status;
        const transient=status===408||status===429||status>=500||
          (!status&&(error?.name==='TimeoutError'||error?.name==='TypeError'&&/fetch|network|load failed/i.test(error.message)));
        if(stopped||!transient||attempt>=2)throw error;
        onRetry(id,attempt+1);
        await wait(attempt===0?300:950);
      }
    }
  }
  const request=id=>{
    if(!tasks.has(id)){
      const task=resolve(id);
      // The first snapshot can arrive before the environment. Observe failures
      // immediately, then let the normal actor setup report them once mounted.
      task.catch(()=>{});
      tasks.set(id,task);
    }
    return tasks.get(id);
  };
  return {request,preload(ids){for(const id of ids)request(id)},dispose(){stopped=true;tasks.clear()}};
}
