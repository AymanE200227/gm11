import {radioTracks} from './radio-catalog.js';
import {skinSettings} from './card-skins.js';
import {selectableRunnerCharacters as runnerCharacters} from './runner-character-catalog.js';
import {runnerRadioTracks} from './runner-radio-catalog.js';
import {medinaAnimationSlots,medinaAnimations,medinaRunnerClips} from './medina-animation-catalog.js';
export function settingsView(section,{icon,esc,music,sounds,user,portrait,endpoint,version}) {
  const groups=[['audio','AudioLines','الصوت والموسيقى','الراديو، صوت اللعب'],['appearance','Palette','المظهر والتحكم','الكارطات والحركة'],['notifications','Bell','الإشعارات','الصوت ومحتوى الرسائل'],['privacy','ShieldCheck','الخصوصية والأمان','الحساب والكاميرا والميكرو'],['app','Smartphone','التطبيق','التحديث والاتصال']];
  const toggle=(id,label,on)=>`<label class="preference-row" for="${id}"><span>${label}</span><input type="checkbox" id="${id}" ${on?'checked':''}></label>`;
  const title=groups.find(g=>g[0]===section)?.[2] || 'الإعدادات';
  let body='';
  if(section==='main')body=groups.map(([key,symbol,label,description])=>`<button class="settings-destination" data-settings-page="${key}">${icon(symbol)}<span><strong>${label}</strong><small>${description}</small></span>${icon('ChevronLeft')}</button>`).join('');
  if(section==='audio')body=`${toggle('music-toggle','راديو اللمة',music.enabled)}<label class="control-label" for="music-volume">علو الموسيقى</label><input id="music-volume" type="range" min="0" max="0.3" step="0.01" value="${music.volume}"><div class="radio-controls"><select id="radio-track" aria-label="الموسيقى">${radioTracks.map(t=>`<option value="${t.id}" ${t.id===music.track?'selected':''}>${t.name}</option>`).join('')}</select><button class="icon-button" data-do="radio-next" title="الموسيقى الجاية" aria-label="الموسيقى الجاية">${icon('SkipForward')}</button></div>${user?.isAdmin?`<button class="secondary full" data-do="radio-default">${icon('Radio')} نعتمد الموسيقى للعب</button>`:''}${toggle('sound-toggle','مؤثرات اللعب',sounds.enabled)}<label class="control-label" for="sound-volume">علو المؤثرات</label><input id="sound-volume" type="range" min="0" max="1" step="0.05" value="${sounds.volume}">`;
  if(section==='appearance')body=`${skinSettings()}<label class="runner-character-setting" for="runner-character-setting">شخصية المطاردة<select id="runner-character-setting">${runnerCharacters.map(c=>`<option value="${c.id}" ${user?.runnerCharacter===c.id?'selected':''}>${c.name}</option>`).join('')}</select></label>${toggle('quiet-effects','نقص الحركة والمؤثرات',document.body.classList.contains('quiet-effects'))}<p class="settings-note">اللغة الحالية: الدارجة المغربية</p>`;
  if(section==='appearance'&&user?.isAdmin){
    const defaults=medinaAnimations(user.medinaAnimations);
    const labels=new Map([...medinaRunnerClips,['procedural','التعثر الخفيف']]);
    body+=toggle('practice-bots','نسمح بالتدريب مع الروبو',user.practiceBots!==false);
    body+=toggle('games-maintenance','نسدّ الألعاب مؤقتاً للصيانة',user.gamesMaintenance===true);
    body+=`<div class="settings-section"><h3>حركات عدّاء السكة</h3>${medinaAnimationSlots.map(([key,label,options])=>`
      <label class="control-label" for="medina-anim-${key}">${label}</label>
      <select id="medina-anim-${key}" data-medina-animation="${key}">${options.map(clip=>`
        <option value="${clip}" ${clip===defaults[key]?'selected':''}>${labels.get(clip)}</option>`).join('')}</select>
    `).join('')}<button class="secondary full" data-do="medina-animations-save">${icon('Save')} نحفظ الحركات</button></div>`;
  }
  if(section==='audio'&&user?.isAdmin)body+=`<label class="control-label" for="runner-radio-track">موسيقى المطاردة والسباق وعدّاء السكة</label><select id="runner-radio-track">${runnerRadioTracks.map(t=>`<option value="${t.id}" ${t.id===user.runnerTrack?'selected':''}>${t.name}</option>`).join('')}</select><button class="secondary full" data-do="runner-radio-default">${icon('Radio')} نعتمد هاد الموسيقى</button>`;
  if(section==='notifications') {
    const native=!!window.Game11Native?.requestNotifications;
    const permission=window.Game11Native?.notificationStatus?.();
    body=`${toggle('chat-notifications','صوت رسائل جديدة',localStorage.getItem('game11-chat-notifications')!=='off')}${toggle('notification-preview','نبين محتوى الرسالة',localStorage.getItem('game11-notification-preview')!=='off')}${native?toggle('phone-notifications','إشعار الهاتف والتطبيق محلول',localStorage.getItem('game11-phone-notifications')==='on'):'<p class="settings-note">إشعارات الهاتف كتضبطهم من نسخة Android.</p>'}${permission?`<p class="settings-note">إذن الهاتف: ${permission==='granted'?'مسموح':'مازال ما مسموحش'}</p>`:''}<div class="service-status">${icon('Info')}<p>ملي التطبيق مسدود، إشعارات الهاتف مازال ما خداماش.</p></div>`;
  }
  if(section==='privacy')body=`<div class="settings-section"><h3>الحساب</h3><button class="settings-destination" data-do="edit-profile">${icon('UserRound')}<span><strong>نبدل معلوماتي</strong><small>السمية، الصورة والنبذة</small></span>${icon('ChevronLeft')}</button><button class="settings-destination" data-do="support">${icon('Headset')}<span><strong>الدعم الخاص</strong><small>مساعدة الدخول وكلمة السر</small></span>${icon('ChevronLeft')}</button></div><div class="settings-section"><h3>الكاميرا والميكرو</h3><p class="settings-note">ما كيتشعلو حتى تختار تدخل للمكالمة. ملي كتسدها، كيتوقف التسجيل.</p><p class="settings-note">تقدر تبدل أذونات التطبيق من إعدادات الهاتف.</p></div>`;
  if(section==='app')body=`<div class="app-version">${icon('Smartphone')}<span>Lama marocaine <bdi>${esc(version)}</bdi></span></div>${toggle('auto-update','نقلب تلقائيا على التحديثات',localStorage.getItem('game11-auto-update')!=='off')}<button class="secondary full" data-do="update-app">${icon('Download')} نقلب على تحديث</button><p class="settings-note">Android كيطلب الموافقة باش يثبت النسخة الجديدة.</p><details class="advanced-settings"><summary>إعدادات الاتصال المتقدمة</summary><form id="settings"><label for="server">عنوان السيرفر</label><input id="server" name="server" dir="ltr" type="url" value="${esc(endpoint)}" required><button class="primary full">${icon('Save')} نحفظ الاتصال</button></form></details>`;
  const account = section === 'main' && user ? `<div class="settings-profile-preview royal-panel">
    <span class="avatar">${portrait(user)}</span><div><strong><bdi>${esc(user.name)}</bdi></strong><small>حساب اللمة</small></div>
  </div>` : '';
  return `<section data-settings-root="${section}"><header class="panel-heading"><button class="icon-button" ${section==='main'?'data-do="close"':'data-settings-page="main"'} aria-label="نرجع" title="نرجع">${icon('ArrowRight')}</button><h2>${title}</h2></header><div class="settings-content">${account}${body}</div></section>`;
}
