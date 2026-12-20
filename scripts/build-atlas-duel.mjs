import {build} from 'esbuild';
import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';

// The original host remains byte-for-byte intact. Only the separate offline
// practice bundle links to the V2 implementations of these practice interfaces.
const variants={'game-audio-source':'atlas-duel-audio','arena-simulation':'atlas-duel','arena-animation':'atlas-duel-pose','arena-contact':'atlas-duel-contact'};
const stage=resolve('output','duel-build',String(Date.now()));
await mkdir(stage,{recursive:true});
const linked=new Set();
await build({entryPoints:['web/arena-source.js'],bundle:true,minify:true,format:'iife',outfile:resolve(stage,'duel.js'),
  plugins:[{name:'atlas-practice',setup(ctx){
    ctx.onResolve({filter:/^\.\/(arena-(simulation|animation|contact)|game-audio-source)\.js$/},args=>{
      if(args.importer!==resolve('web/arena-source.js'))return;
      const name=args.path.slice(2,-3);
      linked.add(name);
      return {path:resolve('web',variants[name]+'.js')};
    });
  }}]});
if(linked.size!==4)throw Error('Arena host interfaces changed');
const dir='web/games/game11-arena';
const template=await readFile(dir+'/index-648.html','utf8');
const html=template.replace('<script src="game.js"></script>','<script src="duel.js"></script>')
  .replace('<h1>حلبة الأطلس</h1>','<h1>مبارزة الأطلس</h1>')
  .replace('تدريب · بلا كوينز','صدّ فاللحظة الأخيرة باش ترد الضربة · تدريب مجاني');
if(!html.includes('src="duel.js"'))throw Error('Missing duel entry');
await writeFile(resolve(stage,'index-duel.html'),html);
for(const name of ['duel.js','index-duel.html']){
  const target=resolve(dir,name);
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const bytes=await readFile(resolve(stage,name));
  const old=await readFile(target).catch(e=>{if(e.code!=='ENOENT')throw e});
  if(old)await writeFile(resolve(stage,hash(old)+'-'+name),old);
  if(process.argv.includes('--install')&&!old?.equals(bytes))await copyFile(resolve(stage,name),target);
  console.log(name,bytes.length,hash(bytes));
}
console.log(stage);
