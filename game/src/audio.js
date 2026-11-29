// Lantern Clash — all sound is synthesized with WebAudio, so the game
// ships no audio files and makes no network request. Every effect is a
// short oscillator/noise burst shaped by an envelope. The context is
// created lazily on the first user gesture, so loading the page stays
// silent and autoplay rules are never fought.
export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.enabled = true;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.context.destination);
  }

  tone({ frequency = 220, slideTo = null, duration = 0.1, type = 'sine', volume = 1 }) {
    if (!this.context || !this.enabled) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise({ duration = 0.12, volume = 1, lowpass = 1200 }) {
    if (!this.context || !this.enabled) return;
    const now = this.context.currentTime;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
  }

  // Sound toggle, session-only by design: the setting lives on this
  // SoundBank instance and is never written to storage, so a reload
  // starts loud again. Every effect already checks `enabled` before
  // playing, so toggling silences the whole game at once.
  toggleEnabled() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  isEnabled() {
    return this.enabled;
  }

  sudden() {
    this.tone({ frequency: 880, slideTo: 440, duration: 0.25, type: 'square', volume: 0.5 });
    this.tone({ frequency: 110, slideTo: 55, duration: 0.3, type: 'sine', volume: 0.8 });
  }

  jab() {
    this.noise({ duration: 0.07, volume: 0.7, lowpass: 900 });
    this.tone({ frequency: 180, slideTo: 90, duration: 0.08, type: 'triangle', volume: 0.8 });
  }

  kick() {
    this.noise({ duration: 0.12, volume: 0.9, lowpass: 600 });
    this.tone({ frequency: 140, slideTo: 55, duration: 0.14, type: 'triangle', volume: 1 });
  }

  block() {
    this.tone({ frequency: 520, slideTo: 420, duration: 0.06, type: 'square', volume: 0.35 });
  }

  special() {
    this.noise({ duration: 0.28, volume: 0.6, lowpass: 2400 });
    this.tone({ frequency: 320, slideTo: 880, duration: 0.28, type: 'sawtooth', volume: 0.35 });
  }

  hit() {
    this.tone({ frequency: 90, slideTo: 45, duration: 0.1, type: 'sine', volume: 0.9 });
  }

  ko() {
    this.noise({ duration: 0.5, volume: 1, lowpass: 500 });
    this.tone({ frequency: 110, slideTo: 30, duration: 0.55, type: 'sine', volume: 1 });
    this.tone({ frequency: 660, slideTo: 660, duration: 0.12, type: 'square', volume: 0.25 });
  }

  roundStart() {
    this.tone({ frequency: 440, duration: 0.12, type: 'square', volume: 0.4 });
    setTimeout(() => this.tone({ frequency: 660, duration: 0.2, type: 'square', volume: 0.4 }), 130);
  }
}
