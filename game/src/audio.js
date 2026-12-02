// A handful of quiet oscillators: no samples, files, or background playback.
export class GardenAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.context) {
        const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioContext) return;
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.055;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    } catch {
      this.context = null;
      this.master = null;
    }
  }

  play(name) {
    if (!this.enabled || !this.context || !this.master || this.context.state !== 'running') return;
    const patterns = {
      plant: [[340, 0, 0.11], [510, 0.055, 0.13]],
      splash: [[870, 0, 0.065], [590, 0.032, 0.08], [740, 0.068, 0.09]],
      pop: [[520, 0, 0.1], [780, 0.055, 0.12]],
      coin: [[784, 0, 0.12], [1047, 0.075, 0.17]],
      day: [[392, 0, 0.24], [494, 0.12, 0.24], [587, 0.24, 0.35]],
    };
    const notes = patterns[name] ?? patterns.plant;
    const start = this.context.currentTime;
    for (const [frequency, delay, duration] of notes) {
      const tone = this.context.createOscillator();
      const envelope = this.context.createGain();
      const time = start + delay;
      tone.type = name === 'splash' ? 'sine' : 'triangle';
      tone.frequency.setValueAtTime(frequency, time);
      tone.frequency.exponentialRampToValueAtTime(frequency * (name === 'splash' ? 0.55 : 0.96), time + duration);
      envelope.gain.setValueAtTime(0.0001, time);
      envelope.gain.exponentialRampToValueAtTime(0.65, time + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      tone.connect(envelope);
      envelope.connect(this.master);
      tone.start(time);
      tone.stop(time + duration + 0.025);
      tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
    }
  }
}
