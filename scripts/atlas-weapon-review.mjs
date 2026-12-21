// Private loopback build of the existing Atlas Duel practice route.
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
const variants={'game-audio-source':'atlas-duel-audio','arena-simulation':'atlas-duel','arena-animation':'atlas-duel-pose','arena-contact':'atlas-duel-contact'};
const linked=new Set();
const output=await build({entryPoints:['web/arena-source.js'],bundle:true,minify:true,format:'iife',write:false,
 plugins:[{name:'weapon-review',setup(ctx){
  ctx.onResolve({filter:/^\.\/.+\.js$/},args=>{
   const name=args.path.slice(2,-3);
   if(args.importer===resolve('web/arena-source.js')&&Object.hasOwn(variants,name)){
    linked.add(name);return {path:resolve('web',variants[name]+'.js')};
   }
   if(args.importer===resolve('web/atlas-duel-contact.js')&&name==='atlas-gallery'){
    linked.add(name);return {path:resolve('scripts/atlas-weapon.js')};
   }
  });
 }}]});
if(linked.size!==5)throw Error('Atlas interfaces changed');
const dir='/games/game11-arena/';
createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 res.setHeader('Cache-Control','no-store');
 if((!u.pathname.startsWith(dir)&&!u.pathname.startsWith('/games/subway-runner/assets/'))||u.searchParams.has('online'))return res.writeHead(404).end();
 if(u.pathname===dir+'duel.js'){
  res.setHeader('Content-Type','application/javascript');
  return res.end(output.outputFiles[0].contents);
 }
 if(u.pathname===dir+'index-duel.html'){
  res.setHeader('Content-Type','text/html; charset=utf-8');
  return res.end(readFileSync('web'+u.pathname));
 }
 try{
  const file=await fetch('http://127.0.0.1:3113'+u.pathname,{redirect:'error'});
  res.writeHead(file.status,{'content-type':file.headers.get('content-type')||'application/octet-stream'});
  res.end(Buffer.from(await file.arrayBuffer()));
 }catch{res.writeHead(502).end()}
}).listen(34131,'127.0.0.1',()=>console.log('Atlas weapon review on 34131'));
