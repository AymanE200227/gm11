import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',png:'image/png',webp:'image/webp',mp3:'audio/mpeg',ogg:'audio/ogg',glb:'model/gltf-binary',fbx:'application/octet-stream'};
const receiptPath=path.join(root,'output/r2-arcade-receipts.json');
const receipts=fs.existsSync(receiptPath)?JSON.parse(fs.readFileSync(receiptPath,'utf8')):{};
function record(key,sha){receipts[key]={sha,bucket:'game11-releases',account:'27dc434eeeb329be7edf8b2d94e83ac6',at:Date.now()};fs.writeFileSync(receiptPath,JSON.stringify(receipts,null,2));}
async function upload(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const full=path.join(dir,entry.name);
    if(full===path.join(root,'web','games','moroccan-rail-runner','unity-sale'))continue;
    if(entry.isDirectory()){await upload(full);continue;}
    if(!entry.isFile())throw Error('Unsupported asset '+full);
    const key=path.relative(path.join(root,'web'),full).replaceAll('\\','/');
    // Already issued APKs pin these public names. The current runner ships
    // through versioned entry files so older installs can still bootstrap.
    if(/^games\/moroccan-rail-runner\/(index(?:-644)?\.html|(?:launch|game)(?:-644)?\.js)$/.test(key))continue;
    const bytes=fs.readFileSync(full),sha=createHash('sha256').update(bytes).digest('hex');
    // The app manifest declares desired files; only a successful upload receipt proves R2 has them.
    if(receipts[key]?.sha===sha){console.log('Unchanged '+key);continue;}
    try{const head=await fetch('https://game11-downloads.game11.workers.dev/'+key,{method:'HEAD',signal:AbortSignal.timeout(15000)});if(head.ok&&head.headers.get('ETag')?.replaceAll('"','')===createHash('md5').update(bytes).digest('hex')){record(key,sha);console.log('Verified existing '+key);continue;}}catch{}
    const type=key.endsWith('.wasm.code.unityweb')?'application/wasm':mime[path.extname(key).slice(1)]||'application/octet-stream';
    console.log('Uploading '+key+' ('+fs.statSync(full).size+' bytes)');
    let uploaded=false;
    for(let attempt=0;attempt<3&&!uploaded;attempt++){
      if(attempt)await new Promise(resolve=>setTimeout(resolve,2000*attempt));
      const result=spawnSync(process.execPath,['--import',pathToFileURL(path.join(root,'output/upload-network.mjs')).href,path.join(root,'node_modules/wrangler/wrangler-dist/cli.js'),'r2','object','put','game11-releases/'+key,'--config',path.join(root,'cloudflare/wrangler.downloads.jsonc'),'--remote','--file',full,'--content-type',type],{cwd:root,stdio:'inherit',env:{...process.env,XDG_CONFIG_HOME:'C:/Users/ayman/.config/game11-r2'}});
      uploaded=result.status===0;
    }
    if(!uploaded)throw Error('Upload failed '+key);record(key,sha);
  }
}
const games=['gladihoppers','subway-runner','game11-arena','moroccan-rail-runner'];
for(const id of process.argv.slice(2).length?process.argv.slice(2):games){
  if(id==='subway-surfers-clone')throw Error('Local APK reconstruction is not cleared for public distribution. Do not publish extracted SYBO assets.');
  if(!games.includes(id))throw Error('Unknown game');
  await upload(path.join(root,'web/games',id));
}
