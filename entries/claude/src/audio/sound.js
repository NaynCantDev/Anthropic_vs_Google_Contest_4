// Âm thanh tổng hợp bằng WebAudio: không cần tệp âm thanh, không cần mạng.
// Mọi lệnh đều "an toàn": trình duyệt không hỗ trợ hoặc chưa được phép phát thì lặng lẽ bỏ qua.

const SOUNDS = {
  jump: { tones: [{ type: 'square', freq: 330, to: 560, dur: 0.12, gain: 0.07 }] },
  land: { noise: { dur: 0.07, gain: 0.08, freq: 500 } },
  plate: { tones: [{ type: 'triangle', freq: 520, to: 700, dur: 0.1, gain: 0.12 }] },
  lever: {
    tones: [
      { type: 'square', freq: 260, to: 200, dur: 0.07, gain: 0.1 },
      { type: 'triangle', freq: 620, to: 880, dur: 0.16, gain: 0.12, delay: 0.07 },
    ],
  },
  door: { tones: [{ type: 'sawtooth', freq: 140, to: 90, dur: 0.3, gain: 0.07 }], noise: { dur: 0.22, gain: 0.05, freq: 300 } },
  death: {
    tones: [
      { type: 'sawtooth', freq: 360, to: 70, dur: 0.5, gain: 0.14 },
      { type: 'square', freq: 180, to: 40, dur: 0.5, gain: 0.08 },
    ],
    noise: { dur: 0.3, gain: 0.1, freq: 900 },
  },
  win: {
    tones: [523, 659, 784, 1047].map((freq, i) => ({ type: 'triangle', freq, dur: 0.28, gain: 0.13, delay: i * 0.09 })),
  },
  echoCreated: {
    tones: [
      { type: 'sine', freq: 440, to: 880, dur: 0.35, gain: 0.12 },
      { type: 'sine', freq: 660, to: 1320, dur: 0.35, gain: 0.08, delay: 0.05 },
    ],
  },
  anchorSet: { tones: [{ type: 'sine', freq: 740, dur: 0.3, gain: 0.13 }, { type: 'sine', freq: 1110, dur: 0.3, gain: 0.07 }] },
  anchorReturn: { tones: [{ type: 'sawtooth', freq: 900, to: 160, dur: 0.4, gain: 0.1 }], noise: { dur: 0.3, gain: 0.07, freq: 1500 } },
  denied: { tones: [{ type: 'square', freq: 150, to: 110, dur: 0.18, gain: 0.1 }] },
  ui: { tones: [{ type: 'triangle', freq: 600, to: 760, dur: 0.06, gain: 0.08 }] },
};

const EVENT_TO_SOUND = {
  jump: 'jump',
  land: 'land',
  plate: 'plate',
  lever: 'lever',
  door: 'door',
  death: 'death',
  win: 'win',
  echoCreated: 'echoCreated',
  anchorSet: 'anchorSet',
  anchorReturn: 'anchorReturn',
  rewindDenied: 'denied',
  locked: 'denied',
  anchorNone: 'denied',
};

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.rewindLoop = null;
  }

  /** Phải gọi trong một thao tác của người dùng (phím/nhấp) thì trình duyệt mới cho phát. */
  unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.6;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.6;
    if (muted) this.setRewinding(false);
  }

  #tone({ type = 'square', freq, to = freq, dur = 0.1, gain = 0.1, delay = 0 }) {
    const { ctx } = this;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  #noise({ dur = 0.1, gain = 0.08, freq = 800 }) {
    const { ctx } = this;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const amp = ctx.createGain();
    const t0 = ctx.currentTime;
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(amp).connect(this.master);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    const def = SOUNDS[name];
    if (!def) return;
    try {
      def.tones?.forEach((t) => this.#tone(t));
      if (def.noise) this.#noise(def.noise);
    } catch {
      /* âm thanh không quan trọng: bỏ qua lỗi */
    }
  }

  /** Phát âm cho các sự kiện của Game trong khung hình vừa rồi. */
  handleEvents(events) {
    for (const e of events) {
      const name = EVENT_TO_SOUND[e.type];
      if (name) this.play(name);
    }
  }

  /** Âm "băng tua" liên tục: bật khi đang tua ngược, tắt khi thả phím. */
  setRewinding(on) {
    if (!this.ctx) return;
    try {
      if (on && !this.rewindLoop && !this.muted) {
        const { ctx } = this;
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const amp = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 190;
        lfo.type = 'sine';
        lfo.frequency.value = 9;
        lfoGain.gain.value = 70;
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        lfo.connect(lfoGain).connect(osc.frequency);
        osc.connect(filter).connect(amp).connect(this.master);
        amp.gain.setValueAtTime(0.0001, ctx.currentTime);
        amp.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.08);
        osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 1.2);
        osc.start();
        lfo.start();
        this.rewindLoop = { osc, lfo, amp };
      } else if (!on && this.rewindLoop) {
        const { osc, lfo, amp } = this.rewindLoop;
        const t = this.ctx.currentTime;
        amp.gain.cancelScheduledValues(t);
        amp.gain.setValueAtTime(Math.max(0.0001, amp.gain.value), t);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        osc.stop(t + 0.12);
        lfo.stop(t + 0.12);
        this.rewindLoop = null;
      }
    } catch {
      this.rewindLoop = null;
    }
  }
}
