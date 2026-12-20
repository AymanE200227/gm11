const arabicNumber = new Intl.NumberFormat('ar-MA-u-nu-latn');
export const formatNumber = value => arabicNumber.format(Number(value) || 0);

export function levelMeter(progression, className = 'royal-xp') {
  const xp = progression?.xp ?? 0;
  const next = progression?.next ?? 100;
  const start = Math.max(0, next - 100);
  return `<div class="${className}"><progress max="${next - start}" value="${Math.max(0, xp - start)}" aria-label="تقدم المستوى"></progress><small><bdi>${formatNumber(xp)} / ${formatNumber(next)}</bdi> نقطة ديال التجربة</small></div>`;
}

const highlights = [
  ['القطار المغربي','جري بين القطارات فالمدينة','data-arcade="sale-tram-unity"','blacian-portrait.png'],
  ['الرونضة','شدّ الوراق وسْبق لــ 41','data-game="ronda"'],
  ['بيار اللمة','نيشن مزيان وسالي اللون ديالك','data-game="pool"','coach-bilal.webp'],
  ['هز جوج','تحدّى صحابك فالكارطة المغربية','data-game="carta"'],
  ['مطاردة الفرقة','مطارد واحد ضد واحد حتى لربعة','data-game="hunt"','medina-cover-v1.webp','hunt.webm'],
];
export function royalLobby({user, active, esc, portrait, icon, art, musicEnabled, feature=0}) {
  const [heading,subtitle,action,hero,preview]=highlights[feature];
  const shortcuts = [
    ['data-lounge="collection"', 'Award', 'المقتنيات'],
    ['data-page="history"', 'History', 'الجولات'],
    ['data-lounge="rankings"', 'Trophy', 'الترتيب'],
    ['data-tournaments=""', 'Swords', 'البطولات'],
    ['data-royal-more', 'Ellipsis', 'المزيد'],
  ];
  const favorites = [
    ['ronda', 'الرونضة'], ['carta', 'هز جوج'], ['dama', 'الضامة'], ['tictactoe', 'إكس أو'],
  ];
  return `<main class="royal-lobby" aria-label="اللوبي">
    <div class="royal-stage">
      <section class="royal-top royal-panel" aria-label="حسابك ورصيدك">
        <div class="royal-player">
          <button class="royal-avatar" data-page="profile" aria-label="حسابي">${portrait(user)}</button>
          <div class="royal-identity"><strong><bdi>${esc(user.name)}</bdi></strong>
            <span class="royal-level">${icon('Crown')} المستوى ${formatNumber(user.progression?.level || 1)}</span>
            ${levelMeter(user.progression)}
          </div>
        </div>
        <div class="royal-top-actions">
          <button class="royal-friends icon-button" data-lounge="friends" aria-label="الصحاب">${icon('UsersRound')}</button>
          <button class="royal-notifications notification-bell icon-button" data-do="notifications" aria-label="الإشعارات">${icon('Bell')}</button>
          <button class="royal-settings icon-button" data-do="settings" aria-label="الإعدادات">${icon('Settings')}</button>
        </div>
        <div class="royal-currencies">
          <button class="royal-wallet balance" data-lounge="wallet" aria-label="رصيد الكوينز والمحفظة">
            ${icon('Coins')}<bdi id="coin-balance">${formatNumber(user.coins)}</bdi>
          </button>
          <button class="royal-gem-wallet" data-lounge="shop" aria-label="رصيد الجواهر والمتجر">
            ${icon('Gem')}<bdi>${formatNumber(user.progression?.gems)}</bdi>${icon('Plus')}
          </button>
          <button class="royal-music icon-button" data-do="toggle-music" aria-label="موسيقى اللوبي" aria-pressed="${musicEnabled}">
            ${icon(musicEnabled ? 'Music2' : 'VolumeX')}
          </button>
        </div>
      </section>

      <section class="royal-hero royal-panel spotlight-${feature}" aria-labelledby="royal-title">
        <span class="royal-filigree" aria-hidden="true"></span>
        ${preview?`<div class="royal-preview">
          <video muted playsinline loop preload="none" poster="/images/${hero}" data-preview="/previews/${preview}" aria-hidden="true"></video>
          <button type="button" data-preview-control aria-label="نشغّل اللقطة" hidden>▶</button>
        </div>`:hero?`<img class="royal-jester" src="/images/${hero}" alt="" fetchpriority="high" decoding="async">`:
          `<div class="hero-pack" aria-hidden="true">${['espadas_1','oros_12','copas_1'].map(id=>`<img src="/cards/s_${id}.png" alt="">`).join('')}</div>`}
        <div class="royal-hero-copy">
          <span class="royal-crest" aria-hidden="true">${icon('Crown')}</span>
          <h1 id="royal-title">${heading}</h1>
          <p>${subtitle}</p>
          <button class="royal-play" ${action}>${icon('Play')} يلا نلعبو</button>
          <div class="hero-switch" role="group" aria-label="ألعاب مختارة">${highlights.map(([label],n)=>`<button data-feature="${n}" aria-label="${label}" aria-pressed="${n===feature}"></button>`).join('')}</div>
          <button class="seals-preview" data-trailer aria-haspopup="dialog">
            <span>${icon('Play')}</span>
            <strong>سرّ الأربعين ورقة</strong>
            <small>تفرّج فالإعلان · <bdi>00:48</bdi></small>
          </button>
        </div>
      </section>
      ${active ? `<button class="primary royal-resume" data-room="${esc(active)}">${icon('Play')} نكمل الجولة ديالي</button>` : ''}

      <section class="royal-favorites" aria-labelledby="royal-games-heading">
        <div class="royal-section-heading"><h2 id="royal-games-heading">ألعاب اللمة</h2>
          <button class="royal-games" data-page="games">شوف الألعاب ${icon('ChevronLeft')}</button>
        </div>
        <div class="royal-quick-games">
          ${favorites.map(([id, label]) => `<button class="royal-quick-${id} royal-panel" data-game="${id}">
            ${art(id)}<span>${label}</span></button>`).join('')}
        </div>
      </section>

      <section class="royal-spotlight">
        <button class="royal-billiards royal-panel" data-game="pool">
          <img width="84" height="94" src="/images/coach-bilal.webp" alt="">
          <span><strong>بيار اللمة</strong><small>تدريب ولا أونلاين</small></span>
          ${icon('Play')}
        </button>
      <button class="royal-event-banner royal-panel" data-lounge="news">
        <span class="royal-event-icon">${icon('Gift')}</span>
        <span><strong>الجديد والهدايا</strong><small>شوف شنو كاين فاللمة</small></span>
        ${icon('ChevronLeft')}
      </button>
      </section>
      <nav class="royal-shortcuts" aria-label="اختصارات اللمة">
        ${shortcuts.map(([action, symbol, label]) => `<button ${action}>${icon(symbol)}<span>${label}</span></button>`).join('')}
      </nav>
    </div>
  </main>`;
}

