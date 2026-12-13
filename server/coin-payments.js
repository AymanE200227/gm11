import { createHash, randomUUID } from 'node:crypto';
import { imageSize } from 'image-size';
import { appendGemLedger } from './gem-shop.js';
import { progress } from './rewards.js';

const packs = [100, 300, 500, 1000].map(coins => ({ id: String(coins), coins, mad: coins }));
const providers = { cih: 'CIH Bank', cashplus: 'Cash Plus', orange: 'Orange Money' };
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const requestIdIsValid = value => typeof value === 'string' && uuid.test(value);
const fail = message => { throw Error(message); };
const rejected = () => fail('الطلب ما كاينش أو ما عندكش الصلاحية');
const clean = (value, min, max) => {
  const result = typeof value === 'string' ? value.trim().normalize('NFC') : '';
  if (result.length < min || result.length > max || /[\p{Cc}\p{Cf}]/u.test(result))
    fail(`النص خاصو يكون بين ${min} و${max} حرف`);
  return result;
};

// Configured recipients are selected on the server. A valid format does not
// verify account ownership. Activate only after verifying the destinations.
export function transferRecipients(raw, enabled) {
  if (enabled !== 'true' || !raw) return {};
  let config;
  try { config = JSON.parse(raw); } catch { return {}; }
  const recipients = {};
  for (const id of Object.keys(providers)) {
    const data = config?.[id];
    try {
      const name = clean(data?.name, 3, 100);
      const account = clean(data.account, 10, 32).replace(/ /g, '');
      if (data.kind === 'rib' ? /^\d{24}$/.test(account)
        : id !== 'cih' && data.kind === 'wallet' && /^(?:0[67]\d{8}|\+212[67]\d{8})$/.test(account)) {
        recipients[id] = { name, account, kind: data.kind };
      }
    } catch { /* Hide incomplete recipients. */ }
  }
  return recipients;
}

function readProof(value) {
  if (typeof value !== 'string' || value.length > 320000 || value.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(value))
    fail('اختار صورة واضحة، حتى لـ 240KB');
  const bytes = Buffer.from(value, 'base64');
  let image;
  try { image = imageSize(bytes); } catch { fail('صورة الوصل ما صالحةش'); }
  if (bytes.length < 32 || bytes.length > 240000 || image.type !== 'jpg' ||
      bytes.at(-2) !== 255 || bytes.at(-1) !== 217 ||
      image.width < 1 || image.height < 1 || image.width > 1800 || image.height > 1800)
    fail('صورة الوصل ما صالحةش');
  return { data: value, sha: createHash('sha256').update(bytes).digest('hex') };
}

const orderList = store => store.state.coinOrders || [];
const findOrder = (store, id) => orderList(store).find(order => order.id === id);
const summary = (order, buyer) => {
  const { recipient, requestId, proofHash, reference, ...visible } = order;
  return { ...visible, hasProof: !!proofHash, ...(buyer ? { recipient } : { reference }) };
};
const nextRevision = order => { order.version++; order.updated = Date.now(); };
const checkRevision = (order, body) => {
  if (order.version !== body.version) fail('الطلب تبدل. حدّث الصفحة وعاود');
};
const audit = (store, actor, action, target, reason) => {
  store.state.audit = [...(store.state.audit || []), { id: randomUUID(), actor, action, target, reason, at: Date.now() }].slice(-500);
};
function page(url, items, limit = 20) {
  const index = Math.max(1, Math.min(Math.ceil(items.length / limit) || 1, Math.trunc(Number(url.searchParams.get('page'))) || 1));
  return { items: items.slice((index - 1) * limit, index * limit), page: index, total: items.length, pages: Math.ceil(items.length / limit) || 1 };
}

export function coinPaymentRoute(store, id, url, method, body) {
  const path = url.pathname;
  const reviewing = path.startsWith('/api/admin/coin-payments');
  if (reviewing || path === '/api/admin/self-credit') {
    if (!store.isAdmin(id)) rejected();
  }
  if (path === '/api/admin/self-credit') return selfCredit(store, id, method, body);
  const request = path.match(/^\/api\/(?:admin\/)?coin-payments(?:\/([0-9a-f-]{36})(?:\/(proof))?)?$/);
  if (!request) return;
  const [, orderId, proof] = request;
  if (orderId) {
    const current = findOrder(store, orderId);
    if (!current || (!reviewing && current.user !== id)) rejected();
    if (proof && method === 'GET') {
      const data = store.persistence.loadPaymentProof?.(current.proofHash);
      if (!data) fail('صورة الوصل ما متوفراش');
      return { data, version: current.version };
    }
    if (proof || method !== 'POST') return;
    return reviewing ? review(store, id, orderId, body) : revise(store, orderId, body);
  }
  if (method === 'GET') {
    const rows = orderList(store).filter(order => reviewing || order.user === id);
    if (reviewing) {
      const status = url.searchParams.get('status');
      const filtered = status === 'all' ? rows : rows.filter(order => ['pending', 'held'].includes(order.status));
      return page(url, filtered.reverse().map(order => summary(order, false)));
    }
    return { ...page(url, rows.reverse().map(order => summary(order, true))), packs,
      methods: Object.keys(store.coinRecipients).map(id => ({ id, name: providers[id] })) };
  }
  if (method !== 'POST' || reviewing) return;
  const pack = packs.find(pack => pack.id === body.pack);
  const buyerName = clean(body.buyerName, 3, 100);
  if (!pack || typeof body.provider !== 'string' || !Object.hasOwn(providers, body.provider) || !requestIdIsValid(body.requestId))
    fail('اختار باقة وطريقة أداء صالحة');
  return store.commit(() => {
    const orders = store.state.coinOrders ||= [];
    const existing = orders.find(order => order.user === id && order.requestId === body.requestId);
    if (existing) {
      if (existing.buyerName !== buyerName || existing.provider !== body.provider || existing.coins !== pack.coins)
        fail('الطلب تبدل. فتح طلب جديد');
      return summary(existing, true);
    }
    const recipient = store.coinRecipients[body.provider];
    if (!recipient || !store.persistence.savePaymentProof) fail('هاد طريقة الأداء ما متوفراش');
    const own = orders.filter(order => order.user === id);
    if (orders.length >= 300 || own.filter(order => Date.now() - order.at < 86400000).length >= 6 ||
        own.filter(order => ['draft', 'pending', 'held'].includes(order.status)).length >= 3)
      fail('وصلتي لحد الطلبات. راجع الطلبات اللي عندك أو تواصل مع الدعم');
    const order = { id: randomUUID(), requestId: body.requestId, user: id, username: store.state.users[id].name,
      buyerName, provider: body.provider, providerName: providers[body.provider], recipient, coins: pack.coins,
      mad: pack.mad, status: 'draft', version: 1, at: Date.now(), updated: Date.now() };
    orders.push(order);
    return summary(order, true);
  });
}

function revise(store, orderId, body) {
  const order = findOrder(store, orderId);
  checkRevision(order, body);
  const valid = ['draft', 'held', 'rejected'].includes(order.status);
  if (!valid || (order.submissions || 0) >= 8) fail('هاد الطلب ما كيقبلش تعديل آخر');
  const cancel = body.action === 'cancel' && order.status === 'draft';
  const attachment = body.proof === undefined ? null : readProof(body.proof);
  const note = body.note ? clean(body.note, 3, 300) : '';
  if (!cancel && (!attachment && (!note || !order.proofHash))) fail('زيد صورة الوصل أو كتب شكاية على الوصل اللي صيفطتي');
  return store.commit(() => {
    const current = findOrder(store, orderId);
    if (attachment && !cancel) {
      store.persistence.savePaymentProof(attachment.sha, attachment.data);
      current.proofHash = attachment.sha;
    }
    if (!cancel) {
      current.note = note;
      current.submissions = (current.submissions || 0) + 1;
    }
    current.status = cancel ? 'cancelled' : 'pending';
    nextRevision(current);
    return summary(current, true);
  });
}

function review(store, actor, orderId, body) {
  return store.commit(() => {
    const order = findOrder(store, orderId);
    if (order.user === actor) fail('خاص إداري آخر يراجع طلب الأداء ديالك');
    checkRevision(order, body);
    if (!['pending', 'held'].includes(order.status) || !['approved', 'held', 'rejected'].includes(body.status))
      fail('راجع طلب كيتسنى القرار');
    const reason = body.status === 'approved' ? 'تأكد التوصل بالتحويل' : clean(body.reason, 3, 300);
    if (body.status === 'approved') {
      const reference = clean(body.reference, 4, 80).toUpperCase().replace(/[\s-]/g, '');
      if (!/^[A-Z0-9]{4,80}$/.test(reference) || !order.proofHash || !store.persistence.loadPaymentProof?.(order.proofHash))
        fail('راجع الوصل ومرجع التحويل اللي تسجل عند مزود الأداء');
      if (orderList(store).some(other => other.status === 'approved' &&
          ((other.provider === order.provider && other.reference === reference) || other.proofHash === order.proofHash)))
        fail('هاد التحويل أو الوصل سبق استعمالو');
      const buyer = store.state.users[order.user];
      if (!buyer || !Number.isSafeInteger(buyer.coins + order.coins) || buyer.coins + order.coins > 10000000)
        fail('راجع حساب المشتري أو سقف الرصيد');
      buyer.coins += order.coins;
      buyer.lastCoinPayment = order.id;
      order.reference = reference;
    }
    order.status = body.status;
    order.reason = reason;
    nextRevision(order);
    audit(store, actor, `coin-payment-${body.status}`, order.id, reason);
    return summary(order, false);
  });
}

function selfCredit(store, id, method, body) {
  const cap = 10000;
  const details = user => ({ coins: user.coins, gems: progress(user).gems,
    remaining: { coins: cap - (user.adminCredits?.coins || 0), gems: cap - (user.adminCredits?.gems || 0) } });
  if (method === 'GET') return details(store.state.users[id]);
  if (method !== 'POST') return;
  const { currency, amount, requestId } = body;
  if (Object.hasOwn(body, 'user') || !['coins', 'gems'].includes(currency) ||
      !Number.isSafeInteger(amount) || amount < 1 || amount > cap || !requestIdIsValid(requestId))
    fail('دخل مبلغ صحيح للحساب الإداري ديالك');
  const reason = clean(body.reason, 3, 300);
  return store.commit(() => {
    const user = store.state.users[id];
    const credits = user.adminCredits ||= { coins: 0, gems: 0, requests: [] };
    const prior = credits.requests.find(entry => entry.id === requestId);
    if (prior) {
      if (prior.currency !== currency || prior.amount !== amount) fail('الطلب تبدل');
      return details(user);
    }
    if (credits[currency] + amount > cap || (currency === 'coins' && user.coins + amount > 10000000))
      fail('تجاوزتي السقف ديال الزيادة');
    if (credits.requests.length >= 100) fail('وصلتي للحد ديال عمليات زيادة الرصيد');
    credits[currency] += amount;
    credits.requests.push({ id: requestId, currency, amount });
    if (currency === 'coins') user.coins += amount;
    else {
      user.gemCredits = (user.gemCredits || 0) + amount;
      appendGemLedger(user, { id: requestId, at: Date.now(), type: 'admin-credit', amount, balance: progress(user).gems });
    }
    audit(store, id, 'admin-self-credit', id, `${amount} ${currency} · ${reason}`);
    return details(user);
  });
}
