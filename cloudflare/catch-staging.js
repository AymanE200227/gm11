// This entry is only for the separate mobile test Worker. The local class binding
// creates a distinct Durable Object namespace. Never bind another script's class.
import app from './worker.js';
export {Game11} from './worker.js';
export default {
 async fetch(request,env,ctx){
  const path=new URL(request.url).pathname;
  if(path==='/')return env.ASSETS.fetch(new Request(new URL('/index.html',request.url),request));
  if(path.startsWith('/downloads/')||/^\/api\/(?:payments?|withdrawals?|coin-payments?|admin)(?:\/|$)/.test(path)){
    return new Response('Unavailable on test server',{status:404});
  }
  return app.fetch(request,env,ctx);
 }
};
