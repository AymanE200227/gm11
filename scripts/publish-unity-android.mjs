import {createHash} from 'node:crypto';
import {open,readFile,mkdir,writeFile,unlink} from 'node:fs/promises';
import {upload} from './unity-storage.mjs';

const manifest=JSON.parse(await readFile('web/assets-manifest.json'));
const chunks=new Map(manifest.files.map(file=>[file.path,file]));
const staging='output/unity-android';
await mkdir(staging,{recursive:true});
const pending=new Map();

for(const [path,parts] of Object.entries(manifest.unity)){
  const file=await open('web/'+path);
  try {
    let offset=0;
    for(const key of parts){
      const {size,sha256}=chunks.get(key);
      const position=offset;
      offset+=size;
      if(pending.has(key))continue;
      pending.set(key,async()=>{
        const buffer=Buffer.alloc(size);
        const {bytesRead}=await file.read(buffer,0,size,position);
        if(bytesRead!==size || createHash('sha256').update(buffer).digest('hex')!==sha256)
          throw Error('Build changed since manifest creation: '+path);
        const temp=staging+'/'+sha256+'.part';
        await writeFile(temp,buffer);
        try {
          const md5=createHash('md5').update(buffer).digest('hex');
          await upload(key,temp,'application/octet-stream',md5);
          console.log('Verified',key);
        } finally {
          await unlink(temp);
        }
      });
    }
    if(offset!==(await file.stat()).size)throw Error('Unexpected length: '+path);
    const tasks=[...pending.values()];
    for(let i=0;i<tasks.length;i+=3){
      const results=await Promise.allSettled(tasks.slice(i,i+3).map(task=>task()));
      const failure=results.find(r=>r.status==='rejected');
      if(failure)throw failure.reason;
    }
    pending.clear();
  } finally {
    await file.close();
  }
}
