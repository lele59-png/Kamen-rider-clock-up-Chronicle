import { MusicTrackId } from './types';

export interface MusicTrackMeta {
  id: MusicTrackId;
  title: string;
  subtitle: string;
  bpm: number;
  accentHex: string;
  tag: string;
}

export const MUSIC_TRACKS: MusicTrackMeta[] = [
  {
    id: 'next_level',
    title: 'Next Level',
    subtitle: 'Tema pembuka Kabuto klasik · Synth-rock energik',
    bpm: 142,
    accentHex: '#EF4444',
    tag: 'Klasik',
  },
  {
    id: 'lord_speed',
    title: 'Lord of the Speed',
    subtitle: 'Pulse Clock Up berkecepatan tinggi · Trance & Eurobeat',
    bpm: 154,
    accentHex: '#22D3EE',
    tag: 'Clock Up',
  },
  {
    id: 'full_force',
    title: 'Full Force',
    subtitle: 'Hentakan rock heroik Gatack · Rif gitar & bass kuat',
    bpm: 136,
    accentHex: '#3B82F6',
    tag: 'Gatack',
  },
  {
    id: 'hyper_clock',
    title: 'Hyper Clock Up',
    subtitle: 'Arpeggio emas cepat untuk duel klimaks & Rider Kick',
    bpm: 160,
    accentHex: '#F59E0B',
    tag: 'Hyper',
  },
  {
    id: 'silent_night',
    title: 'ZECT Shadow',
    subtitle: 'Atmosfer malam Shibuya & bayangan Dark Kabuto',
    bpm: 118,
    accentHex: '#A78BFA',
    tag: 'Gelap',
  },
  {
    id: 'off',
    title: 'Tanpa Musik',
    subtitle: 'Hanya efek suara sabuk Zecter, Cast Off & serangan',
    bpm: 0,
    accentHex: '#64748B',
    tag: 'SFX',
  },
];

export function getMusicTrackMeta(id: MusicTrackId): MusicTrackMeta {
  return MUSIC_TRACKS.find((t) => t.id === id) || MUSIC_TRACKS[0];
}

// Helper: MIDI note number -> frequency Hz
function m2f(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface TrackPattern {
  bpm: number;
  bass: number[]; // 16 steps (0 = rest)
  lead: number[]; // 16 steps (0 = rest)
  leadAlt: number[]; // Bar 2 / Bar 4 variation (0 = rest)
  chords: number[][]; // 4 bars, each bar a triad/power chord MIDI array
  kickSteps: number[]; // 0..15
  snareSteps: number[]; // 0..15
  hatSteps: number[]; // 0..15
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  padWave: OscillatorType;
  gainLevel: number;
}

const TRACK_PATTERNS: Record<Exclude<MusicTrackId, 'off'>, TrackPattern> = {
  // Next Level: Heroic E-minor -> C -> D -> E/B driving tokusatsu rock
  next_level: {
    bpm: 142,
    bass: [40, 40, 52, 40, 40, 40, 52, 43, 45, 45, 57, 45, 43, 43, 47, 50],
    lead: [76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 76, 0, 79, 0, 74, 71],
    leadAlt: [83, 0, 81, 79, 76, 0, 79, 81, 84, 0, 83, 79, 76, 74, 71, 74],
    chords: [
      [52, 59, 64],
      [48, 55, 60],
      [50, 57, 62],
      [47, 54, 59],
    ],
    kickSteps: [0, 4, 8, 10, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 15],
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    padWave: 'triangle',
    gainLevel: 0.22,
  },

  // Lord of the Speed: High-BPM A-minor Clock Up trance/eurobeat
  lord_speed: {
    bpm: 154,
    bass: [45, 57, 45, 57, 45, 57, 45, 57, 41, 53, 41, 53, 43, 55, 43, 55],
    lead: [81, 76, 84, 81, 88, 84, 81, 76, 79, 76, 83, 79, 84, 83, 79, 76],
    leadAlt: [88, 0, 86, 84, 81, 84, 88, 93, 91, 88, 86, 84, 83, 81, 79, 81],
    chords: [
      [57, 60, 64],
      [53, 57, 60],
      [55, 59, 62],
      [52, 55, 59],
    ],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    leadWave: 'square',
    bassWave: 'sawtooth',
    padWave: 'sine',
    gainLevel: 0.19,
  },

  // Full Force: Punchy D-minor heroic anthem for Gatack & Kabuto duo battles
  full_force: {
    bpm: 136,
    bass: [38, 38, 38, 50, 38, 38, 41, 43, 45, 45, 45, 57, 43, 43, 41, 40],
    lead: [74, 0, 74, 77, 81, 0, 79, 77, 74, 0, 72, 74, 77, 0, 76, 74],
    leadAlt: [81, 0, 82, 81, 79, 77, 74, 0, 77, 79, 81, 0, 86, 84, 81, 79],
    chords: [
      [50, 57, 62],
      [46, 53, 58],
      [48, 55, 60],
      [45, 52, 57],
    ],
    kickSteps: [0, 3, 6, 8, 12, 14],
    snareSteps: [4, 12, 15],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    leadWave: 'sawtooth',
    bassWave: 'square',
    padWave: 'sawtooth',
    gainLevel: 0.19,
  },

  // Hyper Clock Up: Bright triumphant F#-minor/A-major double-time golden energy
  hyper_clock: {
    bpm: 160,
    bass: [42, 54, 42, 54, 45, 57, 45, 57, 47, 59, 47, 59, 49, 61, 49, 57],
    lead: [78, 81, 85, 90, 85, 81, 85, 88, 90, 88, 85, 81, 83, 85, 88, 93],
    leadAlt: [93, 90, 88, 85, 88, 90, 93, 97, 95, 93, 90, 88, 85, 88, 90, 85],
    chords: [
      [54, 57, 61],
      [57, 61, 64],
      [59, 62, 66],
      [61, 64, 68],
    ],
    kickSteps: [0, 4, 8, 12, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15],
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    padWave: 'sine',
    gainLevel: 0.22,
  },

  // ZECT Shadow: Moody C-minor cyberpunk pulse for Dark Kabuto / night scenes
  silent_night: {
    bpm: 118,
    bass: [36, 0, 36, 48, 0, 36, 39, 0, 41, 0, 41, 53, 39, 0, 43, 0],
    lead: [72, 0, 0, 75, 79, 0, 74, 0, 72, 0, 67, 0, 70, 0, 74, 75],
    leadAlt: [84, 0, 79, 0, 77, 75, 74, 0, 75, 0, 79, 82, 79, 0, 74, 0],
    chords: [
      [48, 51, 55],
      [44, 48, 51],
      [46, 50, 53],
      [43, 46, 50],
    ],
    kickSteps: [0, 6, 8, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    leadWave: 'sine',
    bassWave: 'triangle',
    padWave: 'sine',
    gainLevel: 0.24,
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private muted = false;
  private clockLoopTimer: number | null = null;

  // BGM sequencer state
  private musicTrack: MusicTrackId = 'next_level';
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmBar = 0;
  private noiseBuffer: AudioBuffer | null = null;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(muted ? 0.0001 : this.getTargetBgmGain(), this.ctx.currentTime, 0.04);
    }
    if (muted) {
      this.stopClockAmbience();
      this.stopMusicLoop();
    } else if (this.musicTrack !== 'off' && this.ctx) {
      this.startMusicLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getMusicTrack(): MusicTrackId {
    return this.musicTrack;
  }

  public setMusicTrack(trackId: MusicTrackId, playNow = false) {
    const changed = this.musicTrack !== trackId;
    this.musicTrack = trackId;

    if (trackId === 'off') {
      this.stopMusicLoop();
      return;
    }

    if (playNow) {
      this.unlock();
    }

    if (!this.muted && this.ctx && (changed || this.bgmTimer === null || playNow)) {
      this.bgmStep = 0;
      this.bgmBar = 0;
      this.bgmGain?.gain.setTargetAtTime(this.getTargetBgmGain(), this.ctx.currentTime, 0.06);
      this.startMusicLoop();
    }
  }

  private getTargetBgmGain(): number {
    if (this.musicTrack === 'off') return 0.0001;
    return TRACK_PATTERNS[this.musicTrack].gainLevel;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (!this.ctx) return null;
    if (!this.bgmGain) {
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.getTargetBgmGain();
      this.bgmGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
      const size = Math.floor(ctx.sampleRate * 0.6);
      const buf = ctx.createBuffer(1, size, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < size; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && !this.muted && this.musicTrack !== 'off' && this.bgmTimer === null) {
      this.startMusicLoop();
    }
  }

  private startMusicLoop() {
    this.stopMusicLoop();
    if (this.muted || this.musicTrack === 'off') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const pattern = TRACK_PATTERNS[this.musicTrack];
    const stepMs = (60 / pattern.bpm / 4) * 1000;

    // Fire step 0 immediately so switching tracks feels instantaneous
    this.playMusicStep(pattern);

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || this.musicTrack === 'off' || !this.ctx || this.ctx.state !== 'running') {
        if (this.muted || this.musicTrack === 'off') {
          this.stopMusicLoop();
        }
        return;
      }
      const activePattern = TRACK_PATTERNS[this.musicTrack];
      this.playMusicStep(activePattern);
    }, stepMs);
  }

  private stopMusicLoop() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playMusicStep(pattern: TrackPattern) {
    const ctx = this.ctx;
    const dest = this.bgmGain;
    if (!ctx || !dest) return;

    const step = this.bgmStep;
    const bar = this.bgmBar;
    const now = ctx.currentTime + 0.01;
    const stepSec = 60 / pattern.bpm / 4;

    // Kick drum
    if (pattern.kickSteps.includes(step)) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    // Snare drum
    if (pattern.snareSteps.includes(step)) {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1100, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(filter);
      filter.connect(g);
      g.connect(dest);
      src.start(now);
      src.stop(now + 0.13);
    }

    // Hi-hat
    if (pattern.hatSteps.includes(step)) {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(6200, now);
      const g = ctx.createGain();
      const accent = step % 4 === 2 ? 0.07 : 0.042;
      g.gain.setValueAtTime(accent, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
      src.connect(filter);
      filter.connect(g);
      g.connect(dest);
      src.start(now);
      src.stop(now + 0.045);
    }

    // Driving Bassline
    const bassMidi = pattern.bass[step];
    if (bassMidi > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = pattern.bassWave;
      osc.frequency.setValueAtTime(m2f(bassMidi), now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(190, now + stepSec * 0.9);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 0.95);
      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + stepSec);
    }

    // Chord Pad on bar start (step 0 & subtle stab on step 8)
    if (step === 0 || step === 8) {
      const chord = pattern.chords[bar % pattern.chords.length];
      const dur = step === 0 ? stepSec * 7.6 : stepSec * 6.5;
      chord.forEach((midi) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = pattern.padWave;
        osc.frequency.setValueAtTime(m2f(midi), now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1250, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(step === 0 ? 0.065 : 0.042, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(filter);
        filter.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      });
    }

    // Heroic Lead Synth Melody
    const useAlt = bar % 2 === 1;
    const leadMidi = useAlt ? pattern.leadAlt[step] : pattern.lead[step];
    if (leadMidi > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = pattern.leadWave;
      osc.frequency.setValueAtTime(m2f(leadMidi), now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(980, now + stepSec * 1.4);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.55);
      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + stepSec * 1.65);
    }

    // Advance sequencer position
    this.bgmStep = (step + 1) % 16;
    if (this.bgmStep === 0) {
      this.bgmBar = (bar + 1) % 4;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, cutoff = 1800, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  public playAttack(step: number, isClockUp: boolean) {
    const pitchBoost = isClockUp ? 1.25 : 1.0;
    const base = (step === 2 ? 260 : step === 1 ? 210 : 180) * pitchBoost;
    this.playNoise(0.11, 0.14, (step === 2 ? 2800 : 2100) * pitchBoost);
    this.playTone(base * 1.8, base * 0.5, 0.12, 'sawtooth', 0.08);
  }

  public playHit(heavy = false, isClockUp = false) {
    const boost = isClockUp ? 1.18 : 1.0;
    this.playTone(heavy ? 140 : 190 * boost, 42, heavy ? 0.22 : 0.11, 'triangle', heavy ? 0.24 : 0.14);
    this.playNoise(heavy ? 0.18 : 0.07, heavy ? 0.22 : 0.11, heavy ? 950 : 1900);
  }

  public playCastOff() {
    // Metallic armor blast + heroic rising horn chime
    this.playNoise(0.38, 0.26, 2200);
    this.playTone(130, 38, 0.42, 'sawtooth', 0.2);
    this.playTone(523.25, 523.25, 0.14, 'square', 0.07, 0.12);
    this.playTone(659.25, 659.25, 0.14, 'square', 0.07, 0.22);
    this.playTone(783.99, 1046.5, 0.34, 'triangle', 0.14, 0.32);
  }

  public playWormMolt() {
    // Organic shell crack + eerie rising bio-shimmer as Pupa molts into adult Worm
    this.playNoise(0.28, 0.22, 1650);
    this.playNoise(0.34, 0.18, 920, 0.22);
    this.playTone(210, 82, 0.35, 'sawtooth', 0.14);
    this.playTone(320, 740, 0.55, 'sine', 0.1, 0.12);
    this.playTone(480, 960, 0.42, 'triangle', 0.08, 0.36);
  }

  public playClockUp() {
    // Iconic time-dilation sub drop + crystalline high sweep
    this.playTone(1200, 140, 0.48, 'sine', 0.18);
    this.playTone(900, 52, 0.6, 'sawtooth', 0.14);
    this.playNoise(0.42, 0.18, 3200);
    // Double robotic chime "CLOCK UP"
    this.playTone(880, 1174.66, 0.11, 'square', 0.06, 0.08);
    this.playTone(1174.66, 1567.98, 0.18, 'triangle', 0.11, 0.19);
    this.startClockAmbience();
  }

  public playClockOver() {
    this.stopClockAmbience();
    // Reverse pitch ramp back to real time
    this.playTone(120, 620, 0.32, 'sine', 0.12);
    this.playTone(783.99, 523.25, 0.2, 'triangle', 0.1, 0.14);
    this.playTone(523.25, 392.0, 0.24, 'triangle', 0.1, 0.26);
  }

  private startClockAmbience() {
    this.stopClockAmbience();
    if (this.muted) return;
    let tick = 0;
    this.clockLoopTimer = window.setInterval(() => {
      if (this.muted) {
        this.stopClockAmbience();
        return;
      }
      tick++;
      this.playTone(tick % 2 === 0 ? 1850 : 1480, tick % 2 === 0 ? 1250 : 1020, 0.03, 'sine', 0.028);
    }, 340);
  }

  private stopClockAmbience() {
    if (this.clockLoopTimer !== null) {
      window.clearInterval(this.clockLoopTimer);
      this.clockLoopTimer = null;
    }
  }

  public playRiderKickStep(step: 1 | 2 | 3) {
    const freqs: Record<1 | 2 | 3, number> = { 1: 587.33, 2: 739.99, 3: 987.77 };
    this.playTone(freqs[step], freqs[step] * 1.04, 0.14, 'square', 0.08);
    this.playTone(freqs[step] * 2, freqs[step] * 1.5, 0.18, 'triangle', 0.09);
  }

  public playRiderKickImpact() {
    this.playTone(165, 28, 0.62, 'sawtooth', 0.26);
    this.playNoise(0.55, 0.28, 820);
    this.playTone(880, 220, 0.35, 'triangle', 0.14);
  }

  public playHyperActivate() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.22, 'triangle', 0.1, idx * 0.06);
    });
    this.playNoise(0.5, 0.18, 2800);
  }

  public playDash() {
    this.playNoise(0.14, 0.12, 2600);
    this.playTone(420, 140, 0.13, 'sine', 0.08);
  }

  public playPerfectDodge() {
    this.playTone(784, 1568, 0.16, 'sine', 0.14);
    this.playTone(1174, 1760, 0.2, 'triangle', 0.1, 0.07);
  }

  public playVictory() {
    this.stopClockAmbience();
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((n, idx) => {
      this.playTone(n, n, idx === 3 ? 0.6 : 0.18, 'triangle', 0.13, idx * 0.13);
    });
  }

  public playDefeat() {
    this.stopClockAmbience();
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.28, 'sawtooth', 0.08, idx * 0.18);
    });
  }

  public dispose() {
    this.stopClockAmbience();
    this.stopMusicLoop();
  }
}

export const soundEngine = new SoundEngine();
