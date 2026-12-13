import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveStatic} from './static.js';

const root=fileURLToPath(new URL('../web',import.meta.url));
const games=path.join(root,'games')+path.sep;

export function startLocalArcade(port=3113) {
  const server=http.createServer((request,response)=>{
    try {
      const {pathname}=new URL(request.url,'http://127.0.0.1');
      const file=path.resolve(root,decodeURIComponent(pathname).slice(1));
      if(pathname.startsWith('/games/')&&file.startsWith(games)){
        return serveStatic(request,response,root,pathname);
      }
      response.writeHead(404).end();
    }catch{
      response.writeHead(400).end();
    }
  });
  server.on('error',error=>{
    if(error.code==='EADDRINUSE')console.log(`Game11 arcade port ${port} is already in use.`);
    else console.error('Game11 arcade listener failed',error.message);
  });
  return server.listen(port,'127.0.0.1',()=>{
    console.log(`Game11 arcade assets: http://127.0.0.1:${server.address().port}`);
  });
}
