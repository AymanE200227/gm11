import {createElement,ArrowUp,ArrowDown,ArrowLeft,ArrowRight} from 'lucide';

if(matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0) {
  const pressed=new Set(),owners=new Map(),mousePointers=new Set(),arrows=[ArrowUp,ArrowLeft,ArrowDown,ArrowRight];
  const keyData={KeyW:['w',87],KeyA:['a',65],KeyS:['s',83],KeyD:['d',68],ArrowUp:['ArrowUp',38],ArrowLeft:['ArrowLeft',37],ArrowDown:['ArrowDown',40],ArrowRight:['ArrowRight',39]};
  function signal(code,down) {
    const canvas=document.querySelector('canvas');if(!canvas)return;
    const [key,keyCode]=keyData[code];canvas.focus();
    canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key,keyCode,which:keyCode,bubbles:true,cancelable:true}));
    if(down)pressed.add(code);else pressed.delete(code);
  }
  const controls=document.createElement('nav');controls.className='gladi-touch-controls';controls.setAttribute('aria-label','تحكم اللعبة');
  for(const [keys,title] of [[['KeyW','KeyA','KeyS','KeyD'],'الحركة'],[['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'],'الضرب']]) {
    const group=document.createElement('div');group.className='gladi-pad';group.setAttribute('aria-label',title);
    keys.forEach((code,i)=>{
      const button=document.createElement('button');button.dataset.key=code;button.type='button';button.title=title+' '+['فوق','يسار','تحت','يمين'][i];button.setAttribute('aria-label',button.title);button.append(createElement(arrows[i]));
      button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);owners.set(e.pointerId,code);if(!pressed.has(code))signal(code,true);};
      for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>{if(owners.get(e.pointerId)!==code)return;owners.delete(e.pointerId);if(![...owners.values()].includes(code)&&pressed.has(code))signal(code,false);});
      group.append(button);
    });controls.append(group);
  }
  document.body.append(controls);
  for(const [pointer,mouse] of [['pointerdown','mousedown'],['pointermove','mousemove'],['pointerup','mouseup'],['pointercancel','mouseup']])document.addEventListener(pointer,event=>{
    if(event.pointerType!=='touch' || !event.target.matches('canvas'))return;
    if(pointer==='pointerdown')mousePointers.add(event.pointerId);
    if(pointer==='pointermove'&&!mousePointers.has(event.pointerId))return;
    if(pointer==='pointerup'||pointer==='pointercancel')mousePointers.delete(event.pointerId);
    event.target.dispatchEvent(new MouseEvent(mouse,{clientX:event.clientX,clientY:event.clientY,button:0,buttons:pointer==='pointerup'||pointer==='pointercancel'?0:1,bubbles:true,cancelable:true}));
  },true);
  const release=()=>{owners.clear();mousePointers.clear();for(const code of [...pressed])signal(code,false);const canvas=document.querySelector('canvas');canvas?.dispatchEvent(new MouseEvent('mouseup',{buttons:0,bubbles:true}));};
  addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
}
