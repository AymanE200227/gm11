import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { coinPaymentRoute, transferRecipients } from './coin-payments.js';
import { socialRoute } from './social.js';
import { StoreCore } from './store-core.js';

// Synthetic 8×8 JPEG. The QA fixtures contain no real payment or account data.
const jpeg = '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8q2YucnHQDgYoooptuTbbu2B//9k=';
const setup = (enable = true) => {
  const proofs = new Map();
  let saved;
  const persistence = { load: () => saved, save: value => { saved = value; },
    savePaymentProof: (key, data) => proofs.set(key, data), loadPaymentProof: key => proofs.get(key) };
  const options = { adminUsers: 'owner', coinTransfersEnabled: String(enable),
    coinTransferRecipients: JSON.stringify({ cih: { kind:'rib', name:'Synthetic QA', account:'123456789012345678901234' },
      orange: { kind:'wallet', name:'Synthetic QA', account:'0600000000' }, cashplus: { kind:'rib', name:'Invalid QA', account:'bad' } }) };
  const store = new StoreCore(persistence, options);
  for (const id of ['buyer','owner','other']) store.state.users[id] = { id, name: id.toUpperCase(), coins: 100, history: [] };
  const call = (path, id, data) => coinPaymentRoute(store, id, new URL('https://test/api/'+path), data ? 'POST' : 'GET', data);
  const create = (overrides={}) => call('coin-payments','buyer',{ pack:'300', provider:'cih', buyerName:'ليلى المغرب', requestId:randomUUID(), ...overrides });
  return { store, persistence, options, call, create };
};

test('Checkout only enables verified operator configuration and pins server pack and destination', () => {
  const disabled = setup(false);
  assert.deepEqual(disabled.call('coin-payments','buyer').methods, []);
  assert.throws(() => disabled.create(), /ما متوفراش/);
  assert.deepEqual(transferRecipients('invalid', 'true'), {});
  const { call, create } = setup();
  const catalog = call('coin-payments','buyer');
  assert.deepEqual(catalog.packs.map(p => [p.coins,p.mad]), [[100,100],[300,300],[500,500],[1000,1000]]);
  assert.deepEqual(catalog.methods.map(m => m.id), ['cih','orange']);
  assert.equal(JSON.stringify(catalog).includes('123456'), false);
  assert.throws(() => create({pack:'200'}));
  assert.throws(() => create({provider:'cashplus'}));
  const requestId = randomUUID();
  const order = create({requestId, coins:10000, mad:1, username:'other'});
  assert.equal(order.status, 'draft');
  assert.equal(order.recipient.account.length, 24);
  assert.equal(order.buyerName,'ليلى المغرب');
  assert.equal(order.username,'BUYER');
  assert.equal(order.coins,300);
  assert.equal(order.mad,300);
  assert.equal(create({requestId}).id, order.id);
  assert.throws(() => create({requestId, pack:'500'}));
  assert.deepEqual(call('coin-payments','other').items,[]);
});

test('Receipts are private and durable, hold and rejection carry reasons, appeals requeue, and approval credits once', () => {
  const { store, persistence, options, call, create } = setup();
  const draft = create();
  const route = 'coin-payments/'+draft.id;
  const adminRoute = 'admin/'+route;
  assert.throws(() => call(route,'other',{version:1,proof:jpeg}));
  assert.throws(() => call(route,'buyer',{version:1,proof:Buffer.from('<svg></svg>').toString('base64')}));
  assert.throws(() => call(route,'buyer',{version:1,note:'مازال'}));
  const pending = call(route,'buyer',{version:1,proof:jpeg});
  assert.equal(pending.status,'pending');
  assert.equal(new StoreCore(persistence,options).state.coinOrders[0].id,draft.id);
  assert.equal(store.state.users.buyer.coins, 100);
  assert.throws(() => call('admin/coin-payments','other'));
  assert.throws(() => call(route+'/proof','other'));
  assert.equal(call(adminRoute+'/proof','owner').data,jpeg);
  assert.equal(call(route+'/proof','buyer').data,jpeg);
  assert.equal(call('admin/coin-payments','owner').items[0].recipient,undefined);
  assert.throws(() => call(adminRoute,'owner',{version:pending.version,status:'held'}));
  const held = call(adminRoute,'owner',{version:pending.version,status:'held',reason:'المرجع ما بانش'});
  assert.equal(held.reason,'المرجع ما بانش');
  assert.throws(() => call(adminRoute,'owner',{version:pending.version,status:'approved',reference:'QA-REF-001'}),/الطلب تبدل/);
  const resent = call(route,'buyer',{version:held.version,proof:jpeg,note:'ها الوصل ديالي'});
  const rejected = call(adminRoute,'owner',{version:resent.version,status:'rejected',reason:'خاص توضيح'});
  assert.equal(rejected.reason,'خاص توضيح');
  const appeal = call(route,'buyer',{version:rejected.version,note:'عاود راجع التحويل'});
  assert.equal(appeal.status,'pending');
  assert.throws(() => call(adminRoute,'owner',{version:appeal.version,status:'approved'}));
  const approved = call(adminRoute,'owner',{version:appeal.version,status:'approved',reference:'QA-REF-001'});
  assert.equal(approved.status,'approved');
  assert.equal(store.state.users.buyer.coins,400);
  assert.equal(store.state.users.buyer.wallet.at(-1).type,'coin-payment');
  assert.throws(() => call(adminRoute,'owner',{version:appeal.version,status:'approved',reference:'QA-REF-001'}));
  assert.throws(() => call(route,'buyer',{version:approved.version,note:'عاود الطلب'}));
  const duplicate = create();
  call('coin-payments/'+duplicate.id,'buyer',{version:1,proof:jpeg});
  assert.throws(() => call('admin/coin-payments/'+duplicate.id,'owner',{version:2,status:'approved',reference:'QA-REF-002'}),/سبق استعمالو/);
  assert.equal(store.state.users.buyer.coins,400);
});

test('Approval rolls balance and order status back together on persistence failure', () => {
  const { store, persistence, call, create } = setup();
  const draft = create({pack:'1000'});
  call('coin-payments/'+draft.id,'buyer',{version:1,proof:jpeg});
  const approve = () => call('admin/coin-payments/'+draft.id,'owner',{version:2,status:'approved',reference:'QA-REF-003'});
  const save = persistence.save;
  persistence.save = () => { throw Error('synthetic write failure'); };
  assert.throws(approve,/synthetic write failure/);
  assert.equal(store.state.users.buyer.coins,100);
  assert.equal(store.state.coinOrders[0].status,'pending');
  persistence.save = save;
  assert.equal(approve().status,'approved');
  assert.equal(store.state.users.buyer.coins,1100);
});

test('Admin self-credits are scoped, capped across requests, logged, and retry-safe', () => {
  const { store, call } = setup();
  const request = {currency:'coins',amount:7000,reason:'QA self credit',requestId:randomUUID()};
  assert.throws(() => call('admin/self-credit','buyer',request));
  assert.throws(() => call('admin/self-credit','owner',{...request,user:'buyer'}));
  assert.throws(() => call('admin/self-credit','owner',{...request,amount:10001}));
  assert.equal(call('admin/self-credit','owner',request).coins,7100);
  assert.equal(call('admin/self-credit','owner',request).coins,7100);
  assert.throws(() => call('admin/self-credit','owner',{...request,amount:3001,requestId:randomUUID()}));
  assert.equal(call('admin/self-credit','owner',{...request,amount:3000,requestId:randomUUID()}).remaining.coins,0);
  assert.equal(call('admin/self-credit','owner',{...request,currency:'gems',amount:10000,requestId:randomUUID()}).gems,10000);
  assert.equal(store.state.users.buyer.coins,100);
  assert.equal(store.state.users.owner.wallet.at(-1).type,'admin-credit');
  assert.equal(store.state.users.owner.gemLedger.at(-1).type,'admin-credit');
  assert.equal(store.state.audit.filter(row=>row.action==='admin-self-credit').length,3);
});

test('Chat reactions are set, replaced and removed; scope, privacy, moderation and deletion are enforced', () => {
  const { store } = setup();
  const dm = 'dm-'+randomUUID();
  const messageId = randomUUID();
  store.state.direct = { [dm]: {players:['buyer','owner'], chat:[{id:messageId,user:'buyer',text:'سلام',seq:1,at:Date.now()}]} };
  const read = id => socialRoute(store,id,'/api/chat/'+dm,'GET',{}).messages[0];
  const react = (id,reaction) => socialRoute(store,id,'/api/chat/'+dm,'POST',{type:'react',messageId,reaction});
  assert.throws(() => react('other','love'));
  assert.throws(() => react('owner','<img>'));
  react('owner','love'); react('owner','love');
  assert.deepEqual(read('buyer').reactions,{love:1});
  assert.equal(read('buyer').myReaction,null);
  assert.equal(read('owner').myReaction,'love');
  assert.equal(read('buyer').reactionUsers,undefined);
  react('owner','like');
  assert.deepEqual(read('buyer').reactions,{like:1});
  react('owner',null);
  assert.deepEqual(read('buyer').reactions,{});
  store.state.users.owner.mute={reason:'QA'};
  assert.throws(() => react('owner','wow'));
  delete store.state.users.owner.mute;
  socialRoute(store,'buyer','/api/chat/'+dm,'POST',{type:'delete',messageId});
  assert.throws(() => react('owner','wow'));
  assert.equal(read('buyer').reactions,undefined);
});
