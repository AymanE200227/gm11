import {antiqueCard} from './card-skins.js';
export function cosmeticArt(item) {
  if(item.id==='deck-antique')return antiqueCard('oros_12');
  return `<img class="cosmetic-preview-image ${item.id==='deck-antique'?'cosmetic-atlas':''}" src="${item.preview}" alt="" loading="lazy">`;
}
export function cosmeticControls(settings,icon) {
  return `<form class="cosmetic-preferences"><label>جودة الرسومات<select name="quality">${[['auto','تلقائية'],['low','اقتصادية · صور ثابتة'],['high','عالية']].map(([id,name])=>`<option value="${id}" ${settings.quality===id?'selected':''}>${name}</option>`).join('')}</select></label><label>حافة الكارطة<select name="finish"><option value="soft" ${settings.finish==='soft'?'selected':''}>ناعمة</option><option value="foil" ${settings.finish==='foil'?'selected':''}>لمعة ذهبية</option></select></label><label>حركة الكارطات<input type="checkbox" name="motion" ${settings.motion!==false?'checked':''}></label><button class="secondary" type="submit">${icon('Save')} نحفظ المظهر</button></form>`;
}
export async function previewCosmetic(lounge,id) {
  const item=lounge.collectionItems.find(c=>c.id===id);
  if(!item)return;
  lounge.previewTrigger=[...lounge.dialog.querySelectorAll('[data-cosmetic-preview]')].find(button=>button.dataset.cosmeticPreview===id);
  const panel=lounge.dialog.querySelector('.cosmetic-preview');panel.hidden=false;
  const isTable=item.slot==='table',e=lounge.esc,i=lounge.icon;
  const settings=lounge.getUser()?.cosmeticSettings || {};
  const motion=settings.quality!=='low' && settings.motion!==false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const interactive=!!item.preview;
  panel.innerHTML=`<div class="preview-heading"><div><small>معاينة المقتنى</small><h3 id="cosmetic-preview-title" dir="auto">${e(item.name)}</h3></div><button class="icon-button" data-preview-close aria-label="نسد المعاينة">${i('X')}</button></div><p class="preview-description">${interactive?'عاين شكل الكارطات والبساط. المعاينة ما كتبدلش المقتنى المفعّل.':'هاد المقتنى بنفس الرسم الأصلي ديالو. التفعيل كيبقى من بطاقة المقتنى.'}</p>${interactive?`<pack-preview count="7" aria-label="معاينة ${e(item.name)}" back="${isTable?'/images/card-back-emerald-v2.png':item.id==='deck-antique'?'/cards/antique/atlas.png':item.preview}" surface="${isTable?item.preview:'/images/table-felt-v2.png'}" quality="${settings.quality || 'auto'}"><img src="${item.preview}" alt="${e(item.name)}"></pack-preview>`:`<div class="cosmetic-static-preview" role="img" aria-label="${e(item.name)}">${lounge.collectionArt(item)}${item.slot==='title'?`<strong>${e(item.name)}</strong>`:''}</div>`}<div class="actions">${interactive?`<button class="secondary" data-preview-drop ${motion?'':'disabled'}>${i('Layers3')} نجرب التوزيع</button>`:''}<button class="secondary" data-preview-close>${i('ArrowRight')} نرجع للمجموعة</button></div>${interactive && !motion?'<small class="preview-motion-note">المعاينة ثابتة حسب إعدادات الجودة أو تقليل الحركة.</small>':''}`;
  panel.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  panel.focus({preventScroll:true});
  if(interactive)await import('./pack-preview.js');
}
let previewModule;
export function enhanceTableStock(retained,skin,count) {
  const stock=document.querySelector('.card-table .original-stock');
  if(!stock || document.body.dataset.graphicsQuality==='low')return;
  const back=skin==='antique'?'/cards/antique/atlas.png':skin==='classic'?'/images/emerald-frame.png':'/images/card-back-emerald-v2.png';
  const node=retained || document.createElement('pack-preview');
  node.setAttribute('stock','');node.setAttribute('aria-hidden','true');node.setAttribute('back',back);
  node.setAttribute('count',String(Math.min(12,count)));node.setAttribute('quality',document.body.dataset.graphicsQuality || 'auto');
  stock.append(node);
  previewModule ||= import('./pack-preview.js').catch(()=>null);
}
