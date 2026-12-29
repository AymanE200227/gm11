import {bakeCatchMeshes} from './catch-bake.mjs';
import {readFileSync,writeFileSync,existsSync,mkdirSync,copyFileSync,mkdtempSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {catchSoundNames} from './catch-sound.js';
export const target='web/games/catch-run';
const source='web/games/subway-runner';
const digest=b=>createHash('sha256').update(b).digest('hex');
export async function pack(bundle,layout,people,{install=true}={}){
 const stage=mkdtempSync('output/catch/pack-');
 const records={};
 function put(file,data){
  mkdirSync(dirname(join(stage,file)),{recursive:true});
  writeFileSync(join(stage,file),data);
  records[file]={bytes:Buffer.byteLength(data),hash:digest(data)};
 }
 const writeAsset=(base,bytes)=>{
  const file=base.replace(/(\.[^.]+)$/,'.'+digest(bytes).slice(0,16)+'$1');
  put(file,bytes);return file;
 };
 const previous=existsSync(target+'/daylight.json')?JSON.parse(readFileSync(target+'/daylight.json')):null;
 const art=name=>readFileSync(existsSync('output/catch/art/'+name)?'output/catch/art/'+name:target+'/assets/'+name);
 const paths={},inputs=[];
 for(const [key,path] of Object.entries(people)){
  const data=readFileSync(path);
  if(digest(data)!==layout.people[key])throw Error('Stale actor '+key);
  inputs.push([key,data,true]);
  paths[key]=writeAsset('assets/'+key+'.glb',data);
 }
 const assets={};
 const assetIds=['sidewalk','tram','tram-lod','date-palm','flag','limewash-wall','arched-door','medina-shopfront-lod','shutter-window','iron-balcony','striped-awning','souk-cart','zellige_pot','bougainvillea-lod','rug','carpet_barrier','carpet_barrier-lod','lantern'];
 if(layout.assets['teal-door-facade'])assetIds.push('teal-door-facade');
 for(const key of assetIds){
  const meta=layout.assets[key],path='output/riad/'+key+'-web.glb';
  const bytes=readFileSync(existsSync(path)?path:target+'/'+previous.assets[key].path);
  if(digest(bytes)!==meta.hash)throw Error('Stale scenery '+key);
  if(!['tram','carpet_barrier'].includes(key))inputs.push([key,bytes,false]);
  assets[key]={...meta,path:writeAsset('modules/'+key+'.glb',bytes)};
 }
 const detailBytes=await bakeCatchMeshes(inputs);
 const detail={path:writeAsset('assets/detail.bin',detailBytes),hash:digest(detailBytes)};
 const script=writeAsset('catch.js',bundle);
 const preload=[detail.path,...Object.values(paths),'assets/coin-ten.glb'].map(path=>
  '<link rel="preload" href="'+path+'" as="fetch" crossorigin>').join('');
 const html=readFileSync(source+'/index-648.html','utf8').replace('Subway Runner','Catch & Run')
  .replace('MEDINA NIGHTS','CATCH & RUN').replace('مطاردة المدينة','شدّ وهرب')
  .replace('</head>',preload+'<link rel="stylesheet" href="catch-options.css"></head>')
  .replace('<button id="start"', '<label class="catch-quality">جودة الرسومات <select id="catch-quality"><option value="high">عالية · تفاصيل أكثر</option><option value="standard">متوازنة · جودة ثابتة</option><option value="smooth">سلاسة · دقة عالية</option><option value="adaptive">تكيفية · تحسين بالذكاء الاصطناعي</option></select></label><button id="start"')
  .replace('assets/loading-cover.png','assets/cover.webp').replace('src="game.js"','src="'+script+'"');
 for(const file of ['game.css','chase.css','medina.css','assets/vehicle-materials-v1.webp','assets/coin-pickup.mp3','assets/night-market.mp3'])put(file,readFileSync(source+'/'+file));
 put('catch-options.css',readFileSync('scripts/catch-options.css'));
 for(const name of catchSoundNames)put('assets/sfx/'+name+'.wav',art('sfx/'+name+'.wav'));
 for(const name of ['cover.webp','coin-ten.glb','building_facade.webp','hassan_tower.webp','date_palm.webp','shield.webp','boost.webp'])put('assets/'+name,art(name));
 put('daylight.json',JSON.stringify({bundle:digest(bundle),master:layout.master,people:layout.people,emerald:layout.emerald,paths,assets,detail}));
 put('index.html',html);
 for(const [file,rec] of Object.entries(records))if(digest(readFileSync(join(stage,file)))!==rec.hash)throw Error(file);
 writeFileSync(stage+'/integrity.json',JSON.stringify(records,null,2));
 if(!install){console.log({stage,script,files:Object.keys(records).length});return;}
 // Install only changed files. Never delete older hashes here.
 const installed=join(target,'integrity.json');
 const prior=existsSync(installed)?JSON.parse(readFileSync(installed)):{};
 let changed=0;
 for(const file of [...Object.keys(records),'integrity.json']){
  const destination=join(target,file);
  if(records[file]&&records[file].hash===prior[file]?.hash&&existsSync(destination)&&digest(readFileSync(destination))===prior[file].hash)continue;
  mkdirSync(dirname(destination),{recursive:true});copyFileSync(join(stage,file),destination);changed++;
 }
 console.log({stage,script,changed,total:Object.values(records).reduce((n,f)=>n+f.bytes,0),files:Object.keys(records).length});
}
