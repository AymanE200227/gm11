import {head,etag,upload} from './unity-storage.mjs';
import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {cp,mkdir,open,readFile,readdir,stat,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {createGzip} from 'node:zlib';

const source=process.argv[2];
if(!source)throw Error('Pass the Unity WebGL output directory');
const prefix='games/moroccan-rail-runner/unity-sale';
const local=path.join('web',prefix);
const output='output/unity-publish';
await mkdir(output,{recursive:true});
const mime={html:'text/html',js:'text/javascript',wasm:'application/wasm',data:'application/octet-stream',css:'text/css',png:'image/png',ico:'image/x-icon'};
const files=(await readdir(source,{withFileTypes:true,recursive:true})).filter(entry=>entry.isFile());
await mkdir(local,{recursive:true});
await cp(source,local,{recursive:true});
const original=await readFile(path.join(source,'index.html'),'utf8');
const script=original.match(/<script>\s*([\s\S]*?)<\/script>/i);
if(!script?.[1].includes('createUnityInstance'))throw Error('Unity bootstrap was not found');
const bootstrap=await readFile(new URL('./unity-launch.js',import.meta.url),'utf8');
for(const filename of ['SaleTram.loader.js','SaleTram.data','SaleTram.framework.js','SaleTram.wasm']){
  if(!script[1].includes(filename))throw Error('Unexpected Unity build layout: '+filename);
}
await writeFile(path.join(local,'unity-launch.js'),bootstrap);
await writeFile(path.join(local,'index.html'),original.replace(script[0],'<script src="unity-launch.js"></script>')
  .replace('</head>','<style>html,body{margin:0;background:#031c1b} #unity-fullscreen-container{width:100vw!important;height:100vh!important} #unity-canvas{width:100%!important;height:100%!important} #unity-footer{display:none}</style></head>'));
if(process.argv.includes('--local-only'))process.exit(0);

const routes=[...files.map(entry=>path.relative(source,path.join(entry.parentPath,entry.name)).replaceAll('\\','/'))
  .filter(file=>file!=='index.html'),'unity-launch.js','index.html'];
async function fileDigest(uploadPath){
  const hash=createHash('md5');
  for await(const chunk of createReadStream(uploadPath))hash.update(chunk);
  return hash.digest('hex');
}
async function publish(file){
  const key=prefix+'/'+file;
  const extension=file.split('.').at(-1);
  const originalPath=path.join(local,file);
  const compressed=['wasm','data'].includes(extension);
  const uploadPath=compressed?path.join(output,path.basename(file)+'.gz'):originalPath;
  if(compressed)await pipeline(createReadStream(originalPath),createGzip({level:5}),createWriteStream(uploadPath));
  const md5=await fileDigest(uploadPath);
  if(extension!=='data')return upload(key,uploadPath,mime[extension]||'application/octet-stream',md5,compressed);
  const size=(await stat(uploadPath)).size;
  const parts=[],pending=[];
  const handle=await open(uploadPath);
  try{
    const chunkSize=12*1024*1024;
    for(let offset=0;offset<size;offset+=chunkSize){
      const chunk=Buffer.alloc(Math.min(size-offset,chunkSize));
      const {bytesRead}=await handle.read(chunk,0,chunk.length,offset);
      if(bytesRead!==chunk.length)throw Error('Incomplete compressed data part');
      const digest=createHash('md5').update(chunk).digest('hex');
      const partFile=path.join(output,digest+'.part');
      await writeFile(partFile,chunk);
      parts.push({md5:digest,bytes:bytesRead});
      pending.push(upload(key+'.'+digest+'.part',partFile,'application/octet-stream',digest));
      if(pending.length===4)await Promise.all(pending.splice(0));
    }
    await Promise.all(pending);
  }finally{await handle.close();}
  const indexPath=path.join(output,'unity-data-parts.json');
  await writeFile(indexPath,JSON.stringify({md5,size,parts}));
  await upload(key+'.parts.json',indexPath,'application/json',await fileDigest(indexPath));
  const response=await head(key);
  if(!response.ok||etag(response)!==md5)throw Error('Assembled Unity data pack is unavailable');
  return {key,md5,bytes:size,encoded:true,parts:parts.length};
}
const assets=routes.slice(0,-1).sort((a,b)=>Number(/\.(wasm|data)$/.test(b))-Number(/\.(wasm|data)$/.test(a)));
const verified=[];
for(let i=0;i<assets.length;i+=4)verified.push(...await Promise.all(assets.slice(i,i+4).map(publish)));
verified.push(await publish('index.html'));
await writeFile(path.join(output,'verified-unity-objects.json'),JSON.stringify(verified,null,2));
