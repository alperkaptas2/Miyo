import { getLanguage, Language } from '../i18n';

export type BeatAccentLevel = 0 | 1 | 2 | 3; // 0: Mute, 1: Low, 2: Medium, 3: High

export type MetronomeSubdivision = 'quarter' | 'eighth' | 'triplet' | 'sixteenth' | 'swing';

export type MetronomeSoundKit = 'woodblock' | 'digital' | 'rimshot' | 'soft';

export interface TimeSignaturePreset {
  id: string;
  numerator: number;
  denominator: number;
  defaultAccents: BeatAccentLevel[];
  label: string;
}

export const TIME_SIGNATURE_PRESETS: TimeSignaturePreset[] = [
  { id: '2/4', numerator: 2, denominator: 4, defaultAccents: [3, 1], label: '2/4 · İkili' },
  { id: '3/4', numerator: 3, denominator: 4, defaultAccents: [3, 1, 1], label: '3/4 · Vals' },
  { id: '4/4', numerator: 4, denominator: 4, defaultAccents: [3, 1, 2, 1], label: '4/4 · Dörtlü' },
  { id: '5/4', numerator: 5, denominator: 4, defaultAccents: [3, 1, 1, 2, 1], label: '5/4 · Aksak' },
  { id: '6/8', numerator: 6, denominator: 8, defaultAccents: [3, 1, 1, 2, 1, 1], label: '6/8 · Bileşik' },
  { id: '7/8', numerator: 7, denominator: 8, defaultAccents: [3, 1, 2, 1, 2, 1, 1], label: '7/8 · Türk Aksağı' },
  { id: '3/8', numerator: 3, denominator: 8, defaultAccents: [3, 1, 1], label: '3/8 · Hızlı Üçlü' },
];

export function getTimeSignaturePresets(lang: Language = getLanguage()): TimeSignaturePreset[] {
  if (lang === 'tr') return TIME_SIGNATURE_PRESETS;
  const labels: Record<string, string> = {
    '2/4': '2/4 · Duple',
    '3/4': '3/4 · Waltz',
    '4/4': '4/4 · Common',
    '5/4': '5/4 · Odd',
    '6/8': '6/8 · Compound',
    '7/8': '7/8 · Aksak',
    '3/8': '3/8 · Fast Triple',
  };
  return TIME_SIGNATURE_PRESETS.map((p) => ({ ...p, label: labels[p.id] ?? p.label }));
}

export const SUBDIVISION_OPTIONS: Array<{
  id: MetronomeSubdivision;
  label: string;
  shortLabel: string;
  stepsPerBeat: number;
}> = [
  { id: 'quarter', label: 'Çeyrek Nota (1x)', shortLabel: '1x', stepsPerBeat: 1 },
  { id: 'eighth', label: 'Sekizlik (2x)', shortLabel: '2x', stepsPerBeat: 2 },
  { id: 'triplet', label: 'Üçleme (3x)', shortLabel: '3x', stepsPerBeat: 3 },
  { id: 'sixteenth', label: 'Onaltılık (4x)', shortLabel: '4x', stepsPerBeat: 4 },
  { id: 'swing', label: 'Swing (2:1)', shortLabel: 'Swing', stepsPerBeat: 2 },
];

export function getSubdivisionOptions(lang: Language = getLanguage()) {
  if (lang === 'tr') return SUBDIVISION_OPTIONS;
  const labels: Record<MetronomeSubdivision, string> = {
    quarter: 'Quarter Note (1x)',
    eighth: 'Eighth Notes (2x)',
    triplet: 'Triplets (3x)',
    sixteenth: 'Sixteenths (4x)',
    swing: 'Swing (2:1)',
  };
  return SUBDIVISION_OPTIONS.map((o) => ({ ...o, label: labels[o.id] }));
}

export const SOUND_KIT_OPTIONS: Array<{
  id: MetronomeSoundKit;
  label: string;
  description: string;
}> = [
  { id: 'woodblock', label: 'Ahşap Blok', description: 'Klasik konservatuvar tınısı' },
  { id: 'digital', label: 'Dijital Klik', description: 'Keskin ve net stüdyo darbesi' },
  { id: 'rimshot', label: 'Stüdyo Çubuğu', description: 'Kısa ahşap baget vuruşu' },
  { id: 'soft', label: 'Yumuşak Darbe', description: 'Uzun etütler için kulağı yormayan ton' },
];

export function getSoundKitOptions(lang: Language = getLanguage()) {
  if (lang === 'tr') return SOUND_KIT_OPTIONS;
  const enMap: Record<MetronomeSoundKit, { label: string; description: string }> = {
    woodblock: { label: 'Woodblock', description: 'Classic conservatory wood tone' },
    digital: { label: 'Digital Click', description: 'Crisp, precise studio click' },
    rimshot: { label: 'Studio Stick', description: 'Tight wooden rimstick tap' },
    soft: { label: 'Soft Pulse', description: 'Gentle marimba tone for long sessions' },
  };
  return SOUND_KIT_OPTIONS.map((k) => ({ ...k, ...enMap[k.id] }));
}

export interface TempoMarking {
  name: string;
  trHint: string;
}

export function getItalianTempoMarking(bpm: number, lang: Language = getLanguage()): TempoMarking {
  const en = lang === 'en';
  if (bpm < 40) return { name: 'Larghissimo', trHint: en ? 'Very, very slow' : 'Çok ağır' };
  if (bpm < 45) return { name: 'Grave', trHint: en ? 'Solemn and slow' : 'Ağırbaşlı ve yavaş' };
  if (bpm < 60) return { name: 'Lento', trHint: en ? 'Slow' : 'Yavaş' };
  if (bpm < 66) return { name: 'Largo', trHint: en ? 'Broad and slow' : 'Geniş ve ağır' };
  if (bpm < 76) return { name: 'Adagio', trHint: en ? 'Calm and stately' : 'Sakin ve ağır' };
  if (bpm < 108) return { name: 'Andante', trHint: en ? 'Walking pace' : 'Yürüyüş hızında' };
  if (bpm < 120) return { name: 'Moderato', trHint: en ? 'Moderate tempo' : 'Orta hızda' };
  if (bpm < 156) return { name: 'Allegro', trHint: en ? 'Bright and brisk' : 'Canlı ve hızlı' };
  if (bpm < 176) return { name: 'Vivace', trHint: en ? 'Lively and fast' : 'Çok canlı' };
  if (bpm < 200) return { name: 'Presto', trHint: en ? 'Very fast' : 'Çok hızlı' };
  return { name: 'Prestissimo', trHint: en ? 'As fast as possible' : 'Olabildiğince hızlı' };
}

export interface MetronomeTickEvent {
  beatIndex: number;
  subIndex: number;
  accent: BeatAccentLevel;
  audioTime: number;
}

interface SchedulerState {
  bpm: number;
  accents: BeatAccentLevel[];
  subdivision: MetronomeSubdivision;
  soundKit: MetronomeSoundKit;
  volume: number;
  muted: boolean;
}

/**
 * MetronomeEngine
 * Drift-free Web Audio API lookahead scheduler (Chris Wilson pattern).
 * Audio clicks are scheduled 100ms ahead on the hardware AudioContext clock,
 * while visual UI beat pulses are synchronized via a rAF queue against ctx.currentTime.
 */
export class MetronomeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isRunning = false;
  private schedulerTimerId: number | null = null;
  private rafId: number | null = null;

  private readonly lookaheadMs = 25;
  private readonly scheduleAheadTime = 0.1;

  private nextNoteTime = 0;
  private currentBeat = 0;
  private currentSub = 0;

  private visualQueue: MetronomeTickEvent[] = [];
  private onBeatCallback: ((event: MetronomeTickEvent) => void) | null = null;

  private state: SchedulerState = {
    bpm: 100,
    accents: [3, 1, 2, 1],
    subdivision: 'quarter',
    soundKit: 'woodblock',
    volume: 0.85,
    muted: false,
  };

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(
        this.state.muted ? 0 : this.state.volume,
        this.ctx.currentTime
      );
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.22));
    }
    return buffer;
  }

  public updateConfig(partial: Partial<SchedulerState>): void {
    const prevBeatCount = this.state.accents.length;
    const prevSub = this.state.subdivision;
    this.state = { ...this.state, ...partial };

    if (this.state.accents.length !== prevBeatCount) {
      this.currentBeat = this.currentBeat % Math.max(1, this.state.accents.length);
    }
    if (this.state.subdivision !== prevSub) {
      this.currentSub = 0;
    }

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.state.muted ? 0 : this.state.volume,
        this.ctx.currentTime,
        0.015
      );
    }
  }

  public setOnBeat(cb: ((event: MetronomeTickEvent) => void) | null): void {
    this.onBeatCallback = cb;
  }

  public start(): void {
    if (this.isRunning) return;
    const ctx = this.ensureContext();
    this.isRunning = true;
    this.currentBeat = 0;
    this.currentSub = 0;
    this.visualQueue = [];
    this.nextNoteTime = ctx.currentTime + 0.035;

    this.scheduler();
    this.schedulerTimerId = window.setInterval(() => this.scheduler(), this.lookaheadMs);
    this.startVisualLoop();
  }

  public stop(): void {
    this.isRunning = false;
    if (this.schedulerTimerId !== null) {
      window.clearInterval(this.schedulerTimerId);
      this.schedulerTimerId = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.visualQueue = [];
  }

  public getIsRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Subtle mechanical detent tick when turning the jog wheel.
   */
  public playDialTick(): void {
    if (this.state.muted) return;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.014);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  /**
   * Crisp preview click (e.g. when tapping Tap Tempo or selecting a sound kit).
   */
  public playPreviewClick(accent: BeatAccentLevel = 2): void {
    if (this.state.muted || accent === 0) return;
    const ctx = this.ensureContext();
    this.scheduleClickSound(ctx, ctx.currentTime + 0.004, accent, false);
  }

  private getStepsPerBeat(sub: MetronomeSubdivision): number {
    switch (sub) {
      case 'quarter':
        return 1;
      case 'eighth':
      case 'swing':
        return 2;
      case 'triplet':
        return 3;
      case 'sixteenth':
        return 4;
    }
  }

  private getStepDurationSec(subIndex: number): number {
    const beatSec = 60 / Math.max(20, Math.min(300, this.state.bpm));
    switch (this.state.subdivision) {
      case 'quarter':
        return beatSec;
      case 'eighth':
        return beatSec / 2;
      case 'triplet':
        return beatSec / 3;
      case 'sixteenth':
        return beatSec / 4;
      case 'swing':
        // Classic 2:1 triplet swing ratio
        return subIndex === 0 ? beatSec * (2 / 3) : beatSec * (1 / 3);
    }
  }

  private scheduler(): void {
    if (!this.isRunning || !this.ctx) return;

    const beatCount = Math.max(1, this.state.accents.length);
    const stepsPerBeat = this.getStepsPerBeat(this.state.subdivision);

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      const beatIndex = this.currentBeat % beatCount;
      const subIndex = this.currentSub;
      const accent = this.state.accents[beatIndex] ?? 1;
      const isSubdivisionTick = subIndex > 0;

      // Schedule exact Web Audio click
      if (!isSubdivisionTick) {
        if (accent > 0) {
          this.scheduleClickSound(this.ctx, this.nextNoteTime, accent, false);
        }
      } else if (accent > 0) {
        // Play subtle subdivision pulse when parent beat isn't muted
        this.scheduleClickSound(this.ctx, this.nextNoteTime, 1, true);
      }

      this.visualQueue.push({
        beatIndex,
        subIndex,
        accent,
        audioTime: this.nextNoteTime,
      });

      const stepDur = this.getStepDurationSec(subIndex);
      this.nextNoteTime += stepDur;

      this.currentSub += 1;
      if (this.currentSub >= stepsPerBeat) {
        this.currentSub = 0;
        this.currentBeat = (beatIndex + 1) % beatCount;
      }
    }
  }

  private startVisualLoop(): void {
    const loop = () => {
      if (!this.isRunning || !this.ctx) return;
      const now = this.ctx.currentTime;

      while (this.visualQueue.length > 0 && this.visualQueue[0].audioTime <= now + 0.012) {
        const evt = this.visualQueue.shift()!;
        this.onBeatCallback?.(evt);
      }

      this.rafId = window.requestAnimationFrame(loop);
    };

    this.rafId = window.requestAnimationFrame(loop);
  }

  private scheduleClickSound(
    ctx: AudioContext,
    time: number,
    accent: BeatAccentLevel,
    isSubdivision: boolean
  ): void {
    if (!this.masterGain) return;

    const kit = this.state.soundKit;

    // Distinct pitch and gain tiers for each accent level (3 = High, 2 = Med, 1 = Low)
    const gainByLevel: Record<1 | 2 | 3, number> = {
      1: 0.44,
      2: 0.72,
      3: 1.0,
    };
    const levelKey = (accent === 3 ? 3 : accent === 2 ? 2 : 1) as 1 | 2 | 3;
    const baseGain = isSubdivision ? 0.28 : gainByLevel[levelKey];

    if (kit === 'woodblock') {
      const freqMap = { 3: 1560, 2: 1120, 1: 820 };
      const freq = isSubdivision ? 650 : freqMap[levelKey];

      const osc = ctx.createOscillator();
      const bodyOsc = ctx.createOscillator();
      const env = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 1.06, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.014);

      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(freq * 2.15, time);
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.26, time);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 1.15, time);
      filter.Q.setValueAtTime(2.6, time);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(baseGain * 0.92, time + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, time + (isSubdivision ? 0.032 : 0.058));

      osc.connect(filter);
      bodyOsc.connect(bodyGain);
      bodyGain.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);

      osc.start(time);
      bodyOsc.start(time);
      osc.stop(time + 0.068);
      bodyOsc.stop(time + 0.068);
      return;
    }

    if (kit === 'digital') {
      const freqMap = { 3: 1980, 2: 1320, 1: 880 };
      const freq = isSubdivision ? 660 : freqMap[levelKey];

      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(baseGain * 0.85, time + 0.0012);
      env.gain.exponentialRampToValueAtTime(0.0001, time + (isSubdivision ? 0.022 : 0.036));

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.044);
      return;
    }

    if (kit === 'rimshot') {
      const freqMap = { 3: 1750, 2: 1280, 1: 940 };
      const freq = isSubdivision ? 760 : freqMap[levelKey];

      // Stick knock tone
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, time + 0.022);

      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(freq * 1.2, time);
      hp.Q.setValueAtTime(1.8, time);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(baseGain * 0.65, time + 0.001);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.028);

      osc.connect(hp);
      hp.connect(env);
      env.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.034);

      // Crisp woody crack transient
      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const nFilter = ctx.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.setValueAtTime(isSubdivision ? 2200 : 3200, time);
        nFilter.Q.setValueAtTime(1.4, time);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(baseGain * 0.42, time);
        nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.024);

        noise.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(this.masterGain);
        noise.start(time);
        noise.stop(time + 0.03);
      }
      return;
    }

    // 'soft' kit — mellow warm marimba-like felt pulse
    const freqMap = { 3: 880, 2: 659.25, 1: 493.88 };
    const freq = isSubdivision ? 392 : freqMap[levelKey];
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(baseGain * 0.72, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + (isSubdivision ? 0.045 : 0.082));

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.09);
  }
}

export const metronomeEngine = new MetronomeEngine();
