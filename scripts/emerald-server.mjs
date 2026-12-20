import {build} from 'esbuild';
import {createServer} from 'node:http';
import {readFileSync,createReadStream} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const hash=b=>createHash('sha256').update(b).digest('hex');
const layout=JSON.parse(readFileSync('output/street/modules/layout.json'));
layout.commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
layout.emerald=hash(readFileSync('output/blend-fix/emerald.glb'));
const dir='/games/subway-runner/';
const result=await build({entryPoints:['web/runner-source.js'],bundle:true,write:false,format:'iife',
 plugins:[{name:'review',setup(b){
 b.onLoad({filter:/runner-source[.]js$/},({path})=>{
 const code=readFileSync(path,'utf8'), anchor='a.update(dt,{throwWeight:';
 if(code.split(anchor).length!==2)throw Error('Review adapter needs updated actor call');
 return {contents:"import {daylightStreet} from '../scripts/daylight-world.js';\n"+code
 .replace('dawn?createDawn(', 'kasbah?daylightStreet(scene,quality,renderer):dawn?createDawn(')
 .replace('propsFactory=createChaseProps(environment.propsMaterials);','propsFactory=createChaseProps(environment.propsMaterials);if(kasbah)propsFactory=environment.props(propsFactory);')
 .replace("console.warn('Kasbah model unavailable',e);return createCourier(id)","throw e")
 .replace(anchor,'a.update(dt,{boosted:p.boost>simulation.elapsed,throwWeight:'),loader:'js'};
 });
 b.onResolve({filter:/kasbah-athlete\.js$/},args=>args.importer.endsWith('runner-source.js')?{path:resolve('scripts/emerald-actor.js')}:null);
 }}]});
layout.bundle=hash(result.outputFiles[0].contents);
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith(dir)){res.writeHead(404).end();return}
 if(u.pathname===dir+'daylight.json'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(layout));return}
 const id=u.pathname.slice(dir.length).match(/^modules\/([a-z0-9-]+)\.glb$/)?.[1];
 if(id&&Object.hasOwn(layout.assets,id)){
   createReadStream('output/street/modules/'+id+'.glb').on('error',()=>res.writeHead(404).end()).pipe(res);return
 }
 if(u.pathname===dir+'game.js'){res.setHeader('Content-Type','application/javascript');res.end(result.outputFiles[0].contents);return}
 if(u.pathname===dir+'assets/emerald.glb'){
 res.setHeader('Content-Type','model/gltf-binary');
 createReadStream('output/blend-fix/emerald.glb').on('error',()=>res.destroy()).pipe(res);return}
 try{
 const upstream=await fetch('http://127.0.0.1:3113'+u.pathname+u.search,{redirect:'error'});
 res.writeHead(upstream.status,{'content-type':upstream.headers.get('content-type')||'application/octet-stream'});
 res.end(Buffer.from(await upstream.arrayBuffer()));
 }catch{res.writeHead(502).end()}
}).listen(34129,'127.0.0.1',()=>console.log('Review ready'));

