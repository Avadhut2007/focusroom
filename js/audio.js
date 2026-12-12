/**
 * FocusRoom Ambient Audio Engine
 * Pure Web Audio API synthesizer — generates soothing ambient soundscapes
 * locally in the browser with zero external audio files or broken URLs.
 */

const SOUND_CHANNELS = [
  { id: "rain", name: "Soft Rain", emoji: "🌧️", defaultVol: 0.45 },
  { id: "brown", name: "Brown Noise", emoji: "🌊", defaultVol: 0.4 },
  { id: "fire", name: "Fireplace", emoji: "🔥", defaultVol: 0.35 },
  { id: "lofi", name: "Lo-Fi Pad", emoji: "🎹", defaultVol: 0.3 },
  { id: "cafe", name: "Cafe Hum", emoji: "☕", defaultVol: 0.32 },
  { id: "wind", name: "Night Breeze", emoji: "🍃", defaultVol: 0.28 },
];

class AmbientAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.channels = {};
    this.noiseBuffer = null;
    this.crackleBuffer = null;
  }

  /** Lazily initialize AudioContext on first user interaction. */
  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 1;
    this.masterGain.connect(this.ctx.destination);

    this.noiseBuffer = this._createPinkNoiseBuffer(4);
    this.crackleBuffer = this._createCrackleBuffer(4);
    return true;
  }

  /** Create a 4-second looping pink-ish noise buffer. */
  _createPinkNoiseBuffer(seconds) {
    const length = this.ctx.sampleRate * seconds;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  /** Create a gentle sparse crackle buffer for fireplace ambience. */
  _createCrackleBuffer(seconds) {
    const length = this.ctx.sampleRate * seconds;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      if (Math.random() < 0.0014) {
        data[i] = (Math.random() * 2 - 1) * 0.55;
      } else {
        data[i] = (i > 0 ? data[i - 1] * 0.82 : 0);
      }
    }
    return buffer;
  }

  /** Build the Web Audio node graph for a specific sound channel. */
  _startChannelNodes(id, volume) {
    if (!this._ensureContext()) return;
    if (this.channels[id]) return;

    const now = this.ctx.currentTime;
    const channelGain = this.ctx.createGain();
    channelGain.gain.setValueAtTime(0.0001, now);
    channelGain.gain.linearRampToValueAtTime(Math.max(0.0001, volume), now + 0.25);
    channelGain.connect(this.masterGain);

    const stoppables = [];

    if (id === "rain") {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1150;
      filter.Q.value = 0.55;

      const gainTrim = this.ctx.createGain();
      gainTrim.gain.value = 0.85;

      src.connect(filter);
      filter.connect(gainTrim);
      gainTrim.connect(channelGain);
      src.start();
      stoppables.push(src);
    } else if (id === "brown") {
      // Smooth brown-filtered noise for deep concentration
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 230;
      lowpass.Q.value = 0.7;

      const boost = this.ctx.createGain();
      boost.gain.value = 1.8;

      src.connect(lowpass);
      lowpass.connect(boost);
      boost.connect(channelGain);
      src.start();
      stoppables.push(src);
    } else if (id === "fire") {
      const rumble = this.ctx.createBufferSource();
      rumble.buffer = this.noiseBuffer;
      rumble.loop = true;

      const low = this.ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 180;

      const crackle = this.ctx.createBufferSource();
      crackle.buffer = this.crackleBuffer;
      crackle.loop = true;

      const high = this.ctx.createBiquadFilter();
      high.type = "bandpass";
      high.frequency.value = 2400;
      high.Q.value = 1.1;

      const crackleGain = this.ctx.createGain();
      crackleGain.gain.value = 0.55;

      rumble.connect(low);
      low.connect(channelGain);
      crackle.connect(high);
      high.connect(crackleGain);
      crackleGain.connect(channelGain);

      rumble.start();
      crackle.start();
      stoppables.push(rumble, crackle);
    } else if (id === "lofi") {
      // Soft Cmaj9 ambient pad with slow low-pass sweep
      const freqs = [261.63, 329.63, 392.0, 493.88];
      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = "lowpass";
      padFilter.frequency.value = 460;

      const padGain = this.ctx.createGain();
      padGain.gain.value = 0.08;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 160;
      lfo.connect(lfoGain);
      lfoGain.connect(padFilter.frequency);
      lfo.start();
      stoppables.push(lfo);

      freqs.forEach((hz, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx % 2 === 0 ? "triangle" : "sine";
        osc.frequency.value = hz;
        osc.detune.value = (idx - 1.5) * 4;
        osc.connect(padFilter);
        osc.start();
        stoppables.push(osc);
      });

      padFilter.connect(padGain);
      padGain.connect(channelGain);
    } else if (id === "cafe") {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 460;
      filter.Q.value = 0.65;

      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      mod.frequency.value = 0.35;
      modGain.gain.value = 0.18;

      const baseGain = this.ctx.createGain();
      baseGain.gain.value = 0.85;

      mod.connect(modGain);
      modGain.connect(baseGain.gain);
      src.connect(filter);
      filter.connect(baseGain);
      baseGain.connect(channelGain);

      src.start();
      mod.start();
      stoppables.push(src, mod);
    } else if (id === "wind") {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 600;
      filter.Q.value = 1.4;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.16;
      lfoGain.gain.value = 220;

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      src.connect(filter);
      filter.connect(channelGain);

      src.start();
      lfo.start();
      stoppables.push(src, lfo);
    }

    this.channels[id] = { gain: channelGain, stoppables };
  }

  /** Cleanly fade out and stop a sound channel. */
  _stopChannelNodes(id) {
    const ch = this.channels[id];
    if (!ch || !this.ctx) return;

    const now = this.ctx.currentTime;
    ch.gain.gain.cancelScheduledValues(now);
    ch.gain.gain.setValueAtTime(Math.max(0.0001, ch.gain.gain.value), now);
    ch.gain.gain.linearRampToValueAtTime(0.0001, now + 0.18);

    const nodes = ch.stoppables;
    delete this.channels[id];

    window.setTimeout(() => {
      nodes.forEach((node) => {
        try {
          node.stop();
          node.disconnect();
        } catch (_) {
          // Node may already be stopped
        }
      });
    }, 220);
  }

  /** Set active state and volume for a channel. */
  setChannel(id, active, volume) {
    if (!active || volume <= 0) {
      this._stopChannelNodes(id);
      return;
    }

    if (!this.channels[id]) {
      this._startChannelNodes(id, volume);
    } else if (this.ctx) {
      const now = this.ctx.currentTime;
      this.channels[id].gain.gain.setTargetAtTime(volume, now, 0.06);
    }
  }

  /** Toggle global mute without destroying active channels. */
  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
  }

  /** Play a gentle two-tone chime when a Pomodoro phase finishes. */
  playCompletionChime() {
    if (this.muted) return;
    if (!this._ensureContext()) return;

    const notes = [523.25, 659.25]; // C5 -> E5
    const now = this.ctx.currentTime;

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.18;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc.stop(start + 1.15);
    });
  }
}

window.SOUND_CHANNELS = SOUND_CHANNELS;
window.AmbientAudioEngine = AmbientAudioEngine;
