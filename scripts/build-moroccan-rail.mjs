import {access,copyFile,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import saleCatalog from '../web/sale-tram-assets.json' with {type:'json'};
import rabatCatalog from '../web/rabat-runner-assets.json' with {type:'json'};
import {medinaModels,medinaFabricMaps} from '../web/subway-clone-medina.js';
import {medinaRunnerAsset,medinaRunnerTextures,medinaMobileRunnerTextures} from '../web/subway-clone-medina-runner.js';

const legacy='web/games/subway-surfers-clone';
const game='web/games/moroccan-rail-runner';
const scenery=[
  ...Object.values(medinaModels).map(name=>name+'.glb'),
  ...medinaFabricMaps.map(name=>'materials/'+name),
];
const mobilePngOriginals=medinaMobileRunnerTextures.map(file=>file.replace(/\.webp$/,'.png'));
const runnerFiles=[medinaRunnerAsset,...medinaRunnerTextures,...medinaMobileRunnerTextures,...mobilePngOriginals];
const mapAssets=new Map(
  Object.entries({'sale-tram':saleCatalog,'rabat-landmarks':rabatCatalog}).flatMap(([map,catalog])=>
    Object.values(catalog).map(asset=>['assets/'+map+'/'+asset.file,asset])),
);
const mapFiles=[...mapAssets.keys()];
const allowed=new Set(['index.html','game.css','launch.js','game.js','index-644.html','launch-644.js','game-644.js','index-645.html','launch-645.js','game-645.js','cover.webp',...runnerFiles,
  ...scenery.map(file=>'assets/imperial-medina/'+file),...mapFiles]);

for(const entry of await readdir(game,{recursive:true})){
  const file=entry.replaceAll('\\','/');
  if(file==='unity-sale'||file.startsWith('unity-sale/'))continue;
  if(!allowed.has(file)&&![...allowed].some(path=>path.startsWith(file+'/')))throw Error('Unexpected public game asset: '+file);
}
await mkdir(game+'/assets/imperial-medina/materials',{recursive:true});
await mkdir('output',{recursive:true});
await Promise.all(runnerFiles.map(file=>access(game+'/'+file)));
await Promise.all([
  ...scenery.map(file=>copyFile(legacy+'/assets/medina/'+file,game+'/assets/imperial-medina/'+file)),
  copyFile(legacy+'/game.css',game+'/game.css'),
  copyFile(legacy+'/medina-menu.webp',game+'/cover.webp'),
  copyFile(legacy+'/medina-menu.webp','web/images/moroccan-rail-runner.webp'),
]);
const result=await build({
  entryPoints:['web/subway-clone-source.js'],define:{__MEDINA_PUBLIC__:'true'},
  outfile:game+'/game.js',bundle:true,minify:true,format:'iife',metafile:true,
});
const bundled=Object.values(result.metafile.outputs).flatMap(output=>Object.keys(output.inputs));
if(bundled.some(input=>/subway-clone-(assets|chasers)\.js$/.test(input)))throw Error('Private asset loader in public bundle');
await Promise.all([
  copyFile(game+'/game.js',game+'/game-645.js'),
  writeFile(game+'/index-645.html',(await readFile(game+'/index.html','utf8')).replace('src="launch.js"','src="launch-645.js"')),
  writeFile(game+'/launch-645.js',(await readFile(game+'/launch.js','utf8')).replace("'game.js'","'game-645.js'")),
]);
for(const file of [...scenery.filter(name=>name.endsWith('.glb')).map(name=>'assets/imperial-medina/'+name),...mapFiles]){
  const bytes=await readFile(game+'/'+file);
  const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  if([...gltf.buffers??[],...gltf.images??[]].some(item=>item.uri&&!item.uri.startsWith('data:')))throw Error('External dependency in '+file);
  const asset=mapAssets.get(file);
  if(asset){
    const digest=createHash('sha256').update(bytes).digest('hex');
    if(asset.sha256!==digest||!file.endsWith('-'+digest.slice(0,16)+'.glb'))throw Error('Invalid map asset content identity: '+file);
    for(const level of ['Near','Far'])if(!gltf.nodes.some(node=>node.name===level&&node.mesh!==undefined))throw Error('Missing '+level+' in '+file);
  }
}
await writeFile('output/moroccan-rail-bundle.json',JSON.stringify(result.metafile,null,2));
console.log('Moroccan Rail Runner: '+allowed.size+' release files, embedded GLB resources and Game11-only runtime loaders.');
