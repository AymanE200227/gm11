export class SoundBank {
  constructor({preload=true}={}) {
    this.preload=preload;
    this.enabled = true;
    this.volume = .45;
    try {
      this.enabled = localStorage.getItem("game11-sound") !== "off";
      this.volume = Number(localStorage.getItem("game11-volume") ?? 0.45);
    } catch { /* Private browsing can block storage. */ }
    this.buffers = new Map();
    this.loading = new Map();
    this.sources = new Set();
    this.cardSources = new Set();
    document.addEventListener('game11-card-deal', () => this.cardFoley(4));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stopCards();
    });
    const unlock = () => this.unlock();
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
  }
  async unlock() {
    try {
      this.context ||= new (window.AudioContext || window.webkitAudioContext)();
      await this.context.resume();
      if (this.enabled && this.preload)
        for (const name of ["card", "sweep", "hit", "win", "streak"])
          this.load(name).catch(() => {});
    } catch {
      /* Sound is optional when the browser blocks audio. */
    }
  }
  async load(name) {
    if (this.buffers.has(name)) return this.buffers.get(name);
    if (!this.loading.has(name))
      this.loading.set(
        name,
        fetch(name.startsWith('recovered/') ? `/audio/${name}` : `/audio/${name}.wav`)
          .then((r) => {
            if (!r.ok) throw Error("Audio unavailable");
            return r.arrayBuffer();
          })
          .then((b) => this.context.decodeAudioData(b))
          .then((b) => {
            this.buffers.set(name, b);
            return b;
          }),
      );
    return this.loading.get(name);
  }
  async play(name) {
    if (!this.enabled || !this.context) return;
    if (name === 'message' || name === 'private-message') return this.playMessage(name === 'private-message');
    if (name === "click") {
      if (this.context.state !== "running") {
        try {
          await this.context.resume();
        } catch {
          return;
        }
      }
      return this.playClick();
    }
    if (this.context.state !== "running") return;
    try {
      const buffer = await this.load(name);
      const tableCue = /^recovered\/(ronda|carta)\//.test(name);
      if (!this.enabled || this.context.state !== "running" || (tableCue && document.hidden)) return;
      if (name !== "card") this.stop(!tableCue);
      const source = this.context.createBufferSource(),
        gain = this.context.createGain();
      source.buffer = buffer;
      gain.gain.value = this.volume;
      source.connect(gain);
      gain.connect(this.context.destination);
      this.sources.add(source);
      source.onended = () => { this.sources.delete(source); source.disconnect(); gain.disconnect(); };
      const duration = Math.min(
        buffer.duration,
        name.startsWith('recovered/') ? 20 : name === "win" ? 5 : name === "streak" ? 8 : 4,
      );
      gain.gain.setValueAtTime(
        this.volume,
        this.context.currentTime + Math.max(0, duration - 0.25),
      );
      gain.gain.linearRampToValueAtTime(0, this.context.currentTime + duration);
      source.start(0, 0, duration);
    } catch {
      /* A missing sound must not interrupt a turn. */
    }
  }
  // Short paper flicks layered under the recovered voices and impact samples.
  cardFoley(count, delay = 0) {
    const context = this.context;
    if (!this.enabled || !this.volume || context?.state !== 'running' || document.hidden) return;
    const buffer = this.buffers.get('card');
    if (!buffer) return;
    for (let i = 0; i < count && this.cardSources.size < 6; i++) {
      const source = context.createBufferSource(), gain = context.createGain();
      const at = context.currentTime + delay + i * .068;
      source.buffer = buffer;
      source.playbackRate.value = 1.16 + (i % 3) * .11;
      gain.gain.setValueAtTime(this.volume * .38, at);
      gain.gain.linearRampToValueAtTime(0, at + .11);
      source.connect(gain).connect(context.destination);
      this.cardSources.add(source);
      source.onended = () => { this.cardSources.delete(source); source.disconnect(); gain.disconnect(); };
      source.start(at, 0, .15);
    }
  }
  stopCards() {
    for (const source of this.cardSources) source.stop();
    this.cardSources.clear();
  }
  playGame(kind, event, userId, fallback) {
    if(!event.result&&['chess','xo4','tictactoe','dama','parcheesi'].includes(kind)&&fallback==='card'){
      const pitch={chess:310,xo4:720,tictactoe:720,dama:420,parcheesi:event.token===undefined?860:530}[kind];
      return this.playClick(pitch);
    }
    if (!['carta', 'ronda'].includes(kind)) return this.play(fallback);
    if (document.hidden) return;
    if (!event.result) {
      if (event.type === 'capture' || event.type === 'sweep') this.cardFoley(event.type === 'sweep' ? 3 : 2, .18);
      else if (event.type === 'hit') this.cardFoley(2, .1);
      else if (event.card) this.cardFoley(1, .16);
    }
    const result = event.result ? (event.winner === userId ? 'win' : event.winner ? 'lose' : 'draw') : null;
    if (kind === 'carta') {
      return this.play(`recovered/carta/${result === 'win' || result === 'lose' ? `${result}.mp3` : event.type === 'draw' || (event.type === 'move' && !event.card) ? 'draw.wav' : 'play.wav'}`);
    }
    const file = result === 'win' ? 'cheering' : result === 'lose' ? 'youlose' : result === 'draw' ? 'equality' : event.type === 'sweep' ? 'missa' : event.type === 'capture' ? 'darba' : event.type === 'draw' ? 'draw' : 'dispatch';
    return this.play(`recovered/ronda/${file}.mp3`);
  }
  playClick(pitch=540) {
    if (!this.enabled || !this.volume || document.hidden || !this.context || this.context.state !== "running")
      return;
    try {
      const now = this.context.currentTime,
        oscillator = this.context.createOscillator(),
        gain = this.context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(pitch, now);
      oscillator.frequency.exponentialRampToValueAtTime(220, now + 0.035);
      gain.gain.setValueAtTime(Math.min(this.volume * 0.15, 0.07), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      oscillator.connect(gain);
      gain.connect(this.context.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.07);
    } catch {
      /* The tap cue must never interrupt a game action. */
    }
  }
  stop(includeCards = true) {
    if (includeCards) this.stopCards();
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {}
    }
    this.sources.clear();
  }
  playMessage(privateMessage) {
    if (!this.enabled || this.context?.state !== 'running' || Date.now()-(this.lastMessage || 0)<900) return;
    this.lastMessage=Date.now();
    const start=this.context.currentTime;
    for(const [index,frequency] of (privateMessage?[660,880]:[660]).entries()) {
      const tone=this.context.createOscillator(),gain=this.context.createGain(),at=start+index*.12;
      tone.type='sine';tone.frequency.value=frequency;
      gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,this.volume*.12),at+.015);gain.gain.exponentialRampToValueAtTime(.0001,at+.22);
      tone.connect(gain);gain.connect(this.context.destination);this.sources.add(tone);
      tone.onended=()=>{this.sources.delete(tone);tone.disconnect();gain.disconnect();};tone.start(at);tone.stop(at+.23);
    }
  }
  setEnabled(enabled) {
    this.enabled = enabled;
    localStorage.setItem("game11-sound", enabled ? "on" : "off");
    if (!enabled) this.stop();
    else this.unlock();
  }
  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, Number(value)));
    localStorage.setItem("game11-volume", String(this.volume));
  }
}

export function soundForEvent(event, kind, userId) {
  if (event.result && event.winner === userId)
    return event.streak > 0 && event.streak % 5 === 0
      ? "streak"
      : kind === "tictactoe"
        ? "sweep"
        : "win";
  if (event.type === "sweep") return "sweep";
  if (["hit", "capture"].includes(event.type)) return "hit";
  return event.type === "move" || (event.type === "draw" && kind === "carta") ? "card" : null;
}
