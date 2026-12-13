import {radioTracks} from './radio-catalog.js';
export class LobbyMusic {
  constructor() {
    this.enabled = localStorage.getItem('game11-music') !== 'off';
    const stored = Number(localStorage.getItem('game11-music-volume') ?? 0.12);
    this.volume = Number.isFinite(stored) ? Math.max(0, Math.min(0.3, stored)) : 0.12;
    this.track=localStorage.getItem('game11-radio-track') || 'lobby';
    this.audio = new Audio((radioTracks.find(t=>t.id===this.track) || radioTracks[0]).src);
    this.audio.loop = false;
    this.audio.addEventListener('ended',()=>this.next());
    this.audio.preload = 'none';
    this.audio.volume = this.volume;
    this.lobby = false;
    const unlock = () => { this.unlocked = true; this.sync(); };
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => this.sync());
    addEventListener('game11-native-pause', () => { this.audio.pause(); this.unlocked = false; });
    addEventListener('pagehide', () => this.audio.pause());
    // Keep voices and voice-note playback clear of background music.
    document.addEventListener('play', e => {
      if (e.target instanceof HTMLMediaElement && e.target !== this.audio) this.sync(true);
    }, true);
    document.addEventListener('pause', () => this.sync(), true);
    document.addEventListener('ended', () => this.sync(), true);
  }
  update(lobby, microphone = false) { this.lobby = lobby; this.microphone = microphone; this.sync(); }
  sync(playing = false) {
    const otherAudio = playing || [...document.querySelectorAll('audio')].some(a => !a.paused);
    if (!this.lobby || !this.enabled || !this.unlocked || this.microphone || document.hidden || otherAudio) this.audio.pause();
    else { this.audio.volume = this.volume; this.audio.play().catch(() => {}); }
  }
  setEnabled(value) { this.enabled = value; localStorage.setItem('game11-music', value ? 'on' : 'off'); this.sync(); }
  select(id) {
    const track=radioTracks.find(t=>t.id===id);if(!track)return;
    this.track=id;localStorage.setItem('game11-radio-track',id);
    this.audio.src=track.src;this.sync();
    window.dispatchEvent(new Event('game11-radio-change'));
  }
  next() {this.select(radioTracks[(radioTracks.findIndex(t=>t.id===this.track)+1)%radioTracks.length].id);}
  applyDefault(data) {
    if(this.revision===data.revision)return;
    this.revision=data.revision;
    if(String(data.revision)!==localStorage.getItem('game11-radio-revision')) {
      localStorage.setItem('game11-radio-revision',String(data.revision));this.select(data.track);
    }
  }
  setVolume(value) { this.volume = Math.max(0, Math.min(0.3, Number(value) || 0)); localStorage.setItem('game11-music-volume', this.volume); this.audio.volume = this.volume; }
}
