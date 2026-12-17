import { antiqueCard, cardSkin } from './card-skins.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const moving = new Set();
const centerX = rect => rect.x + rect.width / 2;
const centerY = rect => rect.y + rect.height / 2;

function stopFlights() {
  for (const motion of moving) motion.cancel();
  moving.clear();
}

function animate(node, frames, duration, delay = 0, remove = false) {
  const easing = frames[0].easing ? 'linear' : 'cubic-bezier(.22,.69,.32,1)';
  const motion = node.animate(frames, { duration, delay, fill: 'backwards', easing });
  moving.add(motion);
  motion.onfinish = motion.oncancel = () => {
    moving.delete(motion);
    if (remove) node.remove();
  };
}

export function captureCards() {
  const previous = new Map();
  const table = document.querySelector('.original-table');
  if (!table) return previous;
  previous.scroll = table.querySelector('.hand').scrollLeft;
  previous.backs = [...table.querySelectorAll('.original-backs')].map(row => row.childElementCount);
  previous.actor = table.querySelector('.has-turn .original-backs')?.getBoundingClientRect();
  previous.status = table.querySelector('.original-status').textContent;
  for (const node of table.querySelectorAll('[data-card-id]')) {
    previous.set(node.dataset.cardId, {
      node, rect: node.getBoundingClientRect(), hand: !!node.closest('.hand')
    });
  }
  return previous;
}

function travel(node, origin, delay, dealing) {
  const end = node.getBoundingClientRect();
  const clip = node.parentElement.getBoundingClientRect();
  if (centerX(end) < clip.left || centerX(end) > clip.right || centerY(end) < clip.top || centerY(end) > clip.bottom) return;
  const dx = centerX(origin) - centerX(end), dy = centerY(origin) - centerY(end);
  const start = Math.min(1.3, origin.width / end.width);
  const flip = dealing && node.matches('.playing-card');
  const arc = Math.min(42, Math.hypot(dx, dy) * .13);
  // Leave scroll containers intact. A copy can cross their clipping edges.
  const face = document.createElement('div');
  face.className = 'playing-card card-flight';
  face.setAttribute('aria-hidden', 'true');
  if (node.matches('.playing-card')) face.innerHTML = node.innerHTML;
  else face.append(node.cloneNode(true));
  Object.assign(face.style, {
    left: centerX(end) - node.offsetWidth / 2 + 'px', top: centerY(end) - node.offsetHeight / 2 + 'px',
    width: node.offsetWidth + 'px', height: node.offsetHeight + 'px', transform: getComputedStyle(node).transform
  });
  document.body.append(face);
  const duration = dealing ? 290 : 340;
  animate(node, [{opacity:0},{opacity:0}], duration, delay);
  animate(face, [
    { translate: `${dx}px ${dy}px`, scale: start, rotate: '-9deg', transform:flip?'perspective(600px) rotateY(88deg)':getComputedStyle(node).transform, opacity: dealing ? 0 : 1 },
    { translate: `${dx * .47}px ${dy * .47 - arc}px`, scale: 1.1, rotate: '4deg', transform:'perspective(600px) rotateX(14deg) rotateY(-8deg)', opacity: 1, offset: .46 },
    { translate: '0px 2px', scale: .98, rotate: '0deg', offset: .87 },
    { translate: '0px 0px', scale: 1, rotate: '0deg' }
  ], duration, delay, true);
}

// Capture cards disappear from both server lists. Keep only inert visual copies
// until the played face lands and the stack slides to the winning hand.
function collect(table, previous, card, taken, origin, local) {
  const pivot = taken.find(([id]) => id.split('_')[1] === card.split('_')[1]);
  if (!pivot) return;
  const center = pivot[1].rect;
  const goal = table.querySelector(local ? '.original-own .original-name' : '.original-opponent .original-name').getBoundingClientRect();
  const played = document.createElement('div');
  const [suit, rank] = card.split('_');
  played.innerHTML = cardSkin() === 'antique' ? antiqueCard(card) :
    `<span class="card-art suit-${suit} rank-${rank}"></span>`;
  const stack = [...taken.map(([, entry]) => entry), { node: played, rect: origin }];
  stack.forEach(({node, rect}, index) => {
    const copy = document.createElement('div');
    copy.className = 'playing-card card-flight';
    copy.innerHTML = node.innerHTML;
    copy.setAttribute('aria-hidden', 'true');
    Object.assign(copy.style, {
      left: center.x + 'px', top: center.y + 'px', width: center.width + 'px', height: center.height + 'px'
    });
    document.body.append(copy);
    const position = r => `translate(${centerX(r) - centerX(center)}px,${centerY(r) - centerY(center)}px)`;
    const start = position(rect) + ` scale(${rect.width / center.width})`;
    const pile = `translate(${index * 2}px, ${-index * 3}px) rotate(${index * 4}deg)`;
    animate(copy, [
      { transform: start, easing: 'ease-out' },
      { transform: node === played ? pile : start, offset: .32, easing: 'ease-in-out' },
      { transform: pile, offset: .56, easing: 'ease-in' },
      { transform: position(goal) + ' scale(.42) rotate(12deg)', opacity: 0 }
    ], 640, 0, true);
  });
}

export function restoreCards(previous, event) {
  const table = document.querySelector('.original-table');
  if (!table) { stopFlights(); return; }
  const hand = table.querySelector('.hand');
  const stock = table.querySelector('.original-stock');
  const finished = !!table.parentElement.querySelector('.result');
  if (finished) table.querySelector('.has-turn')?.classList.remove('has-turn');
  const localTurn = !finished && (!!hand.querySelector('.playable') || !stock.disabled);
  table.classList.toggle('local-turn', localTurn);
  if (localTurn && !table.classList.contains('salon')) table.querySelector('.original-own .original-name').prepend('نوبتك  ◆  ');
  const ronda = table.classList.contains('original-ronda');
  const opening = !previous.backs || (ronda && previous.status.split('·')[0] !== table.querySelector('.original-status').textContent.split('·')[0]);
  const reduced = reducedMotion.matches || document.hidden || document.body.classList.contains('quiet-effects') || document.body.dataset.cardMotion === 'false';
  if (reduced || event || opening) stopFlights();

  // Preserve live nodes across the immediate second render after a local tap.
  for (const fresh of table.querySelectorAll('[data-card-id]')) {
    const old = previous.get(fresh.dataset.cardId);
    if (opening || !old || old.hand !== hand.contains(fresh) || old.node.innerHTML !== fresh.innerHTML) continue;
    for (const attr of [...old.node.attributes]) {
      if (attr.name !== 'style' && !fresh.hasAttribute(attr.name)) old.node.removeAttribute(attr.name);
    }
    for (const attr of fresh.attributes) old.node.setAttribute(attr.name, attr.value);
    fresh.replaceWith(old.node);
  }
  const cards = [...hand.children];
  cards.forEach((node, i) => {
    const spread = cards.length>8 ? 0 : 8;
    const f = (i - (cards.length - 1) / 2) / Math.max(1,(cards.length - 1) / 2);
    const angle = f * spread;
    node.style.setProperty('--curve', (spread * f * f) + '%');
    node.style.setProperty('--tilt', angle + 'deg');
  });
  if (!opening) hand.scrollLeft = previous.scroll;
  const faces = [...table.querySelectorAll('[data-card-id]')];
  const dealt = cards.filter(node => opening || !previous.get(node.dataset.cardId)?.hand);
  const batch = opening || (ronda && dealt.length === 3);
  if (batch && dealt.length && !document.hidden && !finished) {
    document.dispatchEvent(new CustomEvent('game11-card-deal'));
  }
  if (reduced || (opening && finished) || (!opening && !event)) return;
  const deck = stock.getBoundingClientRect();
  const rows = [...table.querySelectorAll('.original-backs')];
  const old = previous.get(event?.card);
  const origin = old?.rect || previous.actor || rows[0].getBoundingClientRect();
  const delay = !opening && batch ? 300 : 0;
  if (!opening && ronda && event?.card && ['capture','sweep'].includes(event.type)) {
    const ids = new Set(faces.map(node => node.dataset.cardId));
    const taken = [...previous].filter(([id, entry]) => !entry.hand && !ids.has(id));
    collect(table, previous, event.card, taken, origin, !!old?.hand);
  }
  if (opening) dealt.push(...table.querySelectorAll('.table-cards .playing-card'));
  dealt.forEach((node, i) => travel(node, deck, delay + Math.min(i, 8) * 64, true));
  rows.forEach((row, index) => {
    const added = [...row.children].slice(batch ? 0 : previous.backs[index]);
    added.forEach((node, i) => travel(node, deck, delay + 32 + i * 64, true));
  });
  if (opening) return;
  for (const node of faces) {
    const id = node.dataset.cardId;
    if (id === event.card) {
      travel(node, origin, 0, false);
    } else if (previous.has(id)) {
      const before = previous.get(id).rect, after = node.getBoundingClientRect();
      const dx = centerX(before) - centerX(after), dy = centerY(before) - centerY(after);
      if (Math.hypot(dx, dy) > 2) animate(node, [{translate:`${dx}px ${dy}px`}, {translate:'0px 0px'}], 230);
    }
  }
}

addEventListener('pagehide', stopFlights);
document.addEventListener('visibilitychange', stopFlights);
reducedMotion.addEventListener('change', stopFlights);

export function captureBoardPieces() {
  return new Map([...document.querySelectorAll('[data-square] .piece')].map(node=>[Number(node.parentElement.dataset.square),node.getBoundingClientRect()]));
}
export function restoreBoardPieces(previous,event) {
  if(!event || matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.cardMotion==='false' || document.body.classList.contains('quiet-effects'))return;
  const before=previous.get(event.from),piece=document.querySelector(`[data-square="${event.to}"] .piece`);
  if(before && piece) {
    const after=piece.getBoundingClientRect();piece.style.position='relative';piece.style.zIndex='3';
    piece.animate([{transform:`translate(${before.x+before.width/2-after.x-after.width/2}px,${before.y+before.height/2-after.y-after.height/2}px)`},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.65,.3,1)'});
  }
  if(Number.isInteger(event.cell))document.querySelector(`[data-cell="${event.cell}"]`)?.animate([{transform:'scale(.88)',opacity:.6},{transform:'none',opacity:1}],{duration:170,easing:'ease-out'});
}
