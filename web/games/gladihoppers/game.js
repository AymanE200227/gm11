let loaded=false,bridge,bridgeState;
const status=document.querySelector('#status');
const fail=message=>{if(!loaded){status.textContent=message;parent.postMessage({type:'game11-arcade-error'},'*');}};
window.addEventListener('error',e=>fail(e.message || 'Game could not start.'));
// Preserve the original Unity bridge and its supported ad-blocked startup path.
window.initPokiBridge=name=>{
  bridge=name;if(bridgeState)window.unityGame.SendMessage(name,bridgeState);
  window.commercialBreak=()=>PokiSDK.commercialBreak().then(()=>window.unityGame.SendMessage(name,'commercialBreakCompleted')).catch(()=>window.unityGame.SendMessage(name,'commercialBreakCompleted'));
  window.rewardedBreak=()=>PokiSDK.rewardedBreak().then(granted=>window.unityGame.SendMessage(name,'rewardedBreakCompleted',String(!!granted))).catch(()=>window.unityGame.SendMessage(name,'rewardedBreakCompleted','false'));
};
window.PokiSDK.init().then(()=>{bridgeState='ready';if(bridge)window.unityGame.SendMessage(bridge,'ready');}).catch(()=>{bridgeState='adblock';if(bridge)window.unityGame.SendMessage(bridge,'adblock');});
const game=window.unityGame=UnityLoader.instantiate('game','Build/Gladihoppers.json',{
  compatibilityCheck(instance,ready,unsupported){
    if(!UnityLoader.SystemInfo.hasWebGL || typeof WebAssembly==='undefined'){fail('This device needs a WebGL and WebAssembly capable browser.');unsupported();return;}
    ready();
  },
  onProgress(instance,progress){
    document.querySelector('progress').value=progress;
    status.textContent=`Loading ${Math.round(progress*100)}%`;
    if(progress===1){loaded=true;document.querySelector('#loading').hidden=true;parent.postMessage({type:'game11-arcade-ready'},'*');}
  },
  Module:{onAbort:()=>fail('Game could not start. Please reopen it.')},
});
window.addEventListener('pagehide',()=>{game?.Quit?.();});
