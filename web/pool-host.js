// Keep the billiards lock separate from the other games' sensor policy.
let held=false;
export function poolOrientation(active){
  if(held===active)return;
  held=active;
  if(window.Game11Native?.setBilliards)window.Game11Native.setBilliards(active);
  else window.Game11Native?.setLandscape(active);
  if(active){
    // Browsers can require fullscreen. The table also rotates on portrait-only screens.
    screen.orientation?.lock?.('landscape-primary').then(()=>{
      if(!held)screen.orientation.unlock();
    }).catch(()=>{});
  }else screen.orientation?.unlock?.();
}
globalThis.window?.addEventListener('pagehide',()=>poolOrientation(false));
globalThis.window?.addEventListener('pageshow',e=>{
  if(e.persisted&&document.querySelector('#online-pool, .pool-arcade[open]'))poolOrientation(true);
});

// Only expose publicly visible identity. Never send credentials or an account record.
export function poolPlayer(user){
  if(!user)return null;
  return {name:user.name,photo:user.avatar,icon:user.avatarIcon,portrait:user.progression?.equipped?.portrait};
}
