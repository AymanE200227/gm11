import test from "node:test";
import assert from "node:assert/strict";
import { StoreCore } from "./store-core.js";
import { socialRoute } from "./social.js";
import { moderationRoute } from "./moderation.js";
import { progress } from "./rewards.js";
function setup() {
  let saved;
  const media = new Map();
  const persistence = {
    load: () => saved,
    save: (v) => (saved = v),
    loadMedia: (k) => JSON.parse(media.get(k) || "null"),
    saveMedia: (k, v) => media.set(k, v),
  };
  const s = new StoreCore(persistence, { adminUsers: "owner" });
  for (const username of ["alice", "bobby", "carol"])
    s.auth({ username, password: "testing-password" }, true);
  const call = (id, path, body) =>
    socialRoute(s, id, "/api/" + path, body ? "POST" : "GET", body || {});
  return { s, call, persistence };
}

test('Blacian is admin-gift-only, boost cannot be farmed, and first-message effect resets at login', () => {
  const {s,call,persistence}=setup();
  const grant=action=>moderationRoute(s,'owner',new URL('https://test/api/admin/users'),'POST',{user:'alice',action,reason:'Gift test'});
  assert.throws(()=>call('alice','collection',{item:'avatar-blacian'}));
  assert.throws(()=>moderationRoute(s,'bobby',new URL('https://test/api/admin/users'),'POST',{user:'alice',action:'blacian',reason:'Bad gift'}));
  grant('blacian');
  assert.equal(progress(s.state.users.alice).level,11);
  assert.equal(progress(s.state.users.alice).equipped.portrait,'avatar-blacian');
  grant('blacian'); assert.equal(progress(s.state.users.alice).level,11);
  call('alice','chat/global',{text:'first'});
  assert.equal(s.state.chat.at(-1).effect,'blacian');
  s.state.users.alice.lastChat=0;
  call('alice','chat/global',{text:'second'});
  assert.equal(s.state.chat.at(-1).effect,undefined);
  const oldKey=s.state.users.alice.loginEffect;
  s.auth({username:'alice',password:'testing-password'},false);
  s.state.users.alice.lastChat=0;
  call('alice','chat/global',{text:'new login'});
  assert.equal(s.state.chat.at(-1).effect,'blacian');
  assert.notEqual(s.state.chat.at(-1).effectKey,oldKey);
  grant('removeBlacian');
  assert.equal(progress(s.state.users.alice).owned.includes('avatar-blacian'),false);
  grant('blacian'); assert.equal(progress(s.state.users.alice).level,11);
  assert.equal(progress(new StoreCore(persistence).state.users.alice).level,11);
});

test('Gem purchases are atomic, cannot buy gifts, and leave coins unchanged', () => {
  const {s,call}=setup();
  assert.throws(()=>call('alice','collection/buy',{item:'frame-emerald-gem'}));
  s.state.users.alice.wins=10;
  call('alice','collection/buy',{item:'frame-emerald-gem'});
  assert.equal(progress(s.state.users.alice).gems,0);
  assert.equal(s.state.users.alice.coins,100);
  assert.throws(()=>call('alice','collection/buy',{item:'frame-emerald-gem'}));
  assert.throws(()=>call('alice','collection/buy',{item:'avatar-blacian'}));
  call('alice','collection',{item:'frame-emerald-gem'});
  assert.equal(progress(s.state.users.alice).equipped.frame,'frame-emerald-gem');
});
test("Private conversations are persistent, unique and participant-only", () => {
  const { s, call, persistence } = setup();
  const r = call("alice", "direct", { user: "bobby" });
  assert.equal(call("bobby", "direct", { user: "alice" }).id, r.id);
  call("alice", "chat/" + r.id, { text: "private hello" });
  assert.equal(call("bobby", "chat/" + r.id).messages[0].text, "private hello");
  assert.throws(() => call("carol", "chat/" + r.id));
  assert.throws(() => call("carol", "chat/" + r.id, { text: "intrusion" }));
  assert.throws(() => call("carol", "chat/" + r.id, { type: "read" }));
  assert.equal(call("bobby", "direct").conversations[0].unread, 1);
  call("bobby", "chat/" + r.id, { type: "read" });
  assert.equal(call("bobby", "direct").conversations[0].unread, 0);
  const restored = new StoreCore(persistence);
  assert.equal(restored.state.direct[r.id].chat.length, 1);
  assert.equal(call("carol", "direct").conversations.length, 0);
});
test("Private chat respects blocks, mutes, audio access and report membership", () => {
  const { s, call } = setup();
  const r = call("alice", "direct", { user: "bobby" });
  const data = Buffer.concat([Buffer.from("OggS"), Buffer.alloc(40)]).toString(
    "base64",
  );
  call("alice", "chat/" + r.id, {
    audio: { mime: "audio/ogg", duration: 1, data },
  });
  const key = call("bobby", "chat/" + r.id).messages[0].id;
  assert.equal(call("bobby", `chat/${r.id}/audio/${key}`).data, data);
  assert.throws(() => call("carol", `chat/${r.id}/audio/${key}`));
  call("bobby", "blocks", { user: "alice", block: true });
  assert.throws(() => call("alice", "chat/" + r.id));
  assert.throws(() => call("alice", "direct", { user: "bobby" }));
  call("bobby", "blocks", { user: "alice", block: false });
  s.state.users.alice.mute = { until: 0 };
  assert.throws(() =>
    call("alice", "chat/" + r.id, { type: "typing", active: true }),
  );
  assert.throws(() =>
    moderationRoute(s, "carol", new URL("http://local/api/reports"), "POST", {
      scope: r.id,
      user: "alice",
      messageId: key,
      reason: "spam",
      detail: "Report text",
    }),
  );
});
test("XP unlocks are computed from real results and equipment is validated", () => {
  const { s, call, persistence } = setup();
  assert.equal(progress(s.state.users.alice).level, 1);
  assert.throws(() => call("alice", "collection", { item: "frame-fire" }));
  call("alice", "collection", { item: "title-player" });
  s.commit(() => {
    s.state.users.alice.wins = 10;
  });
  assert.equal(call("alice", "collection").level, 4);
  call("alice", "collection", { item: "frame-fire" });
  assert.equal(
    s.publicUser(s.state.users.alice).progression.equipped.frame,
    "frame-fire",
  );
  assert.throws(() => call("alice", "collection", { item: "message-fire" }));
  call("alice", "collection", { item: "frame-fire", remove: true });
  assert.equal(progress(s.state.users.alice).equipped.frame, undefined);
  assert.equal(
    new StoreCore(persistence).publicUser(
      new StoreCore(persistence).state.users.alice,
    ).progression.xp,
    300,
  );
});
test("Admin self customization unlocks cosmetics, never statistics, and rejects non-admins", () => {
  const { s, call } = setup();
  s.admins.add("alice");
  call("alice", "collection", { item: "message-fire" });
  assert.equal(
    s.publicUser(s.state.users.alice).progression.equipped.message,
    "message-fire",
  );
  call("alice", "collection", { item: "frame-vip" });
  call("alice", "admin/self-style", { badge: "silver", wins: 999, coins: 999 });
  assert.equal(s.state.users.alice.equipped.frame,undefined);
  assert.equal(s.state.users.alice.equipped.message,'message-fire');
  assert(progress(s.state.users.alice,true).owned.includes('frame-vip'));
  assert.equal(s.publicUser(s.state.users.alice).badge, "silver");
  assert.equal(s.state.users.alice.wins, 0);
  assert.equal(s.state.users.alice.coins, 100);
  assert.equal(s.publicUser(s.state.users.alice).progression.level, 1);
  assert.throws(() => call("bobby", "admin/self-style", { badge: "gold" }));
  assert.throws(() => call("alice", "admin/self-style", { badge: "invalid" }));
});
test("Wallet is atomic, records entries and adjustments, and cannot enable cash flows", () => {
  const { s, call } = setup();
  assert.equal(call("alice", "wallet").entries[0].type, "welcome");
  const room = s.create("alice", { kind: "tictactoe", capacity: 2 });
  s.join("bobby", room.id);
  assert.equal(call("alice", "wallet").entries[0].amount, -10);
  assert.equal(call("alice", "wallet").entries[0].type, "game-entry");
  s.action("bobby", room.id, {
    type: "leave",
    version: s.state.rooms[room.id].version,
  });
  assert.equal(call("alice", "wallet").entries[0].type, "game-result");
  assert.equal(call("alice", "wallet").entries[0].balance, 110);
  const before = JSON.stringify(s.state);
  assert.throws(() =>
    s.commit(() => {
      s.state.users.alice.coins = 999;
      throw Error("rollback");
    }),
  );
  assert.equal(JSON.stringify(s.state), before);
  s.commit(() => {
    s.state.users.alice.coins += 5;
  });
  assert.equal(call("alice", "wallet").entries[0].type, "adjustment");
  assert.throws(() => call("alice", "purchases", { amount: 100 }));
  assert.throws(() => call("alice", "withdrawals", { amount: 10 }));
  assert.equal(call("alice", "wallet").balance, 115);
});
