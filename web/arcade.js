import {poolOrientation,poolPlayer} from './pool-host.js';
import {gameFocus} from './game-focus.js';
import {validRunnerCharacter,DEFAULT_RUNNER} from './runner-character-catalog.js';
import {medinaAnimations} from './medina-animation-catalog.js';
const arcadeCdn='https://game11-downloads.game11.workers.dev';
export const arcadeGames = {
  'catch-run':{title:'شدّ وهرب',studio:'Catch & Run · تدريب ١ ضد ٣',hint:'نهرب أو نطارد · ضد الروبو',landscape:false,portrait:true,image:'/images/catch-run.webp',localPath:'/games/catch-run/index.html',route:'kasbah'},
  'moroccan-pool':{title:'بيار اللمة',studio:'بيار القهوة · تدريب محلي',hint:'ضد الروبو ولا جوج · بلا كوينز',landscape:true,image:'/pool-cover.svg',localPath:'/pool-practice.html'},
  'palace-chess':{title:'الشطرنج',studio:'تدريب محلي · جوج فنفس الجهاز',hint:'قصر الشطرنج · بلا كوينز',landscape:false,appMode:'chess',image:'/images/palace/palace-chess-corrected-v2.png'},
  'palace-parcheesi':{title:'البارشيسي',studio:'تدريب محلي · 4 ألوان فنفس الجهاز',hint:'نسخة لودو · بلا كوينز',landscape:false,appMode:'parcheesi',image:'/images/palace/palace-parcheesi.png'},
  'palace-xo':{title:'إكس أو 4 × 4',studio:'تدريب محلي · جوج فنفس الجهاز',hint:'4 فالصف تربح · بلا كوينز',landscape:false,appMode:'xo',image:'/images/palace/palace-xo-4x4.png'},
  gladihoppers:{title:'المبارزين',studio:'Gladihoppers · Dreamon Studios',hint:'اللعبة الأصلية · تحكم باللمس',landscape:true,image:'/images/gladihoppers.png'},
  'subway-runner':{title:'ألف ليلة وليلة',studio:'مطاردة المدينة',hint:'جري فالمدينة بالليل',landscape:false,image:'/images/medina-cover-v1.webp'},
  'kasbah':{title:'مطاردة القصبة',studio:'تدريب · واحد ضد ثلاثة',hint:'الدرع و السرعة · 1 ضد 3',landscape:false,image:'/images/kasbah.webp',entry:'/games/subway-runner/index-648.html',route:'kasbah'},
  'rabat-dawn':{title:'شروق الرباط',studio:'جري فمسار الترام · تدريب فابور',hint:'دُوز بين السويقات مع الشروق',landscape:false,image:'/images/rabat-dawn.webp',entry:'/games/subway-runner/index-648.html',route:'dawn'},
  'atlas-duel':{title:'مبارزة الأطلس',studio:'مبارزة جديدة · تدريب فابور',hint:'صدّ فالوقت وردّ الضربة',landscape:true,image:'/images/atlas-arena-cover-v1.webp',entry:'/games/game11-arena/index-duel.html'},
  'game11-arena':{title:'حلبة الأطلس',studio:'Lama marocaine Arena · تدريب',hint:'مبارزة بالسيف والترس',landscape:true,image:'/images/atlas-arena-cover-v1.webp'},
  'sale-tram-unity':{title:'سلا · نسخة Unity',studio:'Lama marocaine · Unity',hint:'جري فالترام · بلا كوينز',landscape:false,portrait:true,image:'/images/moroccan-rail-runner.webp',runnerPath:'/games/moroccan-rail-runner/unity-sale/index.html'},
};
const loadingErrors={
  local:'ما قدرناش نتّاصلو بالسيرفر المحلي ديال الألعاب. تأكد باللي Lama marocaine خدام وعاود جرّب.',
  assets:'شي ملفات ديال اللعبة ما تحمّلوش. عاود المحاولة.',
  graphics:'المتصفح ما قدرش يشغّل الرسومات ثلاثية الأبعاد.',
};
export class Arcade {
  constructor(icon,prepare,onClose) {
    Object.assign(this,{icon,prepare,onClose});
    this.dialog=document.createElement('dialog');this.dialog.className='arcade-dialog';
    this.dialog.game11Back=()=>{
      const frame=this.dialog.querySelector('.arcade-ready iframe');
      if(frame&&this.selected==='moroccan-pool')frame.contentWindow.postMessage({type:'pool-back'},location.origin);
      else this.dialog.close();
    };
    document.body.append(this.dialog);
    this.dialog.addEventListener('close',()=>{
      gameFocus.resume();
      this.generation++;clearTimeout(this.timeout);clearTimeout(this.fadeTimeout);this.dialog.replaceChildren();
      if(this.selected==='moroccan-pool')poolOrientation(false);
      else {window.Game11Native?.setLandscape(false);screen.orientation?.unlock?.();}
      window.Game11Native?.setImmersive?.(false);
      if(document.fullscreenElement===this.dialog)document.exitFullscreen?.().catch(()=>{});
      this.onClose?.();
    });
    this.dialog.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-arcade-close'))this.dialog.close();
      if(b.hasAttribute('data-arcade-retry'))this.open(this.selected);
      if(b.hasAttribute('data-arcade-fullscreen')){
        if(window.Game11Native?.setImmersive){this.immersive=!this.immersive;window.Game11Native.setImmersive(this.immersive);b.setAttribute('aria-pressed',String(this.immersive));}
        else if(document.fullscreenElement===this.dialog)document.exitFullscreen?.().catch(()=>{});
        else this.dialog.requestFullscreen?.().catch(()=>{});
      }
    });
    addEventListener('message',e=>{
      const frame=this.dialog.querySelector('iframe');
      if(!this.dialog.open||e.source!==frame?.contentWindow||e.origin!==this.origin)return;
      if(this.selected==='moroccan-pool'){
        if(e.data?.type==='pool-exit')return this.dialog.close();
        if(e.data?.type==='game11-arcade-ready')frame.contentWindow.postMessage({type:'pool-profile',player:poolPlayer(this.getUser?.())},location.origin);
      }
      if(e.data?.type==='game11-arcade-progress' && this.selected==='sale-tram-unity'){
        const progress=this.dialog.querySelector('.arcade-loading progress');
        if(!progress || !Number.isFinite(e.data.value) || e.data.value<=progress.value)return;
        progress.value=Math.min(1,e.data.value);
        this.dialog.querySelector('.arcade-loading output').textContent=Math.floor(100*progress.value)+'%';
        this.watchLoading();
      }
      if(e.data?.type==='game11-arcade-ready'){
        clearTimeout(this.timeout);
        const stage=frame.closest('.arcade-stage'),loading=stage?.querySelector('.arcade-loading');
        stage?.classList.add('arcade-ready');
        clearTimeout(this.fadeTimeout);
        this.fadeTimeout=setTimeout(()=>{if(loading?.isConnected)loading.hidden=true;},260);
        frame.focus();
      }
      if(e.data?.type==='game11-arcade-error')this.fail(e.data.reason);
      if(this.selected==='subway-runner'&&e.data?.type==='game11-runner-character'&&validRunnerCharacter(e.data.character))this.onCharacter?.(e.data.character);
    });
    addEventListener('game11-native-pause',()=>this.dialog.close());
    this.generation=0;
  }
  tile(id) {
    const g=arcadeGames[id];
    return `<button class="game-tile arcade-tile" data-arcade="${id}"><img class="arcade-cover" src="${g.image}" alt="" loading="lazy" decoding="async"><span class="practice-free">بلا كوينز</span><div class="tile-label"><div><h3>${g.title}</h3><small>${g.hint}</small></div><span class="tile-play" aria-hidden="true">${this.icon('Play')}</span></div></button>`;
  }
  watchLoading() {
    clearTimeout(this.timeout);
    this.timeout=setTimeout(()=>this.fail(),120000);
  }
  fail(reason) {
    gameFocus.resume();
    this.dialog.querySelector('iframe')?.remove();
    clearTimeout(this.timeout);clearTimeout(this.fadeTimeout);
    this.dialog.querySelector('.arcade-stage')?.classList.remove('arcade-ready');
    const box=this.dialog.querySelector('.arcade-loading');if(!box)return;
    const message=typeof reason==='string'&&Object.hasOwn(loadingErrors,reason)?loadingErrors[reason]:'ما قدرناش نحملو اللعبة. راجع الاتصال وعاود جرّب.';
    box.hidden=false;box.innerHTML=`<p>${message}</p><button class="secondary" data-arcade-retry>${this.icon('RotateCcw')}نعاود المحاولة</button>`;
  }
  async open(id='gladihoppers',training) {
    if(id==='catch-run'&&this.getBots?.()===false)return;
    const drill=id==='subway-runner'&&['runner','catcher'].includes(training)&&this.getBots?.()!==false;
    const g=drill?{...arcadeGames['rabat-dawn'],studio:training==='runner'?'تدريب مجاني · نهرب':'تدريب مجاني · نطارد'}:arcadeGames[id];if(!g)return;
    const generation=++this.generation;
    if(this.canLaunch&&!(await this.canLaunch()))return;
    if(generation!==this.generation)return;
    this.selected=id;clearTimeout(this.fadeTimeout);await this.prepare();
    if(generation!==this.generation)return;
    this.origin=(g.appMode||g.localPath)?location.origin:['localhost','127.0.0.1'].includes(location.hostname)?'http://127.0.0.1:3113':arcadeCdn;
    clearTimeout(this.timeout);
    this.immersive=false;
    const quality=['low','high'].includes(document.body.dataset.graphicsQuality)?document.body.dataset.graphicsQuality:'auto';
    const character=validRunnerCharacter(this.getCharacter?.())?this.getCharacter():DEFAULT_RUNNER;
    const path=g.localPath ?? g.runnerPath ?? (g.appMode ? '/palace-practice.html' : `/games/${id}/${["subway-runner","game11-arena"].includes(id)?"index-648.html":"index.html"}`);
    const url=new URL(path,this.origin);
    if(g.entry)url.pathname=g.entry;
    if(g.route)url.searchParams.set('route',g.route);
    if(drill)url.searchParams.set('training',training);
    if(!g.runnerPath&&id!=='catch-run')url.searchParams.set('quality',quality);
    if(g.appMode)url.searchParams.set('game',g.appMode);
    if(!g.runnerPath){
      url.searchParams.set('character',character);
      url.searchParams.set('bots',this.getBots?.()===false?'0':'1');
    }
    if(id==='subway-runner'||id==='rabat-dawn'){
      url.searchParams.set('track',this.getRunnerTrack?.()||'night-market');
      for(const [key,clip] of Object.entries(medinaAnimations(this.getMedinaAnimations?.())))url.searchParams.set('anim-'+key,clip);
    }
    this.dialog.innerHTML=`<header><button class="icon-button" data-arcade-close title="نرجع للمة" aria-label="نرجع للمة">${this.icon('ArrowRight')}</button><div><strong dir="ltr">${g.title}</strong><small>${g.studio}</small></div><button class="icon-button" data-arcade-fullscreen title="شاشة كاملة" aria-label="شاشة كاملة">${this.icon('Maximize')}</button></header><div class="arcade-stage"><iframe title="${g.title}" sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="autoplay; fullscreen; gamepad" referrerpolicy="no-referrer"></iframe><div class="arcade-loading" role="status"><img src="${g.image||'/images/lama.png'}" alt=""><strong dir="ltr">${g.title}</strong><progress aria-label="تحميل اللعبة"></progress><p>كنوجدو اللعبة…</p></div></div>`;
    if(id==='sale-tram-unity'){
      const loading=this.dialog.querySelector('.arcade-loading');
      loading.classList.add('tram-loading');
      loading.innerHTML=`
        <img src="/images/medina-cover-v1.webp" alt="">
        <div class="tram-title"><small dir="ltr">Lama marocaine</small><strong>ترام سلا</strong></div>
        <div class="tram-meter">
          <div><span>كنوجّدو السباق…</span><output dir="ltr">0%</output></div>
          <progress value="0" max="1" dir="ltr" aria-label="تحميل اللعبة"></progress>
        </div>`;
    }
    this.dialog.classList.toggle('arcade-portrait',g.portrait===true);
    const billiards=id==='moroccan-pool';
    this.dialog.classList.toggle('pool-arcade',billiards);
    if(!this.dialog.open)this.dialog.showModal();
    if(id==='catch-run')gameFocus.enter(this.dialog);
    else gameFocus.resume();
    if(billiards)poolOrientation(true);
    else window.Game11Native?.setLandscape(g.landscape);
    if(g.portrait&&this.origin.startsWith('http:')){
      let reason;
      try{
        const response=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(5000)});
        if(!response.ok)reason='assets';
      }catch{reason='local';}
      if(generation!==this.generation||!this.dialog.open)return;
      if(reason){this.fail(reason);return;}
    }
    this.watchLoading();
    this.dialog.querySelector('iframe').src=url.href;
  }
}
