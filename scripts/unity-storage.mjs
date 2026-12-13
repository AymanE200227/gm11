import {spawn} from 'node:child_process';
const origin='https://game11-downloads.game11.workers.dev';
export const etag=response=>response.headers.get('ETag')?.replace(/^W\//,'').replaceAll('"','');
export const head=key=>fetch(origin+'/'+key,{method:'HEAD',signal:AbortSignal.timeout(20000)});
export async function upload(key,uploadPath,type,expected,compressed=false){
  let response=await head(key);
  if(etag(response)!==expected){
    console.log('Uploading',key);
    let result;
    for(let attempt=0;attempt<3;attempt++){
      result=await new Promise((resolve,reject)=>{
      const uploader=spawn(process.execPath,['--import','./output/upload-network.mjs','node_modules/wrangler/wrangler-dist/cli.js',
      'r2','object','put','game11-releases/'+key,'--config','cloudflare/wrangler.downloads.jsonc','--remote',
      '--file',uploadPath,'--content-type',type,
      ...(compressed?['--content-encoding','gzip']:[])],
        {stdio:'inherit',env:{...process.env,XDG_CONFIG_HOME:'C:/Users/ayman/.config/game11-r2'}});
      uploader.once('error',reject);
      uploader.once('exit',resolve);
      });
      if(result===0)break;
    }
    if(result!==0)throw Error('Upload failed: '+key);
    for(let attempt=0;attempt<5;attempt++){
      response=await fetch(origin+'/'+key+'?verify='+Date.now(),{method:'HEAD',signal:AbortSignal.timeout(20000)});
      if(response.ok&&etag(response)===expected)break;
      await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)));
    }
  }
  if(!response.ok||etag(response)!==expected)throw Error('Public object mismatch: '+key);
  return {key,md5:expected,bytes:Number(response.headers.get('Content-Length')),encoded:compressed};
}

