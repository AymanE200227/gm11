import { randomInt } from 'node:crypto';
import { walkable, distance, visible, STATIONS, EMERGENCY, VENTS } from '../web/ship-map.js';

const check = (ok, message) => { if (!ok) throw Error(message); };
const alive = g => g.members.map((p, i) => p.alive && !p.left ? i : -1).filter(i => i >= 0);
export function createAmong(count, now = Date.now()) {
  const imp = randomInt(count);
  return { kind: 'among', phase: 'round', winner: null, draw: false, out: [], turn: 0,
    started: now, expires: now + 1200000, sabotage: null, sabotageReady: now + 20000,
    meetingReady: now + 15000, meeting: null, bodies: [], notice: null,
    members: Array.from({ length: count }, (_, i) => {
      const first = randomInt(STATIONS.length);
      return { x: 8 + i % 5, y: 3 + Math.floor(i / 5),
        role: i === imp ? 'impostor' : 'crew', alive: true, left: false,
        tasks: [first, (first + 2) % 5, (first + 3) % 5], completed: [],
        task: null, lastMove: 0, lastSeen: now, killReady: now + 20000,
        ventReady: 0, emergencies: 1 };
    }) };
}
function win(g, team, reason) {
  if (g.winner !== null || g.draw) return;
  g.winner = team; g.reason = reason; g.phase = 'ended';
}
function completedAssignment(p) {
  return p.tasks.length === 3 && new Set(p.tasks).size === 3 &&
    p.tasks.every(i => Number.isInteger(i) && STATIONS[i] && p.completed.includes(i));
}
function victory(g) {
  if (g.winner !== null || g.draw) return;
  // A fully abandoned round has no winning team. Refund through the existing draw path.
  if (g.members.every(p => p.left)) {
    g.draw = true; g.phase = 'ended'; g.reason = 'انقطع الاتصال بجميع اللاعبين'; return;
  }
  const living = alive(g), impostors = living.filter(i => g.members[i].role === 'impostor');
  if (!impostors.length) return win(g, 'crew', 'تم كشف المخرب');
  if (impostors.length >= living.length - impostors.length) return win(g, 'impostor', 'المخرب سيطر على السفينة');
  const crew = g.members.filter(p => p.role === 'crew' && !p.left);
  if (crew.length && crew.every(completedAssignment)) win(g, 'crew', 'كملتو جميع المهام');
}
function meeting(g, who, body, now) {
  g.phase = 'meeting';
  g.meeting = { caller: who, body, discussUntil: now + 15000, until: now + 45000, votes: {} };
  g.sabotage = null;
  g.members.forEach(p => { p.task = null; });
}
function finishMeeting(g, now) {
  const counts = new Map();
  for (const [who, target] of Object.entries(g.meeting.votes)) {
    if (!g.members[who]?.alive || g.members[who].left) continue;
    if (target !== -1 && (!g.members[target]?.alive || g.members[target].left)) continue;
    counts.set(target, (counts.get(target) || 0) + 1);
  }
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  const ejected = ranked.length && ranked[0][0] !== -1 && ranked[0][1] > (ranked[1]?.[1] || 0) ? ranked[0][0] : null;
  if (ejected !== null) g.members[ejected].alive = false;
  g.notice = { ejected, at: now };
  g.bodies = []; g.meeting = null; g.phase = 'round';
  g.meetingReady = now + 20000; g.sabotageReady = now + 20000;
  g.members.forEach((p, i) => { p.x = 8 + i % 5; p.y = 3 + Math.floor(i / 5); p.killReady = now + 20000; });
  victory(g);
}
function phaseDeadline(g) {
  return Math.min(g.expires, g.phase === 'meeting' ? g.meeting.until : Infinity,
    g.sabotage?.kind === 'reactor' ? g.sabotage.until : Infinity);
}
export function amongTick(g, now = Date.now()) {
  while (g.winner === null && !g.draw) {
    // Preserve the full-table abandonment refund within a phase. If anyone
    // remains connected, process losses chronologically, batching only ties.
    // A late server wakeup must not change parity or the eligible winning team.
    const horizon = Math.min(now, phaseDeadline(g));
    const abandoned = g.members.every(p => p.left || horizon - p.lastSeen >= 120000);
    const at = abandoned ? horizon : Math.min(horizon, amongDeadline(g));
    resolveTick(g, at);
    if (at >= now) break;
  }
}
function resolveTick(g, now) {
  for (const [i, p] of g.members.entries()) {
    if (!p.left && now - p.lastSeen >= 120000) {
      p.left = true; p.alive = false; p.task = null; g.out.push(i);
    }
  }
  victory(g);
  if (g.winner !== null || g.draw) return;
  if (g.sabotage?.kind === 'reactor' && g.sabotage.until <= now) win(g, 'impostor', 'سالا وقت المفاعل');
  else if (now >= g.expires) { g.draw = true; g.phase = 'ended'; g.reason = 'سالا وقت الجولة'; }
  else if (g.phase === 'meeting' && (now >= g.meeting.until || (now >= g.meeting.discussUntil && alive(g).every(i => Object.hasOwn(g.meeting.votes, i))))) finishMeeting(g, now);
}
export function amongDeadline(g) {
  return Math.min(phaseDeadline(g), ...g.members.filter(p => !p.left).map(p => p.lastSeen + 120000));
}
export function amongMove(g, who, body, now = Date.now()) {
  const p = g.members[who];
  check(p && !p.left && g.phase !== 'ended', 'خرجتي من الجولة');
  // A deadline can pass between the request's store.tick() and this action.
  check(now < amongDeadline(g), 'سالا الوقت، عاود حدّث الجولة');
  p.lastSeen = now;
  if (body.type === 'leave') {
    p.left = true; p.alive = false; p.task = null; g.out.push(who); amongTick(g, now); return;
  }
  if (body.type === 'vote') {
    check(g.phase === 'meeting' && p.alive && now >= g.meeting.discussUntil, 'تسنى حتى يسالي النقاش');
    check(!Object.hasOwn(g.meeting.votes, who), 'صوتي ديجا');
    check(Number.isInteger(body.target) && (body.target === -1 || (g.members[body.target]?.alive && !g.members[body.target].left)), 'اختار لاعب باقي حي');
    g.meeting.votes[who] = body.target; amongTick(g, now); return;
  }
  check(g.phase === 'round', 'تسنى يسالي الاجتماع');
  if (body.type === 'move') {
    check(walkable(body.x, body.y) && Math.abs(body.x - p.x) + Math.abs(body.y - p.y) === 1, 'حركة ما صالحةش');
    check(now - p.lastMove >= 240, 'تحرك بشوية');
    p.x = body.x; p.y = body.y; p.lastMove = now; p.task = null;
  } else if (body.type === 'task-start') {
    check(p.role === 'crew' && p.tasks.includes(body.station) && !p.completed.includes(body.station), 'هاد المهمة ماشي ديالك');
    check(distance(p, STATIONS[body.station]) <= 1.1, 'قرب للمهمة');
    p.task = { station: body.station, started: now, code: Array.from({ length: 4 }, () => randomInt(4)) };
  } else if (body.type === 'task-finish') {
    check(p.role === 'crew' && p.task && distance(p, STATIONS[p.task.station]) <= 1.1, 'بدا المهمة من جديد');
    check(now - p.task.started >= 3000 && JSON.stringify(body.code) === JSON.stringify(p.task.code), 'تأكد من ترتيب الرموز');
    p.completed.push(p.task.station); p.task = null; victory(g);
  } else {
    check(p.alive, 'نتا شبح دابا، تقدر تكمل المهام');
    if (body.type === 'kill') {
      const victim = Number.isInteger(body.target) && g.members[body.target];
      check(p.role === 'impostor' && now >= p.killReady, 'تسنى يسالي وقت الإقصاء');
      check(victim?.alive && !victim.left && victim.role === 'crew' && visible(p, victim, 1.5), 'اللاعب بعيد عليك');
      victim.alive = false; victim.task = null;
      g.bodies.push({ seat: body.target, x: victim.x, y: victim.y });
      p.killReady = now + 20000; victory(g);
    } else if (body.type === 'report') {
      const found = g.bodies.find(b => b.seat === body.target && visible(p, b, 2));
      check(found, 'ما كاين حتى بلاغ قريب');
      meeting(g, who, body.target, now);
    } else if (body.type === 'emergency') {
      check(p.emergencies > 0 && now >= g.meetingReady && !g.sabotage && distance(p, EMERGENCY) <= 1.1, 'الاجتماع ما متاحش دابا');
      p.emergencies--; meeting(g, who, null, now);
    } else if (body.type === 'sabotage') {
      check(p.role === 'impostor' && !g.sabotage && now >= g.sabotageReady && ['lights', 'reactor'].includes(body.kind), 'التخريب ما متاحش دابا');
      g.sabotage = { kind: body.kind, until: body.kind === 'reactor' ? now + 60000 : null, fixes: [] };
      g.sabotageReady = now + 45000;
    } else if (body.type === 'repair') {
      check(g.sabotage && distance(p, STATIONS[g.sabotage.kind === 'lights' ? 2 : 0]) <= 1.1, 'قرب لمكان العطب');
      if (g.sabotage.kind === 'reactor') {
        g.sabotage.fixes = g.sabotage.fixes.filter(f => f.who !== who && now - f.at < 10000 && g.members[f.who].alive && !g.members[f.who].left && distance(g.members[f.who], STATIONS[0]) <= 1.1);
        g.sabotage.fixes.push({ who, at: now });
        if (g.sabotage.fixes.length < 2) return;
      }
      g.sabotage = null; g.sabotageReady = now + 30000;
    } else if (body.type === 'vent') {
      check(p.role === 'impostor' && now >= p.ventReady, 'التهوية ما متاحةش');
      const v = VENTS.findIndex(v => distance(p, v) <= 1.1);
      check(v >= 0, 'قرب لفتحة التهوية');
      const next = VENTS[(v + 1) % VENTS.length];
      p.x = next.x; p.y = next.y; p.ventReady = now + 10000; p.killReady = Math.max(p.killReady, now + 3000);
    } else check(false, 'حركة ما معروفةش');
  }
}
export function viewAmong(g, who) {
  const p = g.members[who], ended = g.phase === 'ended';
  const radius = !p.alive ? 30 : g.sabotage?.kind === 'lights' && p.role === 'crew' ? 2 : 5;
  const crew = g.members.filter(p => p.role === 'crew' && !p.left);
  return { kind: 'among', phase: g.phase, winner: g.winner, draw: g.draw, reason: g.reason,
    out: g.out, turn: 0, expires: g.expires,
    sabotage: g.sabotage ? { kind: g.sabotage.kind, until: g.sabotage.until } : null,
    sabotageReady: p.role === 'impostor' ? g.sabotageReady : null,
    meetingReady: g.meetingReady, notice: g.notice,
    me: { ...p, lastSeen: undefined, lastMove: undefined }, radius,
    progress: { done: crew.reduce((n, p) => n + p.tasks.filter(station => p.completed.includes(station)).length, 0), total: crew.reduce((n, p) => n + p.tasks.length, 0) },
    members: g.members.map((m, i) => ({ seat: i, alive: m.alive, left: m.left,
      role: ended || i === who ? m.role : undefined,
      ...(i === who || ended || (!p.left && m.alive && visible(p, m, radius)) ? { x: m.x, y: m.y } : {}) })),
    bodies: p.left && !ended ? [] : g.bodies.filter(b => visible(p, b, radius)),
    meeting: g.meeting ? { caller: g.meeting.caller, body: g.meeting.body, discussUntil: g.meeting.discussUntil,
      until: g.meeting.until, voted: Object.keys(g.meeting.votes).map(Number), myVote: g.meeting.votes[who] } : null };
}
