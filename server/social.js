import { randomUUID } from "node:crypto";
import { imageSize } from "image-size";
import { badgeFor } from "./badges.js";
import { extrasRoute, progress } from './rewards.js';
import { chatReactions, stickers } from '../web/chat-catalog.js';
import {radioRoute} from './radio.js';
import {groupRoute} from './groups.js';
import {tournamentRoute} from './tournaments.js';
import {gameSettingsRoute} from './game-settings.js';

const fail = (message) => {
  throw Error(message);
};
const now = () => Date.now();
export const defaultIce = [{ urls: "stun:stun.cloudflare.com:3478" }];
export function avatarOf(user) {
  return user.avatar || "";
}
export function socialRoute(store, id, path, method, body, ice = defaultIce) {
  const gameSettings=gameSettingsRoute(store,id,path,method,body);if(gameSettings!==undefined)return gameSettings;
  const tournament=tournamentRoute(store,id,path,method,body);
  if(tournament!==undefined)return tournament;
  const radio=radioRoute(store,id,path,method,body);
  if(radio!==undefined)return radio;
  const group=groupRoute(store,id,path,method,body);
  if(group!==undefined)return group;
  if (path === '/api/presence' && method === 'POST') {
    store.presence ||= new Map();
    for (const [user, until] of store.presence) if (until <= now()) store.presence.delete(user);
    store.presence.set(id, now() + 35000);
    return { ok: true };
  }
  const extra = extrasRoute(store,id,path,method,body);
  if(extra !== undefined) return extra;
  const member = (code) => {
    const room = store.state.rooms[code] || store.state.direct?.[code] || store.state.groups?.[code];
    if (!room || !room.players.includes(id))
      fail("ما عندكش الحق تدخل لهاد الطابلة");
    if(code.startsWith('dm-') && room.players.some(p=>p!==id && (store.state.users[p]?.blocked?.includes(id) || store.state.users[id]?.blocked?.includes(p)))) fail('هاد المحادثة مكتومة');
    return room;
  };
  const blocked = (a, b) =>
    store.state.users[a]?.blocked?.includes(b) ||
    store.state.users[b]?.blocked?.includes(a);
  const ghost = (room, user) => room?.kind === 'among' && room.status === 'playing' && !room.game.members[room.players.indexOf(user)]?.alive;
  const readable = (room, message) => !message.ghost || room.status === 'finished' || ghost(room, id);
  const canSpeak = room => {
    if (room?.kind === 'among' && room.status === 'playing') {
      const player = room.game.members[room.players.indexOf(id)];
      if (player.left) fail('خرجتي من الجولة');
      if (player.alive && room.game.phase !== 'meeting') fail('الهضرة غير فالاجتماع، ركز فالمهام');
    }
  };
  const audioRoute = path.match(
    /^\/api\/chat\/(global|\d{6}|(?:dm-|group-)[a-f0-9-]{36})\/audio\/([a-f0-9-]{36})$/,
  );
  if (audioRoute && method === "GET") {
    const [, scope, key] = audioRoute;
    const target = scope === "global" ? store.state : member(scope);
    const entry = target.chat?.find((m) => m.id === key && m.audio);
    if (!entry || blocked(id, entry.user) || !readable(target, entry)) fail("الرسالة ما بقاتش متوفرة");
    const audio = store.persistence.loadMedia?.(key);
    if (!audio) fail("الرسالة الصوتية سالات المدة ديالها");
    return audio;
  }
  if (path === "/api/profile" && method === "POST")
    return store.commit(() => {
      const user = store.state.users[id];
      const previousIcon=user.avatarIcon || 'UserRound';
      if(body.blacianVoice!==undefined) {
        if(!['first','each'].includes(body.blacianVoice) || !progress(user,store.isAdmin(id)).owned.includes('avatar-blacian'))fail('هاد الاختيار غير لمالين Blacian');
        user.blacianVoice=body.blacianVoice;
      }
      if (body.name !== undefined) {
        if (
          typeof body.name !== "string" ||
          body.name.trim().length < 2 ||
          body.name.length > 24 ||
          /[\u0000-\u001f\u007f]/.test(body.name)
        )
          fail("السمية خاصها تكون بين 2 و24 حرف");
        user.name = body.name.trim();
      }
      if (body.bio !== undefined) {
        if (typeof body.bio !== "string" || body.bio.length > 80)
          fail("النبذة خاصها تكون أقل من 80 حرف");
        user.bio = body.bio.trim().replace(/[\u0000-\u001f\u007f]/g, "");
      }
      if (body.avatarColor !== undefined) {
        if (
          !["teal", "gold", "rose", "sky", "violet", "mint"].includes(
            body.avatarColor,
          )
        )
          fail("لون ما صالحش");
        user.avatarColor = body.avatarColor;
      }
      if (body.avatarIcon !== undefined) {
        if (
          ![
            "UserRound",
            "Crown",
            "Flame",
            "Star",
            "Sparkles",
            "Shield",
          ].includes(body.avatarIcon)
        )
          fail("أفاتار ما صالحش");
        user.avatarIcon = body.avatarIcon;
      }
      const avatar =
        body.avatar === undefined ? user.avatar || "" : body.avatar;
      if (
        typeof avatar !== "string" ||
        (avatar &&
          (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar) ||
            avatar.length > 24000))
      )
        fail("الصورة كبيرة بزاف ولا النوع ما صالحش");
      if (avatar) {
        const bytes = Buffer.from(avatar.split(",")[1], "base64");
        if (
          bytes[0] !== 255 ||
          bytes[1] !== 216 ||
          bytes.at(-2) !== 255 ||
          bytes.at(-1) !== 217
        )
          fail("الصورة ما صالحةش");
        try {
          const size = imageSize(bytes);
          if (
            size.type !== "jpg" ||
            size.width < 1 ||
            size.height < 1 ||
            size.width > 256 ||
            size.height > 256
          )
            fail("الصورة كبيرة بزاف");
        } catch {
          fail("الصورة ما صالحةش، عاود اختارها من الهاتف");
        }
      }
      store.state.users[id].avatar = avatar;
      if(body.avatar !== undefined || (body.avatarIcon !== undefined && body.avatarIcon!==previousIcon)) delete user.equipped?.portrait;
      return { ok: true };
    });
  if (path === "/api/blocks" && method === "POST")
    return store.commit(() => {
      if (
        body.user === id ||
        !store.state.users[body.user] ||
        typeof body.block !== "boolean"
      )
        fail("اختيار ما صالحش");
      const u = store.state.users[id];
      u.blocked = (u.blocked || []).filter((p) => p !== body.user);
      if (body.block) u.blocked = [...u.blocked, body.user].slice(-100);
      return { blocked: u.blocked };
    });
  const chat = path.match(/^\/api\/chat\/(global|\d{6}|(?:dm-|group-)[a-f0-9-]{36})$/);
  if (chat) {
    const scope = chat[1];
    if (scope !== "global") member(scope);
    const target = scope === "global" ? store.state : member(scope);
    if (method === 'POST' && body.type === 'react') return store.commit(() => {
      const current = scope === 'global' ? store.state : member(scope);
      store.canChat(id);
      canSpeak(current);
      const message = current.chat?.find(m => m.id === body.messageId && !m.deleted);
      if (!message || blocked(id, message.user) || !readable(current, message)) fail('الرسالة ما بقاتش متوفرة');
      if (body.reaction !== null && !chatReactions.some(([key]) => key === body.reaction)) fail('تفاعل ما صالحش');
      message.reactionUsers ||= {};
      if (body.reaction === null) delete message.reactionUsers[id];
      else {
        if (!Object.hasOwn(message.reactionUsers, id) && Object.keys(message.reactionUsers).length >= 200)
          fail('وصلات الرسالة للحد ديال التفاعلات');
        Object.defineProperty(message.reactionUsers, id, {value:body.reaction,writable:true,enumerable:true,configurable:true});
      }
      return { ok: true };
    });
    if (method === 'POST' && body.type === 'delete') return store.commit(() => {
      const current = scope === 'global' ? store.state : member(scope);
      const message = current.chat?.find(m => m.id === body.messageId);
      if (!message || message.user !== id) fail('تقدر تحيد غير الرسائل ديالك');
      message.deleted = true;
      message.text = 'تحيدات هاد الرسالة';
      delete message.audio;
      delete message.sticker;
      delete message.reactionUsers;
      return { ok: true };
    });
    if(method === 'POST' && body.type === 'read' && /^(dm-|group-)/.test(scope)) return store.commit(()=>{const r=member(scope);const seq=body.seq ?? r.chatSeq ?? 0;if(!Number.isInteger(seq)||seq<0||seq>(r.chatSeq || 0))fail('قراءة ما صالحةش');r.read ||= {};r.read[id]=Math.max(r.read[id] || 0,seq);return {ok:true};});
    if (method === "POST" && body.type === "typing") {
      store.canChat(id);
      canSpeak(target);
      store.typing ||= new Map();
      for (const [key, value] of store.typing)
        if (value.until < now()) store.typing.delete(key);
      const key = `${scope}:${id}`;
      if (body.active)
        store.typing.set(key, { scope, user: id, until: now() + 5000 });
      else store.typing.delete(key);
      return { ok: true };
    }
    if (method === "GET") {
      const entries =
        (scope === "global"
          ? store.state.chat
          : target.chat) || [];
      const messages = entries
        .map(({ reactionUsers, ...m }, index) => ({
          ...m,
          ...(!m.deleted && reactionUsers ? {
            reactions: Object.entries(reactionUsers).reduce((counts, [actor, key]) => {
              if (!blocked(id, actor)) counts[key] = (counts[key] || 0) + 1;
              return counts;
            }, {}),
            myReaction: Object.hasOwn(reactionUsers, id) ? reactionUsers[id] : null,
          } : {}),
          seq:
            m.seq ||
            (target.chatSeq || entries.length) - entries.length + index + 1,
        }))
        .filter((m) => !blocked(id, m.user) && readable(target, m))
        .slice(-50);
      const profiles = Object.fromEntries(
        [...new Set(messages.map((m) => m.user))].map((key) => [
          key,
          {
            name: store.state.users[key]?.name || key,
            avatar: avatarOf(store.state.users[key] || {}),
            avatarColor: store.state.users[key]?.avatarColor || "teal",
            avatarIcon: store.state.users[key]?.avatarIcon || "UserRound",
            badge: badgeFor(store.state.users[key] || {}),
            progression: progress(store.state.users[key] || {}, store.isAdmin(key)),
            isAdmin: store.isAdmin(key),
            online: (store.presence?.get(key) || 0) > now(),
          },
        ]),
      );
      const typing = [...(store.typing?.values() || [])]
        .filter(
          (p) =>
            p.scope === scope &&
            p.user !== id &&
            p.until > now() &&
            (!ghost(target, p.user) || ghost(target, id)) &&
            !blocked(id, p.user),
        )
        .map((p) => store.state.users[p.user]?.name)
        .filter(Boolean);
      const peer=scope.startsWith('dm-') ? store.state.users[target.players.find(p=>p!==id)] : null;
      if(scope.startsWith('group-'))return {messages,profiles,typing,group:{id:scope,name:target.name,count:target.players.length,owner:target.owner},callCount:Object.values(target.voice || {}).filter(p=>p.until>now()).length};
      return { messages, profiles, typing, ...(peer?{readSeq:target.read?.[peer.id] || 0,peer:{online:(store.presence?.get(peer.id) || 0)>now(),name:peer.name,id:peer.id,avatar:peer.avatar || '',avatarColor:peer.avatarColor,avatarIcon:peer.avatarIcon,badge:badgeFor(peer),bio:peer.bio || '',progression:progress(peer,store.isAdmin(peer.id))}}:{}) };
    }
    if (method === "POST")
      return store.commit(() => {
        canSpeak(scope === 'global' ? store.state : member(scope));
        store.canChat(id);
        const u = store.state.users[id];
        if (now() - (u.lastChat || 0) < 1200)
          fail("تسنى شوية قبل الرسالة الجاية");
        const audio = body.audio;
        const sticker = body.sticker && stickers.find(s => s.id === body.sticker);
        if (body.sticker !== undefined && (!sticker || audio || body.text)) fail('ستيكر ما صالحش');
        if (audio) {
          if (
            !store.persistence.saveMedia ||
            typeof audio.data !== "string" ||
            audio.data.length > 320000 ||
            !/^[A-Za-z0-9+/]+={0,2}$/.test(audio.data) ||
            !["audio/webm", "audio/ogg", "audio/mp4"].includes(audio.mime) ||
            !Number.isFinite(audio.duration) ||
            audio.duration < 0.2 ||
            audio.duration > 20.5
          )
            fail("الرسالة الصوتية خاصها تكون أقل من 20 ثانية و240KB");
          const bytes = Buffer.from(audio.data, "base64");
          const valid =
            audio.mime === "audio/webm"
              ? bytes.subarray(0, 4).toString("hex") === "1a45dfa3"
              : audio.mime === "audio/ogg"
                ? bytes.subarray(0, 4).toString() === "OggS"
                : bytes.subarray(4, 8).toString() === "ftyp";
          if (!valid || bytes.length < 32 || bytes.length > 240000)
            fail("الصوت ما صالحش");
        }
        if (
          !audio && !sticker &&
          (typeof body.text !== "string" ||
            !body.text.trim() ||
            body.text.length > 300)
        )
          fail("الرسالة خاصها تكون بين 1 و300 حرف");
        const entry = {
          id: randomUUID(),
          user: id,
          text: (audio ? "" : sticker ? sticker.label : body.text)
            .trim()
            .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ""),
          at: now(),
          ...(sticker ? { sticker: sticker.id } : {}),
          ...(ghost(scope === 'global' ? store.state : member(scope), id) ? { ghost: true } : {}),
        };
        const target =
          scope === "global" ? store.state : member(scope);
        entry.seq = target.chatSeq =
          (target.chatSeq || target.chat?.length || 0) + 1;
        if (audio) {
          entry.audio = { duration: audio.duration, mime: audio.mime };
          store.persistence.saveMedia(entry.id, JSON.stringify(audio));
        }
        if ((!u.blacianMessageSent || u.blacianVoice==='each') && progress(u, store.isAdmin(id)).equipped.portrait === 'avatar-blacian') {
          entry.effect = 'blacian';
          entry.effectKey = u.blacianVoice==='each' ? `${u.loginEffect}:${entry.id}` : u.loginEffect;
          u.blacianMessageSent = true;
        }
        target.chat = [...(target.chat || []), entry].slice(-50);
        store.typing?.delete(`${scope}:${id}`);
        u.lastChat = now();
        return { ok: true };
      });
  }
  const voice = path.match(/^\/api\/voice\/(\d{6}|(?:dm-|group-)[a-f0-9-]{36})$/);
  if (voice && method === "POST") {
    const code = voice[1],
      initial = member(code);
    if (body.type !== 'leave') store.canChat(id);
    if (body.type !== 'leave' && initial.kind === 'among' && initial.status === 'playing' && (initial.game.phase !== 'meeting' || ghost(initial, id))) fail('الصوت غير للأحياء فالاجتماع');
    if (
      body.type !== "leave" &&
      (initial.status === "cancelled" ||
        initial.game?.out.includes(initial.players.indexOf(id)))
    )
      fail("خرجتي من الطابلة");
    return store.commit(() => {
      const room = member(code);
      room.voice ||= {};
      room.signals ||= [];
      room.signalSeq ||= 0;
      for (const [key, peer] of Object.entries(room.voice))
        if (
          peer.until < now() ||
          !room.players.includes(key) ||
          ghost(room, key) ||
          store.restricted(key, 'mute') || store.restricted(key, 'ban') ||
          room.game?.out.includes(room.players.indexOf(key))
        )
          delete room.voice[key];
      room.signals = room.signals.filter((s) => s.at > now() - 45000);
      if (body.type === "join") {
        const session = randomUUID();
        room.voice[id] = { session, until: now() + 35000, muted: false };
        room.signals = room.signals.filter((s) => s.from !== id && s.to !== id);
        return {
          session,
          iceServers: ice,
          relay: ice.some(
            (s) =>
              JSON.stringify(s.urls).includes("turn:") ||
              JSON.stringify(s.urls).includes("turns:"),
          ),
        };
      }
      const self = room.voice[id];
      if (!self || self.session !== body.session) fail("عاود دخل للمكالمة");
      if (body.type === "leave") {
        delete room.voice[id];
        return { ok: true };
      }
      self.until = now() + 35000;
      if (body.type === "poll") {
        self.muted = !!body.muted;
        self.camera = typeof body.camera === 'boolean' ? body.camera : null;
        return {
          peers: Object.entries(room.voice)
            .filter(([key]) => key !== id && !blocked(id, key))
            .map(([key, p]) => ({
              id: key,
              name: store.state.users[key].name,
              session: p.session,
              muted: p.muted,
              camera: p.camera,
            })),
          signals: room.signals.filter(
            (s) =>
              s.to === id &&
              s.targetSession === self.session &&
              s.seq > (Number(body.after) || 0) &&
              !blocked(id, s.from),
          ),
          cursor: room.signalSeq,
        };
      }
      if (body.type === "signal") {
        const target = room.voice[body.to];
        if (
          !target ||
          !room.players.includes(body.to) ||
          body.to === id ||
          target.session !== body.targetSession ||
          blocked(id, body.to)
        )
          fail("اللاعب ما متاصلش بالصوت");
        const payload = body.payload;
        if (
          !payload ||
          !["offer", "answer", "candidate"].includes(payload.type) ||
          JSON.stringify(payload).length > 14000
        )
          fail("إشارة ما صالحةش");
        if (
          room.signals.filter((s) => s.from === id && s.at > now() - 10000)
            .length >= 80
        )
          fail("إشارات كثيرة بزاف");
        room.signals.push({
          seq: ++room.signalSeq,
          from: id,
          to: body.to,
          session: self.session,
          targetSession: target.session,
          payload,
          at: now(),
        });
        room.signals = room.signals.slice(-240);
        return { ok: true };
      }
      fail("طلب ما صالحش");
    });
  }
  return undefined;
}
