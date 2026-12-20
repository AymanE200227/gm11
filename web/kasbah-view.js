import * as T from 'three';
import {Shield,Zap,createElement} from 'lucide';
import {huntAlive} from './hunt-simulation.js';

function paving(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  let seed=37;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  c.fillStyle='#916c56';c.fillRect(0,0,512,512);
  for(let j=0;j<24;j++)for(let i=-1;i<13;i++){
    const x=(i+(j%2)*.5)*512/12,y=j*512/24;
    c.fillStyle='hsl('+(21+rand()*12)+' 35% '+(65+rand()*17)+'%)';
    c.beginPath();c.roundRect(x,y,41.5,20.2,2);c.fill();
    c.fillStyle='#fff4db90';c.fillRect(x+2,y,38,1);
    for(let n=0;n<27;n++){c.fillStyle=rand()<.5?'#3c130f1c':'#ffffff24';c.fillRect(x+rand()*40,y+rand()*20,2,1)}
  }
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,32);t.anisotropy=4;return t;
}
export function kasbahView(scene,invoke,role){
  const t=paving(),street=new T.Mesh(new T.PlaneGeometry(8,128),new T.MeshStandardMaterial({map:t,roughness:.94}));
  street.rotation.x=-Math.PI/2;street.position.set(0,.049,-48);street.receiveShadow=true;scene.add(street);
  const field=new T.Mesh(new T.IcosahedronGeometry(1,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader:`varying float rim;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float rim;void main(){gl_FragColor=vec4(.12,.96,1.,.085+.88*pow(rim,2.));}`
  }));
  field.visible=false;scene.add(field);
  const ui=document.createElement('section');ui.id='kasbah';
  ui.innerHTML='<header><b></b><b></b><b></b></header><aside></aside><footer></footer>';
  document.body.append(ui);
  const css=document.createElement('style');
  css.textContent=`
  .ks .hud,.ks #hunt-hp,.ks .run-objective,.ks #experience-choice,.ks .character-choice,.ks #robot-choice{display:none!important}
  .ks .controls{bottom:max(12px,env(safe-area-inset-bottom));width:min(94%,420px);left:50%;transform:translateX(-50%);right:auto}
  .ks .controls button{background:#032235ba;border:1px solid #ffeeac88}
  .ks #audio-toggle{bottom:92px}
  #kasbah{position:fixed;inset:0;pointer-events:none;z-index:6;font-weight:800;direction:ltr}
  #kasbah[hidden]{display:none}
  #kasbah header{display:flex;gap:2%;margin:max(12px,env(safe-area-inset-top)) 4% 0;justify-content:center}
  #kasbah b,#kasbah aside{background:linear-gradient(162deg,#06435ce8,#071a31ee);color:white;box-shadow:0 2px 0 #f4c360;text-shadow:0 2px 2px #001e31;padding:8px 5px;font-size:clamp(14px,4vw,20px);border-radius:9px;text-align:center}
  #kasbah b{width:min(32%,150px);transform:skew(-9deg)}
  #kasbah aside{margin:8px auto;width:max-content;font-size:12px;padding:4px 12px}
  #kasbah footer{position:absolute;right:4%;bottom:max(100px,14%);display:grid;gap:15px}
  #kasbah button{border-radius:50%;width:clamp(54px,15vw,80px);aspect-ratio:1;pointer-events:auto;display:grid;place-items:center;background:radial-gradient(circle at 44% 38%,#058fbd,#00283f 72%);border:3px solid #7effff;box-shadow:0 0 14px #00dfffaa,inset 0 0 9px #1ae3ff;color:white}
  #kasbah button+button{background:radial-gradient(#ffbe16,#a13b01);border-color:#ffed8e;box-shadow:0 0 14px #ffa800}
  #kasbah button svg{width:72%;height:72%;fill:#ffffff55}
  #kasbah button:disabled{opacity:.72;filter:saturate(.4)}
  .ks #switch-role{color:#fbde88;background:#062d39d9;border:1px solid #f0cb69;border-radius:20px;padding:7px 18px;font:inherit;margin:8px}
  .ks #overlay[data-paused=true] #switch-role{display:none}
  .ks #collision-feedback{top:20%;font-size:14px}
  .ks #pause{position:fixed;top:76px;left:12px;z-index:8;background:#042a3dcc}
  @media(max-height:520px){#kasbah footer{bottom:15px}#kasbah button{width:47px}.ks #audio-toggle{bottom:20px}}
  `;
  document.head.append(css);document.body.classList.add('ks');ui.hidden=true;
  const switcher=document.createElement('button');
  switcher.type='button';switcher.id='switch-role';
  switcher.textContent=role?'نبدّل · نطارد':'نبدّل · نهرب';
  switcher.onclick=()=>{
    const url=new URL(location.href);
    url.searchParams.set('training',role?'catcher':'runner');
    location.replace(url.href);
  };
  document.querySelector('#start').after(switcher);
  const pause=document.querySelector('#pause');document.body.append(pause);pause.hidden=true;
  const buttons=[];
  if(role)for(const [key,icon] of [['shield',Shield],['boost',Zap]]){
    const b=document.createElement('button');b.setAttribute('aria-label',key==='shield'?'درع':'سرعة');
    b.onclick=()=>invoke(key);ui.querySelector('footer').append(b);buttons.push({key,b,svg:createElement(icon)});
  }
  const [label,clock,alive]=ui.querySelectorAll('b'),status=ui.querySelector('aside');
  label.textContent=role?'◆ الهارب':'◆ المطارد';
  let prev=-1;
  return (g,actors,active)=>{
    ui.hidden=pause.hidden=!active;
    if(!active)return;
    const p=g.members[role],s=Math.ceil((90000-g.elapsed)/1000);
    t.offset.y=(g.distance+(p.gap||0))%4/4;
    field.visible=p.shield>g.elapsed&&!p.caught;
    if(field.visible){field.position.copy(actors[role].root.position);field.position.y+=.93;field.scale.set(.79,1.12,.79).multiplyScalar(1+.035*Math.sin(g.elapsed*.014))}
    if(prev===Math.floor(g.elapsed/80))return;
    prev=Math.floor(g.elapsed/80);
    clock.textContent='◷ '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
    alive.textContent='♟ '+huntAlive(g)+'/3';
    status.textContent=role?(p.caught?'تشدّيتي':g.hands.some(h=>Math.abs(h.x-p.x)<.72)?'القبضة جاية · نقز':p.hp+' ♥  ·  '+p.gap.toFixed(1)+' m'):p.dealt+' · الضرر';
    for(const {key,b,svg} of buttons){
      const remaining=p[key+'Ready']-g.elapsed;
      b.disabled=remaining>0||p.caught;
      if(remaining>0)b.textContent=(remaining/1000).toFixed(1);
      else if(!b.contains(svg))b.replaceChildren(svg);
    }
  };
}
