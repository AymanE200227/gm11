import {mountSpotlight} from './spotlight.js';

// Leave the existing form, validation, credentials and navigation under app.js.
export function mountWelcome(root){
  const auth=root.querySelector('main.auth');
  if(!auth)return;
  const panel=document.createElement('section');
  panel.className='lama-welcome';
  panel.setAttribute('aria-labelledby','welcome-hunt');
  panel.innerHTML=`
    <div class="welcome-stage">
      <video muted playsinline loop preload="none" poster="/images/medina-cover-v1.webp" data-preview="/previews/hunt.webm" data-manual aria-hidden="true"></video>
      <button type="button" data-preview-control aria-label="نشغّل اللقطة" hidden>▶</button>
      <div class="welcome-caption">
        <small>✦ &nbsp; من ألعاب اللمّة</small>
        <h2 id="welcome-hunt">مطاردة الفرقة</h2>
        <p>مطارد واحد ضد واحد حتى لربعة ديال الهاربين</p>
      </div>
    </div>
    <button type="button" data-trailer aria-haspopup="dialog">
      <img src="/forty/cover.webp" alt="" width="68" height="42">
      <span>سرّ الأربعين ورقة<small>تفرّج فالإعلان &nbsp; <bdi>00:48</bdi></small></span>
      <b aria-hidden="true">◀</b>
    </button>`;
  auth.prepend(panel);
  return mountSpotlight(panel);
}
