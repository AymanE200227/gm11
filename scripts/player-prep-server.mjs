import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const files=new Map([
  ['/','output/player-prep/index.html'],['/tool.js','output/player-prep/tool.js'],
  ['/classic-tool.js','output/player-prep/classic-tool.js'],['/runner.fbx','web/games/subway-runner/assets/runner.fbx'],
  ['/player.fbx','reference/rigged-player/player.fbx'],
  ...['Diffuse','Normal','Metallic'].map(n=>['/player.fbm/initialShadingGroup_'+n+'.jpg','reference/rigged-player/player.fbm/initialShadingGroup_'+n+'.jpg']),
  ...['running','jumping'].map(n=>['/'+n+'.fbx','web/games/subway-runner/assets/'+n+'.fbx']),
]);
http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(req.method==='POST'&&['/export','/export-classic'].includes(url.pathname)){
    const chunks=[];let bytes=0;for await(const b of req){bytes+=b.length;if(bytes>40000000){res.writeHead(413);res.end();return;}chunks.push(b);}
    const data=Buffer.concat(chunks);if(data.readUInt32LE(0)!==0x46546c67){res.writeHead(400);res.end();return;}
    fs.writeFileSync(path.join(root,'web/games/subway-runner/assets/'+(url.pathname==='/export-classic'?'classic-runner.glb':'player-rigged.glb')),data);
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({bytes:data.length}));return;
  }
  const name=files.get(url.pathname);if(!name||req.method!=='GET'){res.writeHead(404);res.end();return;}
  const file=path.join(root,name);res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
}).listen(3114,'127.0.0.1',()=>console.log('Local player conversion: http://127.0.0.1:3114'));
