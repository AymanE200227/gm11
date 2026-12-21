// Create small runtime derivatives from individually supplied reference images.
import sharp from 'sharp';
import {join} from 'node:path';
import {mkdirSync} from 'node:fs';
const sources=process.argv[2]||'output/catch/pack-ref';
const dest='output/catch/art';
mkdirSync(dest,{recursive:true});
await sharp(join(sources,'ENV_01_teal_door_facade.png'))
 .extract({left:163,top:11,width:295,height:589}).resize({height:512})
 .webp({quality:91}).toFile(join(dest,'building_facade.webp'));
const tower=await sharp(join(sources,'ENV_06_hassan_tower.png'))
 .extract({left:193,top:13,width:225,height:595}).resize({height:512}).ensureAlpha()
 .raw().toBuffer({resolveWithObject:true});
for(let i=0;i<tower.data.length;i+=4){
 const [r,g,b]=tower.data.subarray(i,i+3);
 tower.data[i+3]=Math.round(255*Math.max(0,Math.min(1,(r-b-8)/23,(r-g-3)/12)));
}
await sharp(tower.data,{raw:tower.info}).webp({quality:91,alphaQuality:100})
 .toFile(join(dest,'hassan_tower.webp'));
for(const [file,name] of [['HUD_01_shield.png','shield'],['HUD_02_boost.png','boost']]){
 await sharp(join(sources,file)).extract({left:66,top:72,width:280,height:280})
  .resize(160,160).webp({quality:90}).toFile(join(dest,name+'.webp'));
}
