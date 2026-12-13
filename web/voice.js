// One deterministic offerer per pair avoids offer collisions.
export class TableVoice {
  constructor(api, update, notify) {
    this.api = api;
    this.update = update;
    this.notify = notify;
    this.peers = new Map();
    this.stream = null;
    this.muted = false;
    this.status = "";
    this.polling = false;
    this.generation = 0;
    addEventListener("pagehide", () => this.leave());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.leave();
    });
  }
  async join(room, user, options = {}) {
    await this.leave();
    this.video=options.video===true;this.mediaHost=options.host;
    if (!isSecureContext || !navigator.mediaDevices?.getUserMedia)
      throw Error("الميكرو خاصو HTTPS ومتصفح كيدعمو");
    const generation = ++this.generation;
    this.status = this.video ? "كنطلبو الكاميرا والميكرو…" : "كنطلبو الميكرو…";
    this.update();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: this.video ? {facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:20,max:24}} : false,
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const result = await this.api(`/voice/${room}`, { type: "join" });
      if (generation !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        this.api(`/voice/${room}`, {
          type: "leave",
          session: result.session,
        }).catch(() => {});
        return;
      }
      this.stream = stream;
      this.room = room;
      this.user = user;
      this.session = result.session;
      this.ice = result.iceServers;
      this.relay = result.relay;
      this.cursor = 0;
      this.muted = false;
      this.failures = 0;
      this.status = this.video ? "الكاميرا شاعلة · كنتسناو صحابك" : "الصوت شاعل · كنتسناو صحابك";
      this.update();
      this.timer = setInterval(() => this.poll(), 1500);
      await this.poll();
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      if(generation!==this.generation)return;
      this.status = "";
      this.update();
      throw Error(
        e.name === "NotAllowedError"
          ? (this.video ? "خاصك تسمح بالكاميرا والميكرو من إعدادات الأذونات." : "خاصك تسمح بالميكرو باش تهضر")
          : e.name === 'NotFoundError' ? "ما لقيناش الكاميرا ولا الميكرو فهاد الجهاز."
          : "ما قدرناش نربطو المكالمة. تأكد من الجهاز والاتصال وعاود جرب.",
      );
    }
  }
  async leave() {
    this.generation++;
    this.failure = '';
    clearInterval(this.timer);
    const room = this.room,
      session = this.session;
    this.room = null;
    this.session = null;
    this.status = "";
    this.muted = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    for (const id of [...this.peers.keys()]) this.closePeer(id);
    this.update();
    if (room && session)
      this.api(`/voice/${room}`, { type: "leave", session }).catch(() => {});
  }
  toggleMute() {
    this.muted = !this.muted;
    this.stream?.getAudioTracks().forEach((t) => (t.enabled = !this.muted));
    this.update();
  }
  closePeer(id) {
    const p = this.peers.get(id);
    if (p) {
      p.pc.close();
      p.audio.remove();
      this.mediaHost?.querySelector(`[data-peer="${id}"]`)?.remove();
      this.peers.delete(id);
    }
  }
  async signal(peer, payload) {
    if (!this.session) return;
    await this.api(`/voice/${this.room}`, {
      type: "signal",
      session: this.session,
      to: peer.id,
      targetSession: peer.session,
      payload,
    });
  }
  makePeer(info) {
    const pc = new RTCPeerConnection({ iceServers: this.ice }),
      audio = document.createElement(this.video ? "video" : "audio");
    audio.autoplay = true;
    audio.setAttribute("playsinline", "");
    audio.dataset.voice = info.id;
    (this.mediaHost || document.body).append(audio);
    const peer = { ...info, pc, audio, candidates: [], created: Date.now() };
    this.peers.set(info.id, peer);
    this.stream.getTracks().forEach((t) => pc.addTrack(t, this.stream));
    pc.onicecandidate = (e) => {
      if (e.candidate)
        this.signal(peer, {
          type: "candidate",
          candidate: e.candidate.toJSON(),
        }).catch(() => {});
    };
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0];
      this.update();
      audio.play().catch(() => {
        this.status = "ضغط على السماعة باش تسمع";
        this.update();
      });
    };
    pc.onconnectionstatechange = () => this.updateStatus();
    return peer;
  }
  updateStatus() {
    if (!this.stream) return;
    const peers = [...this.peers.values()];
    if (
      peers.some(
        (p) =>
          p.pc.connectionState === "failed" ||
          (Date.now() - p.created > 18000 &&
            p.pc.connectionState !== "connected"),
      )
    )
      this.status = "الاتصال تعذر · جرّب شبكة أخرى أو TURN";
    else if (peers.some((p) => p.pc.connectionState === "disconnected"))
      this.status = "تقطع الصوت · عاود دخل";
    else if (peers.some((p) => p.pc.connectionState === "connected"))
      this.status = this.video ? "متاصلين بالفيديو" : "متاصلين بالصوت";
    else
      this.status = peers.length
        ? "كنربطو الصوت…"
        : this.video ? "الكاميرا شاعلة · كنتسناو صحابك" : "الصوت شاعل · كنتسناو صحابك";
    this.update();
  }
  async poll() {
    if (this.polling || !this.session) return;
    this.polling = true;
    const generation = this.generation;
    try {
      const data = await this.api(`/voice/${this.room}`, {
        type: "poll",
        session: this.session,
        after: this.cursor,
        muted: this.muted,
        camera: this.video && this.stream.getVideoTracks().some(t=>t.enabled && t.readyState==='live'),
      });
      if (generation !== this.generation) return;
      this.failures = 0;
      for (const [id, p] of this.peers)
        if (!data.peers.some((x) => x.id === id && x.session === p.session))
          this.closePeer(id);
      for (const info of data.peers) {
        let peer = this.peers.get(info.id);
        if (!peer) {
          peer = this.makePeer(info);
          if (this.user < info.id) {
            await peer.pc.setLocalDescription(await peer.pc.createOffer());
            await this.signal(peer, {
              type: "offer",
              sdp: peer.pc.localDescription.sdp,
            });
          }
        }
        peer.muted = info.muted;
        peer.camera = info.camera;
      }
      for (const signal of data.signals) {
        const peer = this.peers.get(signal.from);
        if (!peer || peer.session !== signal.session) continue;
        const payload = signal.payload;
        if (payload.type === "candidate") {
          if (peer.pc.remoteDescription)
            await peer.pc.addIceCandidate(payload.candidate);
          else peer.candidates.push(payload.candidate);
        } else {
          await peer.pc.setRemoteDescription({
            type: payload.type,
            sdp: payload.sdp,
          });
          for (const c of peer.candidates) await peer.pc.addIceCandidate(c);
          peer.candidates = [];
          if (payload.type === "offer") {
            await peer.pc.setLocalDescription(await peer.pc.createAnswer());
            await this.signal(peer, {
              type: "answer",
              sdp: peer.pc.localDescription.sdp,
            });
          }
        }
      }
      this.cursor = data.cursor;
      this.updateStatus();
    } catch {
      if (generation === this.generation) {
        this.status = "تقطع الصوت · عاود دخل";
        this.update();
        if (++this.failures >= 3) {
          await this.leave();
          this.failure = 'تسدات المكالمة حيث تقطع الاتصال. عاود جرب.';
          this.update();
          this.notify("تسد الميكرو حيث تقطع الاتصال");
        }
      }
    } finally {
      this.polling = false;
    }
  }
  resumeAudio() {
    for (const p of this.peers.values()) p.audio.play().catch(() => {});
  }
}
