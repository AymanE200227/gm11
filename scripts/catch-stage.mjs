// Mirror only app-shell files and the integrity-checked Catch & Run payload.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,mkdtempSync} from 'node:fs';
import {dirname,relative,resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve('output/catch');
mkdirSync(root,{recursive:true});
const stage=mkdtempSync(join(root,'mobile-')),web=join(stage,'public');
const index=JSON.parse(readFileSync('web/games/catch-run/integrity.json'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function put(file){
 if(file.includes('..')||file.startsWith('/')||file.includes('\\'))throw Error(file);
 const to=join(web,file);
 mkdirSync(dirname(to),{recursive:true});copyFileSync(join('web',file),to);
}
const omit=new Set(readFileSync('web/.assetsignore','utf8').split(/\r?\n/).map(x=>x.slice(1)));
for(const path of execFileSync('git',['ls-files','-z','web/'],{encoding:'utf8'}).split('\0')){
 const file=path.slice(4);
 if(!file||/^(?:\.|games\/|downloads\/)/.test(file)||omit.has(file))continue;
 if(!/\.(?:html|js|css|png|svg|webp|json|gif|jpg|mp3|ogg|wav|webm|glb|woff2?)$/i.test(file))continue;
 put(file);
}
for(const file of ['game-focus.js','images/catch-run.webp','games/catch-run/integrity.json'])put(file);
for(const [key,value] of Object.entries(index)){
 const file='games/catch-run/'+key;
 const bytes=readFileSync('web/'+file);
 if(bytes.length!==value.bytes||digest(bytes)!==value.hash)throw Error('Integrity failed '+file);
 put(file);
}
const immutable=Object.keys(index).filter(k=>/\.[a-f0-9]{16}\.(glb|js)$/.test(k))
 .map(k=>'/games/catch-run/'+k+'\n  Cache-Control: public, max-age=31536000, immutable').join('\n');
writeFileSync(join(web,'_headers'),immutable+'\n/games/catch-run/daylight.json\n  Cache-Control: no-cache\n/games/catch-run/index.html\n  Cache-Control: no-cache\n/*\n  X-Robots-Tag: noindex, nofollow\n');
const config={
 name:'lama-catch-test-41e7d2e',account_id:'cf8bc0b763a5de7b2347994a60966100',
 main:'../../cloudflare/catch-staging.js',compatibility_date:'2026-10-14',compatibility_flags:['nodejs_compat'],
 workers_dev:true,preview_urls:false,assets:{directory:'./'+relative(root,web).replaceAll('\\','/'),binding:'ASSETS',
 html_handling:'none',run_worker_first:['/api/*','/health','/version.json','/downloads/*','/forty/seals.webm']},
 durable_objects:{bindings:[{name:'GAME11',class_name:'Game11'}]},
 migrations:[{tag:'stage-v1',new_sqlite_classes:['Game11']}]
};
// html_handling none keeps the explicit game URL. Forward the root separately.
config.assets.run_worker_first.push('/');
writeFileSync(join(root,'wrangler.json'),JSON.stringify(config,null,2));
console.log(stage,Object.keys(index).length,'verified Catch & Run files');
