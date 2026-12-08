/**
 * Zero-asset procedural Web Audio API sound synthesizer for Reverse Flow.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rewindCombo = 0;
    this.lastRewindAt = 0;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) this.unlock();
    return this.muted;
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.08, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, gainPeak = 0.05, filterFreq = 800) {
    if (this.muted || !this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  play(eventType, detail = {}) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    switch (eventType) {
      case 'step':
        this._tone(210, 145, 0.055, 'triangle', 0.045);
        break;
      case 'wait':
        this._tone(520, 480, 0.045, 'sine', 0.03);
        break;
      case 'bump':
      case 'locked_bump':
        this._tone(130, 85, 0.08, 'sawtooth', 0.05);
        break;
      case 'push_crate':
        this._noise(0.09, 0.05, 420);
        if (detail.chrono) {
          this._tone(360, 540, 0.12, 'sine', 0.06);
        } else {
          this._tone(160, 120, 0.09, 'triangle', 0.055);
        }
        break;
      case 'bridge_pit':
        this._tone(150, 95, 0.12, 'triangle', 0.08);
        this._tone(detail.chrono ? 620 : 320, detail.chrono ? 930 : 420, 0.18, 'sine', 0.07, 0.04);
        break;
      case 'crumble':
        this._noise(0.16, 0.065, 650);
        this._tone(190, 85, 0.14, 'sawtooth', 0.04);
        break;
      case 'switch':
        this._tone(440, 660, 0.11, 'triangle', 0.07);
        break;
      case 'chrono_switch':
        this._tone(523.25, 783.99, 0.18, 'sine', 0.08);
        this._tone(1046.5, 1318.5, 0.22, 'triangle', 0.055, 0.06);
        break;
      case 'door_open':
        this._tone(260, 520, 0.16, 'sine', 0.065);
        break;
      case 'door_close':
        this._tone(420, 210, 0.14, 'sine', 0.05);
        break;
      case 'unlock_door':
        this._tone(587.33, 880, 0.14, 'triangle', 0.075);
        this._tone(880, 1174.66, 0.2, 'sine', 0.07, 0.07);
        break;
      case 'collect_key':
        this._tone(659.25, 880, 0.12, 'sine', 0.075);
        this._tone(987.77, 1318.5, 0.2, 'sine', 0.07, 0.07);
        break;
      case 'collect_crystal':
        this._tone(523.25, 1046.5, 0.14, 'sine', 0.07);
        this._tone(783.99, 1567.98, 0.2, 'triangle', 0.06, 0.06);
        break;
      case 'rewind': {
        const now = performance.now();
        if (now - this.lastRewindAt < 260) {
          this.rewindCombo = Math.min(12, this.rewindCombo + 1);
        } else {
          this.rewindCombo = 0;
        }
        this.lastRewindAt = now;
        const base = 280 + this.rewindCombo * 22;
        this._tone(base, base * 1.48, 0.095, 'sine', 0.07);
        this._tone(base * 0.5, base * 0.75, 0.09, 'triangle', 0.04);
        break;
      }
      case 'anchor_set':
        this._tone(523.25, 523.25, 0.18, 'sine', 0.08);
        this._tone(783.99, 783.99, 0.26, 'triangle', 0.065, 0.07);
        break;
      case 'anchor_recall':
        this._tone(880, 440, 0.16, 'sine', 0.075);
        this._tone(587.33, 1174.66, 0.24, 'triangle', 0.07, 0.06);
        break;
      case 'echo_spawn':
        this._tone(392, 587.33, 0.22, 'sine', 0.07);
        this._tone(523.25, 783.99, 0.26, 'sine', 0.065, 0.05);
        this._tone(659.25, 987.77, 0.3, 'triangle', 0.05, 0.1);
        break;
      case 'echo_fade':
        this._tone(620, 310, 0.18, 'sine', 0.045);
        break;
      case 'fall':
        this._tone(240, 68, 0.34, 'sawtooth', 0.08);
        this._tone(180, 55, 0.36, 'triangle', 0.07, 0.03);
        break;
      case 'paradox':
        this._tone(220, 140, 0.12, 'sawtooth', 0.07);
        this._tone(311, 195, 0.14, 'square', 0.05, 0.07);
        break;
      case 'no_energy':
        this._tone(185, 130, 0.11, 'square', 0.045);
        this._tone(145, 105, 0.13, 'square', 0.04, 0.09);
        break;
      case 'win': {
        const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
        notes.forEach((n, idx) => {
          this._tone(n, n, 0.28, 'triangle', 0.075, idx * 0.075);
          this._tone(n * 0.5, n * 0.5, 0.32, 'sine', 0.04, idx * 0.075);
        });
        break;
      }
      default:
        break;
    }
  }
}
