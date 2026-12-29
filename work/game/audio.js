// Playback of embedded, licensed field recordings + procedural SFX synthesis.
export class RecordingMixer {
  constructor(data) {
    this.data = data || {};
    this.buffers = {};
    this.channels = {};
    this.volume = 0.65;
    this.muted = false;
    this.ready = false;
    this.loading = false;
    this.screechNodes = null;
  }

  async unlock() {
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      this.ctx = new Context();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    if (this.loading || this.ready) return;
    this.loading = true;
    await Promise.all(
      Object.entries(this.data).map(async ([key, b64]) => {
        try {
          const s = atob(b64);
          const bytes = new Uint8Array(s.length);
          for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
          this.buffers[key] = await this.ctx.decodeAudioData(bytes.buffer);
        } catch (e) {
          console.warn('Recording unavailable', key, e);
        }
      })
    );
    this.ready = true;
    this.loading = false;
  }

  async importFile(kind, file) {
    await this.unlock();
    if (!this.ctx) return false;
    try {
      const buffer = await this.ctx.decodeAudioData(await file.arrayBuffer());
      this.stopKind(kind);
      this.buffers[kind] = buffer;
      return true;
    } catch {
      return false;
    }
  }

  setVolume(v, muted) {
    this.volume = v;
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : v, this.ctx.currentTime, 0.06);
    }
  }

  stopKind(kind) {
    for (const [id, c] of Object.entries(this.channels)) {
      if (c.kind === kind) this.stop(id);
    }
  }

  stop(id) {
    const c = this.channels[id];
    if (!c) return;
    try { c.source.stop(); } catch {}
    c.source.disconnect();
    c.gain.disconnect();
    c.pan?.disconnect();
    delete this.channels[id];
  }

  channel(id, kind, volume, position = null, rate = 1, loop = true) {
    if (!this.ctx || !this.buffers[kind]) return;
    let c = this.channels[id];
    if (!c) {
      const source = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      source.buffer = this.buffers[kind];
      source.loop = loop;
      if (loop) {
        const d = source.buffer.duration;
        if (kind === 'engine' && d > 25) { source.loopStart = 8; source.loopEnd = 20; }
        if (kind === 'birds' && d > 35) { source.loopStart = 5; source.loopEnd = 35; }
      }
      let pan = null;
      if (position) {
        pan = this.ctx.createPanner();
        pan.panningModel = 'HRTF';
        pan.distanceModel = 'inverse';
        pan.refDistance = 6;
        pan.maxDistance = 130;
        pan.rolloffFactor = 1.15;
        source.connect(pan);
        pan.connect(gain);
      } else {
        source.connect(gain);
      }
      gain.connect(this.master);
      gain.gain.value = volume;
      source.playbackRate.value = rate;
      c = { source, gain, pan, kind };
      this.channels[id] = c;
      source.onended = () => {
        if (this.channels[id] === c) {
          source.disconnect();
          gain.disconnect();
          pan?.disconnect();
          delete this.channels[id];
        }
      };
      source.start();
    }
    const now = this.ctx.currentTime;
    c.gain.gain.setTargetAtTime(Math.max(0, volume), now, 0.08);
    c.source.playbackRate.setTargetAtTime(rate, now, 0.1);
    if (position && c.pan) {
      c.pan.positionX.setTargetAtTime(position.x, now, 0.06);
      c.pan.positionY.setTargetAtTime(position.y || 1, now, 0.06);
      c.pan.positionZ.setTargetAtTime(position.z, now, 0.06);
    }
  }

  once(kind, position = null, volume = 0.6) {
    const id = 'once-' + kind;
    if (this.channels[id]) this.stop(id);
    this.channel(id, kind, volume, position, 1, false);
  }

  listen(camera) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    const p = camera.position;
    const f = camera.getWorldDirection(this.direction || (this.direction = p.clone()));
    if (l.positionX) {
      l.positionX.setTargetAtTime(p.x, t, 0.05);
      l.positionY.setTargetAtTime(p.y, t, 0.05);
      l.positionZ.setTargetAtTime(p.z, t, 0.05);
      l.forwardX.setTargetAtTime(f.x, t, 0.05);
      l.forwardY.setTargetAtTime(f.y, t, 0.05);
      l.forwardZ.setTargetAtTime(f.z, t, 0.05);
      l.upX.setTargetAtTime(0, t, 0.05);
      l.upY.setTargetAtTime(1, t, 0.05);
      l.upZ.setTargetAtTime(0, t, 0.05);
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }

  quiet() {
    for (const id of Object.keys(this.channels)) this.stop(id);
    this.setTireScreech(0);
  }

  // Synthesized distant or close thunder crack + deep low-pass rumble.
  playThunder(intensity = 0.9) {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 2.8;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      const env = Math.pow(1 - i / data.length, 1.55);
      const crack = i < ctx.sampleRate * 0.14 ? white * 0.65 * (1 - i / (ctx.sampleRate * 0.14)) : 0;
      data[i] = (last * 3.4 + crack) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 2.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.65 * intensity, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + dur);
  }

  // Continuous tire drift screech modulated by slip intensity (0..1).
  setTireScreech(amount, pitchScale = 1) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    if (amount <= 0.03) {
      if (this.screechNodes) {
        this.screechNodes.gain.gain.setTargetAtTime(0, now, 0.05);
      }
      return;
    }
    if (!this.screechNodes) {
      const dur = 1.0;
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1350;
      bp.Q.value = 6.5;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.master);
      src.start();
      this.screechNodes = { src, bp, gain };
    }
    this.screechNodes.bp.frequency.setTargetAtTime(1100 + pitchScale * 480, now, 0.06);
    this.screechNodes.gain.gain.setTargetAtTime(Math.min(0.24, amount * 0.22), now, 0.04);
  }

  // Short melodic UI / cash / door / ability cues.
  playCue(type = 'chime') {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = {
      chime: [523.25, 659.25, 783.99],
      cash: [659.25, 880, 1046.5],
      door: [220, 293.66],
      skill: [392, 587.33, 784],
      crash: [110, 65]
    }[type] || [440, 554];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'crash' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.001, now + idx * 0.07);
      gain.gain.linearRampToValueAtTime(type === 'crash' ? 0.18 : 0.14, now + idx * 0.07 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + (type === 'crash' ? 0.18 : 0.26));
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.3);
    });
  }
}
