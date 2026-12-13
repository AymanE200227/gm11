const games=new Set(['gladihoppers','subway-runner','game11-arena','moroccan-rail-runner']);
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',json:'application/json',png:'image/png',webp:'image/webp',mp3:'audio/mpeg',fbx:'application/octet-stream',glb:'model/gltf-binary',txt:'text/plain; charset=utf-8',ico:'image/x-icon'};
const unityData='games/moroccan-rail-runner/unity-sale/Build/SaleTram.data';

async function unityDataAsset(request,bucket){
  const index=await bucket.get(unityData+'.parts.json');
  if(!index)return new Response('Not found',{status:404});
  const {parts,size,md5}=await index.json();
  if(!Number.isSafeInteger(size)||size<=0||!Array.isArray(parts)||parts.length<1||parts.length>64||
    !/^[a-f0-9]{32}$/.test(md5)||!parts.every(part=>/^[a-f0-9]{32}$/.test(part.md5)&&Number.isInteger(part.bytes)&&part.bytes>0)||
    parts.reduce((sum,part)=>sum+part.bytes,0)!==size)return new Response('Invalid data pack',{status:503});
  const headers={'Content-Type':'application/octet-stream','Content-Encoding':'gzip','Content-Length':String(size),
    'Cache-Control':'public, max-age=3600',ETag:'"'+md5+'"','X-Content-Type-Options':'nosniff'};
  if(request.method==='HEAD')return new Response(null,{headers});
  const {readable,writable}=new FixedLengthStream(size);
  void (async()=>{
    try{
      for(const part of parts){
        const object=await bucket.get(unityData+'.'+part.md5+'.part');
        if(!object?.body||object.size!==part.bytes||object.etag!==part.md5)throw Error('Missing or changed Unity data part');
        await object.body.pipeTo(writable,{preventClose:true,preventAbort:true});
      }
      await writable.close();
    }catch(error){await writable.abort(error).catch(()=>{});}
  })();
  return new Response(readable,{headers,encodeBody:'manual'});
}

export async function arcadeAsset(request,bucket){
  const url=new URL(request.url),parts=url.pathname.split('/').filter(Boolean);
  if(parts[0]!=='games'||!games.has(parts[1])||parts.length<3||parts.some(p=>!/^[-a-zA-Z0-9_.]+$/.test(p)||p==='.'||p==='..'))return new Response('Not found',{status:404});
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  const key=parts.join('/');
  if(key===unityData)return unityDataAsset(request,bucket);
  const meta=await bucket.head(key);
  if(!meta)return new Response('Not found',{status:404});
  const type=key.endsWith('.wasm')||key.endsWith('.wasm.code.unityweb')?'application/wasm':mime[key.split('.').at(-1).toLowerCase()]||'application/octet-stream';
  const headers=new Headers({'Content-Type':type,'Cache-Control':/\.(html|js|css|json)$/.test(key)?'no-cache':'public, max-age=3600',ETag:meta.httpEtag,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Accept-Ranges':'bytes'});
  const compressed=key.startsWith('games/moroccan-rail-runner/unity-sale/')&&meta.httpMetadata?.contentEncoding==='gzip';
  if(compressed){
    headers.set('Content-Encoding','gzip');
    headers.delete('Accept-Ranges');
  }
  headers.set('Content-Security-Policy',"default-src 'self' blob: data:; script-src 'self' blob: 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; frame-ancestors https://broad-hall-8f9c.nomdutilisateur2q.workers.dev https://app.game11.local http://localhost:3111 http://localhost:3112 http://127.0.0.1:3111 http://127.0.0.1:3112; base-uri 'none'");
  if(request.headers.get('If-None-Match')===meta.httpEtag)return new Response(null,{status:304,headers});
  let range;
  if(!compressed&&request.headers.has('Range')){
    const match=/^bytes=(\d+)-(\d*)$/.exec(request.headers.get('Range'));
    const offset=Number(match?.[1]),end=match?.[2]?Math.min(Number(match[2]),meta.size-1):meta.size-1;
    if(!match||!Number.isSafeInteger(offset)||!Number.isSafeInteger(end)||offset>end||offset>=meta.size)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${meta.size}`}});
    range={offset,length:end-offset+1};headers.set('Content-Range',`bytes ${offset}-${end}/${meta.size}`);
  }
  headers.set('Content-Length',String(range?.length??meta.size));
  if(request.method==='HEAD')return new Response(null,{headers});
  const object=await bucket.get(key,{...(range?{range}:{}),onlyIf:{etagMatches:meta.etag}});
  if(!object?.body)return new Response('Asset changed; reload',{status:412});
  return new Response(object.body,{status:range?206:200,headers,...(compressed?{encodeBody:'manual'}:{})});
}
