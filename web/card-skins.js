export const cardRanks = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
export const cardSuits = ['oros', 'copas', 'espadas', 'bastos'];
export const cardIds = cardSuits.flatMap(s => cardRanks.map(r => `${s}_${r}`));
const regions = {
  face: [25, 12, 308, 448], back: [357, 12, 310, 448],
  oros: [696, 86, 302, 300], copas: [45, 534, 268, 405],
  espadas: [415, 474, 190, 491], bastos: [730, 473, 230, 490],
  10: [38, 973, 250, 530], 11: [300, 970, 375, 537], 12: [673, 972, 337, 540],
};
let equippedDeck;
let ownedDecks=[];
export function syncCosmetics(user) {
  equippedDeck = user?.progression?.equipped?.deck;
  ownedDecks=user?.progression?.owned || [];
  const settings=user?.cosmeticSettings || {};
  document.body.dataset.tableSkin=user?.progression?.equipped?.table || 'table-emerald';
  document.body.dataset.deckSkin=equippedDeck || '';
  document.body.dataset.cardFinish=settings.finish || 'soft';
  document.body.dataset.graphicsQuality=settings.quality || 'auto';
  document.body.dataset.cardMotion=String(settings.motion!==false);
}
export function cardSkin() {
  if(equippedDeck)return ({'deck-classic':'classic','deck-antique':'antique','deck-emerald':'emerald','deck-royal':'royal'})[equippedDeck] || 'antique';
  try { return localStorage.getItem('game11-card-skin') === 'classic' ? 'classic' : 'antique'; }
  catch { return 'antique'; }
}
export function setCardSkin(value) {
  if (!['classic', 'antique'].includes(value)) return;
  localStorage.setItem('game11-card-skin', value);
}
function sprite(key, className = '') {
  const [x,y,w,h] = regions[key];
  // A viewBox alone can expose adjoining suits inside the letterbox of a wide button.
  const fit = key === 'face' || key === 'back' ? 'none' : 'xMidYMid meet';
  return `<svg class="antique-sprite ${className}" viewBox="0 0 ${w} ${h}" aria-hidden="true" preserveAspectRatio="${fit}"><svg width="${w}" height="${h}" overflow="hidden"><image x="-${x}" y="-${y}" href="/cards/antique/atlas.png" width="1024" height="1536"/></svg></svg>`;
}
export function suitEmblem(suit) {
  if (!cardSuits.includes(suit)) throw Error('Unknown suit');
  return sprite(suit, 'suit-emblem');
}
export function antiqueCard(id) {
  if (!cardIds.includes(id)) throw Error('Unknown card');
  const [suit, number] = id.split('_'), rank = Number(number);
  const corner = `<b>${rank}</b>${sprite(suit, 'corner-suit')}`;
  const center = rank < 10
    ? `<span class="antique-pips pips-${rank}">${Array.from({length:rank},()=>sprite(suit,'antique-pip')).join('')}</span>`
    : `<span class="antique-court">${sprite(rank)}${sprite(suit,'court-suit')}</span>`;
  return `<span class="antique-face" data-deck-card="${id}">${sprite('face', 'antique-paper')}<span class="antique-corner corner-top">${corner}</span>${center}<span class="antique-corner corner-bottom">${corner}</span></span>`;
}
export function deckBack() {
  return cardSkin() === 'antique' ? `<span class="antique-back">${sprite('back')}</span>` : `<img src="${cardSkin()==='classic'?'/images/emerald-frame.png':'/images/card-back-emerald-v2.png'}" alt="">`;
}
export function skinSettings() {
  return `<label for="card-skin">تصميم الكارطات</label><select id="card-skin">${[['antique','التراث المغربي'],['classic','التصميم الأصلي'],['emerald','نقش الزمرد'],['royal','الحافة الملكية']].filter(([id])=>['classic','antique'].includes(id)||ownedDecks.includes('deck-'+id)).map(([id,name])=>`<option value="${id}" ${cardSkin()===id?'selected':''}>${name}</option>`).join('')}</select><div class="skin-preview" aria-hidden="true">${antiqueCard('bastos_1')}${antiqueCard('oros_4')}${antiqueCard('copas_12')}</div><button class="menu-row" data-lounge="collection">المقتنيات والباكات</button>`;
}
