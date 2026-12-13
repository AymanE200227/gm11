export class ChatRecorder {
  constructor(
    host,
    api,
    scope,
    icon,
    sent,
    beforeRecord = () => {},
    changed = () => {},
  ) {
    Object.assign(this, {
      host,
      api,
      scope,
      icon,
      sent,
      beforeRecord,
      changed,
    });
    this.generation = 0;
    this.render();
  }
  render(message = "") {
    this.active = false;
    this.host.innerHTML =
      '<div class="voice-note-tools"></div><div class="voice-note-draft"></div>';
    this.changed(false, message);
  }
  async start() {
    this.cancel();
    const generation = this.generation;
    this.active = true;
    this.changed(true);
    this.host.querySelector(".voice-note-tools").innerHTML =
      '<span class="record-status" role="status">كنطلبو الميكرو…</span>';
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw Error("التسجيل ما مدعومش فهاد المتصفح");
      await this.beforeRecord();
      if (generation !== this.generation) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          sampleRate: { ideal: 48000 },
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const mime = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((t) => MediaRecorder.isTypeSupported(t));
      if (!mime) throw Error("نوع التسجيل ما مدعومش");
      this.recorder = new MediaRecorder(stream, {
        mimeType: mime,
        audioBitsPerSecond: 64000,
      });
      const chunks = [];
      this.recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      this.recorder.onerror = () => {
        if (generation !== this.generation) return;
        this.cancel();
        this.render("ما قدرناش نسجلو، عاود جرّب");
      };
      this.recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (generation !== this.generation) return;
        this.stopWave();
        clearInterval(this.timer);
        const duration = Math.min(20, (Date.now() - this.started) / 1000);
        const blob = new Blob(chunks, { type: mime.split(";")[0] });
        if (duration < 0.2 || blob.size > 240000 || !blob.size) {
          this.cancel();
          this.render("التسجيل قصير بزاف ولا كبير، عاود جرّب");
          return;
        }
        this.draft = { blob, duration, mime: blob.type };
        this.url = URL.createObjectURL(blob);
        this.host.querySelector(".voice-note-tools").hidden = true;
        this.host.querySelector(".voice-note-draft").innerHTML =
          `<audio controls preload="metadata" src="${this.url}"></audio><button type="button" class="icon-button send-note" title="نصيفط الصوت" aria-label="نصيفط الصوت">${this.icon("Send")}</button><button type="button" class="icon-button cancel-note" title="نلغي التسجيل" aria-label="نلغي التسجيل">${this.icon("Trash2")}</button>`;
        this.host.querySelector(".send-note").onclick = () => this.send();
        this.host.querySelector(".cancel-note").onclick = () => {
          this.cancel();
          this.render();
        };
      };
      this.started = Date.now();
      this.recorder.start(250);
      this.host.querySelector(".voice-note-tools").innerHTML =
        `<button type="button" class="icon-button stop-note recording" title="نوقف التسجيل" aria-label="نوقف التسجيل">${this.icon("Square")}</button><span class="record-status" role="status"></span><div class="record-wave" aria-hidden="true">${"<i></i>".repeat(18)}</div><button type="button" class="icon-button cancel-note" title="نلغي التسجيل" aria-label="نلغي التسجيل">${this.icon("Trash2")}</button>`;
      this.startWave(stream);
      this.host.querySelector(".stop-note").onclick = () => this.stop();
      this.host.querySelector(".cancel-note").onclick = () => {
        this.cancel();
        this.render();
      };
      const tick = () => {
        const seconds = Math.floor((Date.now() - this.started) / 1000);
        this.host.querySelector(".record-status").textContent =
          `كنسجلو · ${seconds} / 20 ث`;
        if (seconds >= 20) this.stop();
      };
      tick();
      this.timer = setInterval(tick, 200);
    } catch (e) {
      if (generation !== this.generation) return;
      this.cancel();
      this.render(
        e.name === "NotAllowedError"
          ? "خاصك تسمح بالميكرو"
          : "تعذر التسجيل، عاود جرّب",
      );
    }
  }
  stop() {
    clearInterval(this.timer);
    if (this.recorder?.state === "recording") this.recorder.stop();
  }
  startWave(stream) {
    try {
      this.waveContext = new AudioContext();
      this.waveContext.resume().catch(() => {});
      const analyser = this.waveContext.createAnalyser();
      analyser.fftSize = 128;
      this.waveContext.createMediaStreamSource(stream).connect(analyser);
      const values = new Uint8Array(analyser.frequencyBinCount);
      const bars = [...this.host.querySelectorAll(".record-wave i")];
      const draw = () => {
        analyser.getByteFrequencyData(values);
        bars.forEach(
          (bar, i) =>
            (bar.style.height = `${4 + (values[i * 2] / 255) * 25}px`),
        );
        this.waveFrame = requestAnimationFrame(draw);
      };
      draw();
    } catch {
      this.stopWave();
    }
  }
  stopWave() {
    cancelAnimationFrame(this.waveFrame);
    this.waveContext?.close().catch(() => {});
    this.waveContext = null;
  }
  cancel() {
    this.generation++;
    this.stop();
    this.stopWave();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.draft = null;
    this.active = false;
  }
  async send() {
    if (!this.draft || this.sending) return;
    this.sending = true;
    const generation = this.generation,
      draft = this.draft;
    this.host.querySelector(".send-note").disabled = true;
    try {
      const bytes = new Uint8Array(await draft.blob.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      if (generation !== this.generation) return;
      await this.api(`/chat/${this.scope}`, {
        audio: {
          data: btoa(binary),
          mime: draft.mime,
          duration: draft.duration,
        },
      });
      if (generation !== this.generation) return;
      this.cancel();
      this.render();
      await this.sent();
    } catch (e) {
      if (generation === this.generation) {
        this.host.querySelector(".send-note").disabled = false;
        this.host.querySelector(".record-status").textContent = e.message;
        this.host.querySelector(".voice-note-tools").hidden = false;
      }
    } finally {
      this.sending = false;
    }
  }
}
