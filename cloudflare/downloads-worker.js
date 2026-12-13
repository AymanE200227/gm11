import { apkDownload } from './apk-download.js';
import {arcadeAsset} from './arcade-assets.js';

export default {
  async fetch(request, env) {
    const path=new URL(request.url).pathname;
    if(path==='/games/moroccan-rail-runner/unity-sale/index.html'&&['GET','HEAD'].includes(request.method)){
      try{
        const availability=await fetch('https://broad-hall-8f9c.nomdutilisateur2q.workers.dev/api/game-availability',
          {signal:AbortSignal.timeout(5000)});
        if(availability.ok&&(await availability.json()).maintenance===false)return arcadeAsset(request,env.RELEASES);
      }catch{}
      return new Response('الألعاب موقوفة مؤقتاً للصيانة',{status:503,headers:{
        'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Retry-After':'60',
      }});
    }
    if(path.startsWith('/games/'))return arcadeAsset(request,env.RELEASES);
    return apkDownload(request, env.RELEASES);
  },
};
