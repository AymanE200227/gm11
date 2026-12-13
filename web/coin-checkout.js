const statuses = {
  draft: 'تسنى الوصل', pending: 'قيد المراجعة', held: 'موقوف مؤقتاً',
  rejected: 'مرفوض', approved: 'مقبول', cancelled: 'ملغى',
};
const providers = {
  cih: ['CIH Bank', '/images/payment-cih.png'],
  cashplus: ['Cash Plus', '/images/payment-cashplus.png'],
  orange: ['Orange Money', '/images/payment-orange.png'],
};

function brand(id) {
  const [name, image] = providers[id];
  return `<span class="transfer-brand"><img alt="" src="${image}"><bdi>${name}</bdi></span>`;
}
const price = order => `<bdi>${order.coins}</bdi> كوينز · <bdi>${order.mad} DH</bdi>`;
const version = order => `<input type="hidden" name="version" value="${order.version}">`;

async function makeProof(file) {
  if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024)
    throw Error('اختار صورة JPG أو PNG أو WebP أقل من 8MB');
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d', {alpha: false});
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.9, 0.8, 0.7]) {
      const base64 = canvas.toDataURL('image/jpeg', quality).split(',')[1];
      if (base64 && base64.length <= 320000) return base64;
    }
    throw Error('الصورة كبيرة بزاف. اختار لقطة أبسط وواضحة ديال الوصل');
  } catch (error) {
    if (error.name === 'EncodingError') throw Error('الصورة ما تقراتش. اختار صورة أخرى');
    throw error;
  } finally { URL.revokeObjectURL(url); }
}

function orderCard(order, esc) {
  const canEdit = ['draft', 'held', 'rejected'].includes(order.status) && (order.submissions || 0) < 8;
  const form = canEdit ? `<form class="transfer-form" data-coin-order="${esc(order.id)}">${version(order)}
    <label>صورة الوصل<input name="proof" type="file" accept="image/jpeg,image/png,image/webp" ${order.hasProof ? '' : 'required'}></label>
    <label>${order.hasProof ? 'شكاية أو توضيح على الوصل' : 'ملاحظة (اختيارية)'}<textarea rows="2" name="note" maxlength="300" dir="auto"></textarea></label>
    <button class="primary" type="submit">${order.status === 'draft' ? 'نصيفط الوصل للمراجعة' : 'نعاود نصيفط الطلب'}</button>
  </form>` : '';
  return `<article class="transfer-card"><div class="transfer-heading">${brand(order.provider)}<span class="status">${statuses[order.status]}</span></div>
    <strong>${price(order)}</strong><small>الطلب <bdi>${esc(order.id.slice(0, 8))}</bdi></small>
    ${order.reason ? `<p dir="auto">${esc(order.reason)}</p>` : ''}
    ${order.status === 'draft' ? `<div class="transfer-destination"><p>حوّل نفس المبلغ لهاد المستفيد، وخلي الوصل ديالك.</p>
      <strong><bdi>${esc(order.recipient.name)}</bdi></strong><label>${order.recipient.kind === 'rib' ? 'RIB' : 'رقم حساب المحفظة'}
      <input readonly dir="ltr" value="${esc(order.recipient.account)}"></label></div>` : ''}
    ${order.note ? `<small dir="auto">${esc(order.note)}</small>` : ''}
    ${form}
    ${order.status === 'draft' ? `<button type="button" class="text-button" data-coin-cancel="${esc(order.id)}" data-version="${order.version}">نلغي طلب ما تخلّصش</button>` : ''}
  </article>`;
}

export function renderCoinCheckout(data, esc) {
  return `<section class="transfer-checkout"><h3>نشري كوينز</h3><div class="transfer-packs">${data.packs.map(pack =>
    `<div><strong><bdi>${pack.coins}</bdi> كوينز</strong><span><bdi>${pack.mad} DH</bdi></span></div>`).join('')}</div>
    ${data.methods.length ? `<form class="transfer-form" data-coin-create>
      <label>السمية الكاملة ديال اللي غادي يخلّص<input name="buyerName" minlength="3" maxlength="100" autocomplete="name" required dir="auto"></label>
      <label>الباقة<select name="pack">${data.packs.map(p => `<option value="${p.id}">${p.coins} كوينز · ${p.mad} DH</option>`).join('')}</select></label>
      <fieldset><legend>طريقة الأداء</legend><div class="transfer-methods">${data.methods.map((m, index) =>
        `<label><input type="radio" name="provider" value="${esc(m.id)}" ${index === 0 ? 'checked' : ''} required>${brand(m.id)}</label>`).join('')}</div></fieldset>
      <button class="primary" type="submit">نفتح الطلب ونشوف تفاصيل التحويل</button>
      <small>الكوينز كيزادو من بعد ما تأكد الإدارة التوصل بالفلوس. غطي المعلومات البنكية اللي ما محتاجاش فالصورة.</small>
    </form>` : `<p>الأداء بالتحويل ما متاحش دابا.</p><div class="transfer-methods">${Object.keys(providers).map(brand).join('')}</div>`}
    <h3>طلباتي</h3>${data.items.map(order => orderCard(order, esc)).join('') || '<p class="muted">ما عندك حتى طلب.</p>'}
    ${data.pages > 1 ? `<div class="transfer-pagination">
      <button type="button" class="secondary" data-coin-page="${data.page - 1}" ${data.page <= 1 ? 'disabled' : ''}>السابق</button>
      <span><bdi>${data.page} / ${data.pages}</bdi></span>
      <button type="button" class="secondary" data-coin-page="${data.page + 1}" ${data.page >= data.pages ? 'disabled' : ''}>التالي</button>
    </div>` : ''}</section>`;
}

export async function submitCoinCheckout(api, form) {
  const data = new FormData(form);
  if (form.hasAttribute('data-coin-create')) {
    const payload = { buyerName: data.get('buyerName'), pack: data.get('pack'), provider: data.get('provider') };
    const signature = JSON.stringify(payload);
    if (form.dataset.requestSignature !== signature) {
      form.dataset.requestId = crypto.randomUUID();
      form.dataset.requestSignature = signature;
    }
    return api('/coin-payments', { ...payload, requestId: form.dataset.requestId });
  }
  const file = data.get('proof');
  return api(`/coin-payments/${form.dataset.coinOrder}`, { version: Number(data.get('version')), note: data.get('note'),
    ...(file?.size ? { proof: await makeProof(file) } : {}) });
}

export function renderCoinReview(data, esc, actor) {
  return data.items.map(order => `<article class="transfer-card"><div class="transfer-heading">${brand(order.provider)}<span class="status">${statuses[order.status]}</span></div>
    <strong>${price(order)}</strong><dl><dt>حساب اللعبة</dt><dd><bdi>${esc(order.username)} · @${esc(order.user)}</bdi></dd>
    <dt>السمية الكاملة</dt><dd dir="auto">${esc(order.buyerName)}</dd></dl>
    ${order.note ? `<p dir="auto">توضيح المشتري · ${esc(order.note)}</p>` : ''}
    ${order.reason ? `<p dir="auto">${esc(order.reason)}</p>` : ''}
    ${order.reference ? `<small>مرجع التحويل · <bdi>${esc(order.reference)}</bdi></small>` : ''}
    ${order.hasProof ? `<button type="button" class="secondary" data-payment-proof="${esc(order.id)}" data-version="${order.version}">نشوف الوصل</button><div class="transfer-proof"></div>` : ''}
    ${['pending', 'held'].includes(order.status) && actor !== order.user ? `<form data-form="coin-review" data-order="${esc(order.id)}" class="transfer-form">${version(order)}
      <p>راجع التوصل والمبلغ فالحساب ديال الأداء قبل الموافقة.</p>
      <label>مرجع التحويل من الحساب (للموافقة)<input name="reference" maxlength="80" dir="ltr"></label>
      <label>السبب (إجباري فالرفض أو التعليق)<textarea name="reason" maxlength="300" rows="2" dir="auto"></textarea></label>
      <div class="transfer-decisions"><button class="primary" type="submit" name="status" value="approved" disabled>نوافق</button>
      <button class="secondary" type="submit" name="status" value="held">نعلّق</button>
      <button class="secondary danger" type="submit" name="status" value="rejected">نرفض</button></div></form>` : ''}</article>`).join('') || '<p class="empty">ما كاين حتى طلب هنا.</p>';
}

export function renderSelfCredit(data) {
  return `<section class="transfer-card"><h3>زيادة الرصيد للحساب ديالي</h3>
    <p><bdi>${data.coins}</bdi> كوينز · <bdi>${data.gems}</bdi> جوهرة</p>
    <small>باقي من السقف الإجمالي: <bdi>${data.remaining.coins}</bdi> كوينز · <bdi>${data.remaining.gems}</bdi> جوهرة</small>
    <form class="transfer-form" data-form="self-credit"><label>النوع<select name="currency"><option value="coins">كوينز</option><option value="gems">جواهر</option></select></label>
    <label>شحال نزيد<input type="number" name="amount" min="1" max="10000" step="1" required></label>
    <label>السبب<textarea name="reason" minlength="3" maxlength="300" rows="2" required dir="auto"></textarea></label>
    <button type="submit" class="primary">نزيد الرصيد</button></form></section>`;
}
