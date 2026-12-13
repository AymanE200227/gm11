import assert from "node:assert/strict";

const base = process.argv[2];
if (!base || !/^https?:\/\//.test(base))
  throw Error("Usage: node cloudflare/smoke.mjs https://worker-host");
const api = async (route, token, body) => {
  const response = await fetch(base + route, {
    method: body ? "POST" : "GET",
    signal: AbortSignal.timeout(20000),
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  assert.equal(response.status, 200, JSON.stringify(data));
  return data;
};
const health = await api("/health");
assert.equal(health.runtime, "cloudflare");
assert.equal(health.storage, "durable-object-sqlite");
assert.equal(
  health.version,
  "5.3",
  "Wait for the new Durable Object version to finish propagating before smoke testing",
);
assert.deepEqual(health.games, ["carta", "ronda", "dama", "tictactoe", "among"]);
assert.deepEqual(health.features, [
  "chat",
  "profiles",
  "voice",
  "sounds",
  "voice-notes",
  "typing",
  "unread",
  "host-start",
  "lobby-music",
  "moderation",
  "private-support",
  "owner-setup",
  "admin-tools",
  "spectator",
  "admin-audio",
  "test-lab",
  "click-sound",
  "motion-transitions",
  "badges",
  "premium-chat",
]);
const html = await fetch(base + "/");
const releaseResponse = await fetch(base + '/version.json', {headers:{Origin:'https://app.game11.local'}});
assert.equal(releaseResponse.headers.get('Access-Control-Allow-Origin'),'https://app.game11.local');
const release = await releaseResponse.json();
assert.equal(release.version, '5.3'); assert.equal(release.versionCode, 18);
const { readFileSync } = await import('node:fs');
const localApk = readFileSync('web/downloads/game11.apk');
for (const start of [0, Math.floor(localApk.length / 2), localApk.length - 64]) {
  const apkResponse = await fetch(base + release.apkPath, {headers:{Range:`bytes=${start}-${start+63}`}, signal:AbortSignal.timeout(20000)});
  if (apkResponse.status === 200 && start === 0) {
    assert.match(apkResponse.headers.get('Content-Type'), /application\/vnd.android.package-archive/);
    const reader = apkResponse.body.getReader();
    const {value} = await reader.read();
    assert.ok(value?.length);
    assert.deepEqual(Buffer.from(value), localApk.subarray(0, value.length));
    await reader.cancel();
    break;
  }
  assert.equal(apkResponse.status, 206);
  assert.match(apkResponse.headers.get('Content-Type'), /application\/vnd.android.package-archive/);
  assert.equal(apkResponse.headers.get('Content-Range'), `bytes ${start}-${start+63}/${localApk.length}`);
  assert.deepEqual(Buffer.from(await apkResponse.arrayBuffer()), localApk.subarray(start, start+64));
}
console.log('Update metadata, Android CORS, APK headers and downloaded bytes verified.');
assert.match(html.headers.get("Content-Type"), /text\/html/);
assert.match(await html.text(), /Game11/);
const cors = await fetch(base + "/api/home", {
  method: "OPTIONS",
  headers: { Origin: "https://app.game11.local" },
});
assert.equal(
  cors.headers.get("Access-Control-Allow-Origin"),
  "https://app.game11.local",
);
const suffix = Date.now().toString().slice(-9);
const users = [];
for (let i = 0; i < 2; i++) {
  const credentials = {
    username: `QA${i}_${suffix}`,
    password: crypto.randomUUID(),
  };
  const account = await api("/api/register", null, credentials);
  assert.equal(account.user.coins, 100);
  users.push({ ...credentials, ...account });
}
for (const kind of ["carta", "ronda", "dama", "tictactoe"]) {
  const { id } = await api("/api/rooms", users[0].token, {
    kind,
    capacity: 2,
    private: true,
  });
  await api(`/api/rooms/${id}/join`, users[1].token, {});
  let room = await api(`/api/rooms/${id}`, users[0].token);
  assert.equal(room.pot, 20);
  assert.equal(room.game.hands, undefined);
  if (kind === "carta") {
    await api(`/api/chat/${id}`, users[0].token, {
      text: "Private table smoke check",
    });
    const chat = await api(`/api/chat/${id}`, users[1].token);
    assert.equal(chat.messages.at(-1).text, "Private table smoke check");
    await api(`/api/chat/${id}`, users[0].token, {
      type: "typing",
      active: true,
    });
    assert.deepEqual((await api(`/api/chat/${id}`, users[1].token)).typing, [
      users[0].user.name,
    ]);
    const audio = {
      mime: "audio/webm",
      duration: 2,
      data: Buffer.concat([
        Buffer.from("1a45dfa3", "hex"),
        Buffer.alloc(40),
      ]).toString("base64"),
    };
    await new Promise((resolve) => setTimeout(resolve, 1250));
    await api(`/api/chat/${id}`, users[0].token, { audio });
    const note = (await api(`/api/chat/${id}`, users[1].token)).messages.at(-1);
    assert.equal(note.audio.duration, 2);
    assert.deepEqual(
      await api(`/api/chat/${id}/audio/${note.id}`, users[1].token),
      audio,
    );
    await api(`/api/chat/${id}/audio/${note.id}`, users[0].token);
    await api("/api/profile", users[0].token, {
      name: "لاعب تجربة",
      bio: "مرحبا",
      avatarColor: "rose",
      avatarIcon: "Crown",
    });
    assert.equal(
      (await api("/api/home", users[0].token)).user.name,
      "لاعب تجربة",
    );
    const a = await api(`/api/voice/${id}`, users[0].token, { type: "join" });
    const b = await api(`/api/voice/${id}`, users[1].token, { type: "join" });
    await api(`/api/voice/${id}`, users[0].token, {
      type: "signal",
      session: a.session,
      to: users[1].user.id,
      targetSession: b.session,
      payload: { type: "candidate", candidate: null },
    });
    const poll = await api(`/api/voice/${id}`, users[1].token, {
      type: "poll",
      session: b.session,
      after: 0,
    });
    assert.equal(poll.peers[0].id, users[0].user.id);
    assert.equal(poll.signals.length, 1);
    for (const [index, voice] of [a, b].entries())
      await api(`/api/voice/${id}`, users[index].token, {
        type: "leave",
        session: voice.session,
      });
    await api("/api/profile", users[0].token, { avatar: "" });
    console.log(
      "Private chat, profile endpoint and live-voice signaling passed",
    );
  }
  const turn = room.game.turn;
  room = await api(`/api/rooms/${id}`, users[turn].token);
  const card = room.game.legal?.[0];
  await api(`/api/rooms/${id}/action`, users[turn].token, {
    type: room.game.legalMoves || card ? "play" : "draw",
    ...room.game.legalMoves?.[0],
    card,
    suit: "oros",
    version: room.version,
  });
  room = await api(`/api/rooms/${id}`, users[0].token);
  await api(`/api/rooms/${id}/action`, users[1].token, {
    type: "leave",
    version: room.version,
  });
  room = await api(`/api/rooms/${id}`, users[0].token);
  assert.equal(room.status, "finished");
  assert.equal(room.winner, users[0].user.id);
  console.log(`${kind}: public join, move, result and payout passed`);
}
const winner = await api("/api/home", users[0].token);
const loser = await api("/api/home", users[1].token);
assert.equal(winner.user.coins, 140);
assert.equal(loser.user.coins, 60);
assert.equal(winner.user.wins, 4);
assert.equal(loser.user.losses, 4);
for (const u of users) {
  await api("/api/logout", u.token, {});
  const login = await api("/api/login", null, {
    username: u.username,
    password: u.password,
  });
  assert.equal(login.user.coins, u === users[0] ? 140 : 60);
  await api("/api/logout", login.token, {});
}
console.log(
  "Public health, HTML, Android CORS, saved accounts and balances verified.",
);
for (const name of ["card", "sweep", "streak", "win", "hit"]) {
  const asset = await fetch(`${base}/audio/${name}.wav`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get("Content-Type"), /audio\/wav/);
  assert.equal(
    new TextDecoder().decode((await asset.arrayBuffer()).slice(0, 4)),
    "RIFF",
  );
}
console.log("All five supplied sound assets verified.");
