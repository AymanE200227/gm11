// Visual QA for the recorded seed 23 launch. Traces belong to this frame only.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const path=process.argv[2]||'output/playwright/riad-1797877256114';
const target=process.argv[3]||join(process.env.USERPROFILE,'Downloads','Image ChatGPT 20 déc. 2026, 16_19_30.png');
const imgs=[target,join(path,'runner-0.png')].map(file=>'data:image/png;base64,'+readFileSync(file).toString('base64'));
const traces=[
 [[413,846],[423,823],[453,820],[464,852],[459,878],[506,894],[530,947],[535,1021],[513,1024],[498,959],[484,942],[484,1010],[491,1065],[472,1182],[435,1183],[427,1120],[422,1204],[447,1250],[439,1307],[421,1332],[401,1296],[403,1223],[371,1120],[377,1010],[382,970],[347,975],[342,946],[376,907],[410,881]],
 [[229,485],[236,478],[256,478],[262,486],[258,509],[290,517],[321,564],[317,592],[327,612],[301,620],[285,607],[305,591],[286,571],[281,627],[312,685],[334,718],[320,739],[289,715],[268,686],[248,660],[230,710],[235,788],[216,795],[191,765],[209,753],[202,691],[215,623],[209,589],[184,590],[179,569],[206,524],[233,508]]
];
mkdirSync('output/catch',{recursive:true});
const browser=await chromium.launch({channel:'msedge'});
try{
 const page=await browser.newPage({viewport:{width:1275,height:996}});
 await page.setContent('<style>body{background:#071c22;color:#f5f0dc;margin:15px;font:16px Segoe UI, sans-serif}main{display:flex;gap:15px}b{display:block;margin-bottom:10px}footer{font-size:15px;padding-top:12px}</style><main></main><footer></footer>');
 const measurements=await page.evaluate(async({imgs,traces})=>{
  const width=405,height=878,colors=['#ffbc42','#0bfaff'];
  const pics=await Promise.all(imgs.map(async src=>{const i=new Image();i.src=src;await i.decode();return i}));
  const shapes=traces.map((pts,i)=>{const p=new Path2D();for(const [x,y] of pts)p.lineTo(x*width/pics[i].width,y*height/pics[i].height);p.closePath();return p});
  let ctx;
  for(const [n,title] of ['01   Supplied reference','02   Live gameplay  /  seed 23','03   Overlay  /  gold target · cyan game'].entries()){
   const card=document.createElement('section'),can=document.createElement('canvas');
   card.innerHTML='<b>'+title+'</b>';card.append(can);document.querySelector('main').append(card);
   can.width=width;can.height=height;ctx=can.getContext('2d');
   ctx.drawImage(pics[n%2],0,0,width,height);
   if(n===2){
    ctx.globalAlpha=.5;ctx.drawImage(pics[1],0,0,width,height);ctx.globalAlpha=1;
    shapes.forEach((p,i)=>{ctx.strokeStyle=colors[i];ctx.lineWidth=2;ctx.stroke(p)});
   }
  }
  let both=0,union=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const [a,b]=shapes.map(p=>ctx.isPointInPath(p,x+.5,y+.5));
   both+=Number(a&&b);union+=Number(a||b);
  }
  const overlap=both/union;
  document.querySelector('footer').textContent='Approximate runner silhouette overlap (IoU) '+(100*overlap).toFixed(1)+'%   ·   Hand traces at captured poses, shield excluded. This measures pose and placement only.';
  return {overlap,both,union,sizes:pics.map(i=>[i.width,i.height])};
 },{imgs,traces});
 await page.screenshot({path:'output/catch/comparison.png'});
 writeFileSync('output/catch/overlap.json',JSON.stringify(measurements));
 console.log(measurements);
}finally{await browser.close()}
