import {medinaAnimationSlots,medinaAnimations} from '../web/medina-animation-catalog.js';

export function gameSettingsRoute(store,id,path,method,body){
  if(path!=='/api/game-settings')return;
  if(method==='GET')return {
    practiceBots:store.state.gameSettings?.practiceBots!==false,
    gamesMaintenance:store.state.gameSettings?.gamesMaintenance===true,
    medinaAnimations:medinaAnimations(store.state.gameSettings?.medinaAnimations),
  };
  if(method!=='POST'||!store.isAdmin(id))throw Error('هاد الاختيار غير للإدارة');
  if(Object.hasOwn(body,'gamesMaintenance')){
    if(typeof body.gamesMaintenance!=='boolean')throw Error('Invalid maintenance setting');
    return store.commit(()=>{
      const gamesMaintenance=body.gamesMaintenance;
      store.state.gameSettings={...store.state.gameSettings,gamesMaintenance};
      store.state.audit=[...(store.state.audit||[]),{actor:id,action:'games-maintenance',target:String(gamesMaintenance),at:Date.now()}].slice(-500);
      return {gamesMaintenance};
    });
  }
  if(Object.hasOwn(body,'medinaAnimations')){
    const selected=body.medinaAnimations;
    if(!selected||Object.keys(selected).length!==medinaAnimationSlots.length||
      medinaAnimationSlots.some(([key,,choices])=>!Object.hasOwn(selected,key)||!choices.includes(selected[key])))throw Error('حركات العدّاءة ما صالحاش');
    const settings=medinaAnimations(selected);
    return store.commit(()=>{
      store.state.gameSettings={...store.state.gameSettings,medinaAnimations:settings};
      store.state.audit=[...(store.state.audit||[]),{actor:id,action:'medina-animations',target:JSON.stringify(settings),at:Date.now()}].slice(-500);
      return {medinaAnimations:settings};
    });
  }
  if(typeof body.practiceBots!=='boolean')throw Error('Invalid practice setting');
  return store.commit(()=>{store.state.gameSettings={...store.state.gameSettings,practiceBots:body.practiceBots};store.state.audit=[...(store.state.audit||[]),{actor:id,action:'practice-bots',target:String(body.practiceBots),at:Date.now()}].slice(-500);return store.state.gameSettings;});
}
