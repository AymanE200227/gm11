const preferenceKey='lama.catch.graphics';
const valid=value=>value==='high'||value==='standard'||value==='adaptive'||value==='smooth';

export function catchQuality(requested){
  if(valid(requested))return requested;
  try{
    const saved=localStorage.getItem(preferenceKey);
    if(valid(saved))return saved;
  }catch{}
  return globalThis.matchMedia?.('(pointer: coarse)').matches?'smooth':'high';
}

export function mountCatchQuality(quality){
  const picker=document.querySelector('#catch-quality');
  if(!picker)return;
  picker.value=quality;
  picker.addEventListener('change',()=>{
    if(!valid(picker.value)||picker.value===quality)return;
    try{localStorage.setItem(preferenceKey,picker.value)}catch{}
    const next=new URL(location.href);
    next.searchParams.set('quality',picker.value);
    location.replace(next);
  });
}
