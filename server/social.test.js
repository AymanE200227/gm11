import test from "node:test";
import assert from "node:assert/strict";
import { StoreCore } from "./store-core.js";
import { socialRoute } from "./social.js";
import { soundForEvent } from "../web/sounds.js";

test('Presence expires, DM receipts are peer-scoped and owner deletion is durable',()=>{
  const {store,call}=setup();
  const dm=call('alice','/direct',{user:'bob'}).id;
  call('alice','/presence',{});
  assert.equal(call('bob',`/chat/${dm}`).peer.online,true);
  store.presence.set('alice',0);
  assert.equal(call('bob',`/chat/${dm}`).peer.online,false);
  call('alice',`/chat/${dm}`,{sticker:'victory'});
  const sent=call('bob',`/chat/${dm}`).messages[0];
  assert.equal(sent.sticker,'victory');
  assert.equal(call('alice',`/chat/${dm}`).readSeq,0);
  call('bob',`/chat/${dm}`,{type:'read',seq:sent.seq});
  assert.equal(call('alice',`/chat/${dm}`).readSeq,sent.seq);
  assert.throws(()=>call('eve',`/chat/${dm}`,{type:'delete',messageId:sent.id}));
  assert.throws(()=>call('bob',`/chat/${dm}`,{type:'delete',messageId:sent.id}));
  call('alice',`/chat/${dm}`,{type:'delete',messageId:sent.id});
  const deleted=call('bob',`/chat/${dm}`).messages[0];
  assert.equal(deleted.deleted,true);assert(!deleted.sticker);assert(!deleted.audio);
  store.state.users.alice.lastChat=0;
  assert.throws(()=>call('alice','/chat/global',{sticker:'untrusted-url'}));
});

test("Typing expires, stays table-scoped and respects blocks", () => {
  const { store, id, call } = setup();
  call("alice", `/chat/${id}`, { type: "typing", active: true });
  assert.deepEqual(call("bob", `/chat/${id}`).typing, ["alice"]);
  assert.deepEqual(call("bob", "/chat/global").typing, []);
  assert.throws(() =>
    call("eve", `/chat/${id}`, { type: "typing", active: true }),
  );
  call("bob", "/blocks", { user: "alice", block: true });
  assert.deepEqual(call("bob", `/chat/${id}`).typing, []);
  call("bob", "/blocks", { user: "alice", block: false });
  store.typing.get(`${id}:alice`).until = 0;
  assert.deepEqual(call("bob", `/chat/${id}`).typing, []);
});

test("Custom profiles validate enums and preserve login identity and photos", () => {
  const { store, call } = setup();
  call("alice", "/profile", {
    name: "لاعبة",
    bio: "مرحبا",
    avatarColor: "rose",
    avatarIcon: "Crown",
  });
  assert.equal(store.publicUser(store.state.users.alice).name, "لاعبة");
  assert.equal(
    store.auth({ username: "alice", password: "social-test-password" }, false)
      .user.id,
    "alice",
  );
  assert.throws(() =>
    call("alice", "/profile", { name: "Changed", avatarColor: "invalid" }),
  );
  assert.equal(store.state.users.alice.name, "لاعبة");
  assert.throws(() => call("alice", "/profile", { bio: "a".repeat(81) }));
  assert.throws(() => call("alice", "/profile", { avatarIcon: "<svg>" }));
});

test("Audio is separate, bounded, authenticated, block-filtered and expires through storage", () => {
  const { store, id, call } = setup();
  const media = new Map();
  store.persistence.saveMedia = (key, value) =>
    media.set(key, JSON.parse(value));
  store.persistence.loadMedia = (key) => media.get(key);
  const audio = {
    mime: "audio/webm",
    duration: 2,
    data: Buffer.concat([
      Buffer.from("1a45dfa3", "hex"),
      Buffer.alloc(40),
    ]).toString("base64"),
  };
  call("alice", `/chat/${id}`, { audio });
  const message = call("bob", `/chat/${id}`).messages.at(-1);
  assert.equal(message.audio.duration, 2);
  assert.equal(message.audio.data, undefined);
  const path = `/chat/${id}/audio/${message.id}`;
  assert.deepEqual(call("bob", path), audio);
  assert.throws(() => call("eve", path));
  call("bob", "/blocks", { user: "alice", block: true });
  assert.throws(() => call("bob", path));
  call("bob", "/blocks", { user: "alice", block: false });
  store.state.users.alice.lastChat = 0;
  assert.throws(() =>
    call("alice", `/chat/${id}`, { audio: { ...audio, duration: 21 } }),
  );
  assert.throws(() =>
    call("alice", `/chat/${id}`, {
      audio: { ...audio, data: "A".repeat(320004) },
    }),
  );
  assert.throws(() =>
    call("alice", `/chat/${id}`, { audio: { ...audio, mime: "text/html" } }),
  );
  assert.throws(() =>
    call("alice", `/chat/${id}`, {
      audio: {
        ...audio,
        data: Buffer.from("<html>bad</html>").toString("base64"),
      },
    }),
  );
  media.clear();
  assert.throws(() => call("bob", path));
});

function setup() {
  let saved;
  const persistence = {
    load: () => saved,
    save: (v) => {
      saved = v;
    },
  };
  const store = new StoreCore(persistence);
  for (const username of ["alice", "bob", "eve"])
    store.auth({ username, password: "social-test-password" }, true);
  const { id } = store.create("alice", {
    kind: "tictactoe",
    capacity: 2,
    private: true,
  });
  store.join("bob", id);
  const call = (user, path, body) =>
    socialRoute(store, user, `/api${path}`, body ? "POST" : "GET", body || {});
  return { store, id, call, persistence };
}
test("Chat membership, rate limits, bounded history, blocks and persistence", () => {
  const { store, id, call, persistence } = setup();
  assert.throws(() => call("eve", `/chat/${id}`));
  assert.throws(() => call("eve", `/chat/${id}`, { text: "private" }));
  call("alice", `/chat/${id}`, { text: "<img src=x onerror=alert(1)>" });
  assert.equal(
    call("bob", `/chat/${id}`).messages[0].text,
    "<img src=x onerror=alert(1)>",
  );
  assert.throws(() => call("alice", "/chat/global", { text: "spam" }));
  call("bob", "/blocks", { user: "alice", block: true });
  assert.equal(call("bob", `/chat/${id}`).messages.length, 0);
  call("bob", "/blocks", { user: "alice", block: false });
  assert.equal(call("bob", `/chat/${id}`).messages.length, 1);
  assert.throws(() => call("eve", "/chat/global", { text: "x".repeat(301) }));
  for (let i = 0; i < 60; i++) {
    store.state.users.alice.lastChat = 0;
    call("alice", "/chat/global", { text: `message ${i}` });
  }
  assert.equal(call("bob", "/chat/global").messages.length, 50);
  const restored = new StoreCore(persistence);
  assert.equal(
    socialRoute(restored, "bob", "/api/chat/global", "GET", {}).messages.length,
    50,
  );
});
test("Profiles accept bounded JPEG only, never remote image URLs or SVG", () => {
  const { call } = setup();
  for (const avatar of [
    "https://example.com/avatar.png",
    "data:image/svg+xml;base64,AAAA",
    "data:image/jpeg;base64,AAAA",
    "x".repeat(25000),
  ])
    assert.throws(() => call("alice", "/profile", { avatar }));
  call("alice", "/profile", { avatar: "" });
});
test("Voice signalling is targeted, scoped, session-bound, expires and respects blocks", () => {
  const { store, id, call } = setup();
  assert.throws(() => call("eve", `/voice/${id}`, { type: "join" }));
  const a = call("alice", `/voice/${id}`, { type: "join" }),
    b = call("bob", `/voice/${id}`, { type: "join" });
  assert.equal(a.relay, false);
  assert.throws(() =>
    call("alice", `/voice/${id}`, { type: "poll", session: "wrong" }),
  );
  const send = () =>
    call("alice", `/voice/${id}`, {
      type: "signal",
      session: a.session,
      to: "bob",
      targetSession: b.session,
      payload: { type: "offer", sdp: "test" },
    });
  send();
  assert.equal(
    call("alice", `/voice/${id}`, { type: "poll", session: a.session }).signals
      .length,
    0,
  );
  let poll = call("bob", `/voice/${id}`, { type: "poll", session: b.session });
  assert.equal(poll.signals.length, 1);
  assert.equal(
    call("bob", `/voice/${id}`, {
      type: "poll",
      session: b.session,
      after: poll.cursor,
    }).signals.length,
    0,
  );
  call("bob", "/blocks", { user: "alice", block: true });
  assert.throws(send);
  assert.equal(
    call("alice", `/voice/${id}`, { type: "poll", session: a.session }).peers
      .length,
    0,
  );
  call("bob", "/blocks", { user: "alice", block: false });
  call("bob", `/voice/${id}`, { type: "join" });
  assert.throws(send);
  store.state.rooms[id].voice.bob.until = 0;
  assert.equal(
    call("alice", `/voice/${id}`, { type: "poll", session: a.session }).peers
      .length,
    0,
  );
  call("alice", `/voice/${id}`, { type: "leave", session: a.session });
  assert.throws(() =>
    call("alice", `/voice/${id}`, { type: "poll", session: a.session }),
  );
});
test("Consecutive wins are durable, draw/loss resets streak, sound mapping matches supplied titles", () => {
  const { store, id, call, persistence } = setup();
  const room = store.state.rooms[id];
  room.game.winner = 0;
  store.state.users.alice.streak = 4;
  store.commit(() => store.settle(store.state.rooms[id], "test"));
  assert.equal(new StoreCore(persistence).home("alice").user.streak, 5);
  assert.equal(
    soundForEvent(
      { result: true, winner: "alice", streak: 5 },
      "carta",
      "alice",
    ),
    "streak",
  );
  assert.equal(
    soundForEvent(
      { result: true, winner: "alice", streak: 1 },
      "tictactoe",
      "alice",
    ),
    "sweep",
  );
  assert.equal(
    soundForEvent(
      { result: true, winner: "alice", streak: 1 },
      "carta",
      "alice",
    ),
    "win",
  );
  assert.equal(soundForEvent({ type: "sweep" }, "ronda", "alice"), "sweep");
  assert.equal(soundForEvent({ type: "hit" }, "carta", "alice"), "hit");
  assert.equal(soundForEvent({ type: "move" }, "carta", "alice"), "card");
  const next = store.create("alice", { kind: "tictactoe", capacity: 2 });
  store.join("bob", next.id);
  store.state.rooms[next.id].game.draw = true;
  store.commit(() => store.settle(store.state.rooms[next.id], "draw"));
  assert.equal(store.home("alice").user.streak, 0);
});
