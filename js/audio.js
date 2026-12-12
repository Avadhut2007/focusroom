
/**
 * FocusRoom Ambient Audio Engine
 * 12 locally generated ambient soundscapes.
 * Uses Web Audio API — no external MP3 files required.
 */

const SOUND_CHANNELS = [
  { id: "rain", name: "Soft Rain", emoji: "🌧️", defaultVol: 0.45 },
  { id: "brown", name: "Brown Noise", emoji: "🌊", defaultVol: 0.4 },
  { id: "fire", name: "Fireplace", emoji: "🔥", defaultVol: 0.35 },
  { id: "lofi", name: "Lo-Fi Pad", emoji: "🎹", defaultVol: 0.3 },
  { id: "cafe", name: "Cafe Hum", emoji: "☕", defaultVol: 0.32 },
  { id: "wind", name: "Night Breeze", emoji: "🍃", defaultVol: 0.28 },

  // New sounds
  { id: "ocean", name: "Ocean Waves", emoji: "🌊", defaultVol: 0.32 },
  { id: "stream", name: "Flowing Stream", emoji: "💧", defaultVol: 0.3 },
  { id: "birds", name: "Morning Birds", emoji: "🐦", defaultVol: 0.22 },
  { id: "train", name: "Distant Train", emoji: "🚆", defaultVol: 0.24 },
  { id: "typing", name: "Soft Typing", emoji: "⌨️", defaultVol: 0.18 },
  { id: "thunder", name: "Distant Thunder", emoji: "⛈️", defaultVol: 0.3 }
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

    this.noiseBuffer = this._createNoiseBuffer(6);
    this.crackleBuffer = this._createCrackleBuffer(6);

    return true;
  }

  _createNoiseBuffer(seconds) {
    const length = this.ctx.sampleRate * seconds;
    const buffer = this.ctx.createBuffer(
      1,
      length,
      this.ctx.sampleRate
    );

    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0;
    let b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;

      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.153852;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;

      data[i] = (
        b0 + b1 + b2 + b3 + b4 + b5 +
        b6 + white * 0.5362
      ) * 0.06;

      b6 = white * 0.115926;
    }

    return buffer;
  }

  _createCrackleBuffer(seconds) {
    const length = this.ctx.sampleRate * seconds;
    const buffer = this.ctx.createBuffer(
      1,
      length,
      this.ctx.sampleRate
    );

    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      if (Math.random() < 0.0014) {
        data[i] = (Math.random() * 2 - 1) * 0.55;
      } else {
        data[i] = i > 0 ? data[i - 1] * 0.82 : 0;
      }
    }

    return buffer;
  }

  _startChannelNodes(id, volume) {
    if (!this._ensureContext()) return;
    if (this.channels[id]) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const channelGain = ctx.createGain();

    channelGain.gain.setValueAtTime(0.0001, now);
    channelGain.gain.linearRampToValueAtTime(
      Math.max(0.0001, volume),
      now + 0.25
    );

    channelGain.connect(this.masterGain);

    const stoppables = [];

    const makeNoise = (buffer = this.noiseBuffer) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      stoppables.push(src);
      return src;
    };

    const makeFilter = (type, frequency, q = 0.7) => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      return filter;
    };

    const makeOscillator = (frequency, type = "sine") => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = frequency;
      stoppables.push(osc);
      return osc;
    };

    const makeGain = (value) => {
      const gain = ctx.createGain();
      gain.gain.value = value;
      return gain;
    };

    // 1. SOFT RAIN
    if (id === "rain") {
      const src = makeNoise();
      const filter = makeFilter("bandpass", 1150, 0.55);
      const trim = makeGain(0.85);

      src.connect(filter);
      filter.connect(trim);
      trim.connect(channelGain);

      src.start();
    }

    // 2. BROWN NOISE
    else if (id === "brown") {
      const src = makeNoise();
      const filter = makeFilter("lowpass", 230);
      const boost = makeGain(1.8);

      src.connect(filter);
      filter.connect(boost);
      boost.connect(channelGain);

      src.start();
    }

    // 3. FIREPLACE
    else if (id === "fire") {
      const rumble = makeNoise();
      const crackle = makeNoise(this.crackleBuffer);

      const low = makeFilter("lowpass", 180);
      const high = makeFilter("bandpass", 2400, 1.1);
      const crackleGain = makeGain(0.55);

      rumble.connect(low);
      low.connect(channelGain);

      crackle.connect(high);
      high.connect(crackleGain);
      crackleGain.connect(channelGain);

      rumble.start();
      crackle.start();
    }

    // 4. LO-FI PAD
    else if (id === "lofi") {
      const frequencies = [261.63, 329.63, 392, 493.88];

      const filter = makeFilter("lowpass", 460);
      const padGain = makeGain(0.08);

      const lfo = makeOscillator(0.14);
      const lfoGain = makeGain(160);

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      frequencies.forEach((hz, index) => {
        const osc = makeOscillator(
          hz,
          index % 2 === 0 ? "triangle" : "sine"
        );

        osc.detune.value = (index - 1.5) * 4;
        osc.connect(filter);
        osc.start();
      });

      filter.connect(padGain);
      padGain.connect(channelGain);
    }

    // 5. CAFE HUM
    else if (id === "cafe") {
      const src = makeNoise();
      const filter = makeFilter("bandpass", 460, 0.65);

      const mod = makeOscillator(0.35);
      const modGain = makeGain(0.18);
      const baseGain = makeGain(0.85);

      mod.connect(modGain);
      modGain.connect(baseGain.gain);

      src.connect(filter);
      filter.connect(baseGain);
      baseGain.connect(channelGain);

      src.start();
      mod.start();
    }

    // 6. NIGHT BREEZE
    else if (id === "wind") {
      const src = makeNoise();
      const filter = makeFilter("bandpass", 600, 1.4);

      const lfo = makeOscillator(0.16);
      const lfoGain = makeGain(220);

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      src.connect(filter);
      filter.connect(channelGain);

      src.start();
      lfo.start();
    }

    // 7. OCEAN WAVES
    else if (id === "ocean") {
      const src = makeNoise();
      const filter = makeFilter("lowpass", 520);

      const swell = makeOscillator(0.075);
      const swellGain = makeGain(0.42);
      const surfGain = makeGain(0.62);

      swell.connect(swellGain);
      swellGain.connect(surfGain.gain);

      src.connect(filter);
      filter.connect(surfGain);
      surfGain.connect(channelGain);

      src.start();
      swell.start();
    }

    // 8. FLOWING STREAM
    else if (id === "stream") {
      const src = makeNoise();
      const filter = makeFilter("bandpass", 1750, 0.42);

      const shimmer = makeOscillator(0.23);
      const shimmerGain = makeGain(520);

      shimmer.connect(shimmerGain);
      shimmerGain.connect(filter.frequency);

      src.connect(filter);
      filter.connect(channelGain);

      src.start();
      shimmer.start();
    }

    // 9. MORNING BIRDS
    else if (id === "birds") {
      const bed = makeNoise();
      const bedFilter = makeFilter("lowpass", 420);

      bed.connect(bedFilter);
      bedFilter.connect(channelGain);
      bed.start();

      [1760, 2093, 1568].forEach((hz, index) => {
        const osc = makeOscillator(hz);
        const tone = makeGain(0.018);

        const lfo = makeOscillator(
          0.11 + index * 0.035
        );

        const lfoGain = makeGain(90);

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        osc.connect(tone);
        tone.connect(channelGain);

        osc.start();
        lfo.start();
      });
    }

    // 10. DISTANT TRAIN
    else if (id === "train") {
      const src = makeNoise();
      const low = makeFilter("lowpass", 145);

      const pulse = makeOscillator(2.1);
      const pulseGain = makeGain(0.2);
      const rumbleGain = makeGain(0.8);

      pulse.connect(pulseGain);
      pulseGain.connect(rumbleGain.gain);

      src.connect(low);
      low.connect(rumbleGain);
      rumbleGain.connect(channelGain);

      src.start();
      pulse.start();
    }

    // 11. SOFT TYPING
    else if (id === "typing") {
      const src = makeNoise(this.crackleBuffer);
      const filter = makeFilter("lowpass", 1350);
      const trim = makeGain(0.28);

      src.connect(filter);
      filter.connect(trim);
      trim.connect(channelGain);

      src.start();
    }

    // 12. DISTANT THUNDER
    else if (id === "thunder") {
      const rumble = makeNoise();
      const low = makeFilter("lowpass", 95);

      const lfo = makeOscillator(0.045);
      const depth = makeGain(0.32);

      lfo.connect(depth);
      depth.connect(low.frequency);

      const rain = makeNoise();
      const high = makeFilter("highpass", 850);
      const rainGain = makeGain(0.16);

      rumble.connect(low);
      low.connect(channelGain);

      rain.connect(high);
      high.connect(rainGain);
      rainGain.connect(channelGain);

      rumble.start();
      rain.start();
      lfo.start();
    }

    this.channels[id] = {
      gain: channelGain,
      stoppables
    };
  }

  _stopChannelNodes(id) {
    const channel = this.channels[id];

    if (!channel || !this.ctx) return;

    const now = this.ctx.currentTime;

    channel.gain.gain.cancelScheduledValues(now);

    channel.gain.gain.setValueAtTime(
      Math.max(0.0001, channel.gain.gain.value),
      now
    );

    channel.gain.gain.linearRampToValueAtTime(
      0.0001,
      now + 0.18
    );

    const nodes = channel.stoppables;

    delete this.channels[id];

    window.setTimeout(() => {
      nodes.forEach((node) => {
        try {
          node.stop();
          node.disconnect();
        } catch (_) {
          // Already stopped
        }
      });
    }, 220);
  }

  setChannel(id, active, volume) {
    if (!active || volume <= 0) {
      this._stopChannelNodes(id);
      return;
    }

    if (!this.channels[id]) {
      this._startChannelNodes(id, volume);
    } else if (this.ctx) {
      const now = this.ctx.currentTime;

      this.channels[id].gain.gain.setTargetAtTime(
        volume,
        now,
        0.06
      );
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 1,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  playCompletionChime() {
    if (this.muted) return;
    if (!this._ensureContext()) return;

    const notes = [523.25, 659.25];
    const now = this.ctx.currentTime;

    notes.forEach((freq, index) => {
      const start = now + index * 0.18;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(
        0.18,
        start + 0.03
      );

      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        start + 1.1
      );

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc.stop(start + 1.15);
    });
  }
}

window.SOUND_CHANNELS = SOUND_CHANNELS;
window.AmbientAudioEngine = AmbientAudioEngine;
