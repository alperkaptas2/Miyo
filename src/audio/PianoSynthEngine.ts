import { midiToFrequency } from '../types/music';

interface ActiveVoice {
  stop: (fadeTime?: number) => void;
}

/**
 * PianoSynthEngine
 * Real-time 12-TET (A4 = 440 Hz) acoustic piano synthesizer powered purely by Web Audio API.
 * Produces a warm, conservatory-grade piano timbre with multi-harmonic additive synthesis,
 * subtle felt hammer transient, dynamic low-pass filtering, ADSR envelope, and gentle room tail.
 */
export class PianoSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private roomDelay: DelayNode | null = null;
  private roomFeedback: GainNode | null = null;
  private activeVoices: Set<ActiveVoice> = new Set();
  private scheduledTimers: Set<number> = new Set();
  private masterVolume = 0.78;
  private muted = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(3.5, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime);

      // Subtle conservatory room ambiance via damped stereo-like feedback delay
      this.roomDelay = this.ctx.createDelay(0.5);
      this.roomDelay.delayTime.setValueAtTime(0.085, this.ctx.currentTime);

      const roomFilter = this.ctx.createBiquadFilter();
      roomFilter.type = 'lowpass';
      roomFilter.frequency.setValueAtTime(1650, this.ctx.currentTime);

      this.roomFeedback = this.ctx.createGain();
      this.roomFeedback.gain.setValueAtTime(0.22, this.ctx.currentTime);

      const roomWet = this.ctx.createGain();
      roomWet.gain.setValueAtTime(0.14, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.compressor.connect(this.roomDelay);
      this.roomDelay.connect(roomFilter);
      roomFilter.connect(this.roomFeedback);
      this.roomFeedback.connect(this.roomDelay);
      roomFilter.connect(roomWet);
      roomWet.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  public setMuted(isMuted: boolean): void {
    this.muted = isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(value: number): void {
    this.masterVolume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Stops all pending scheduled sequences and softly damps active voices.
   */
  public stopAll(): void {
    this.scheduledTimers.forEach((id) => window.clearTimeout(id));
    this.scheduledTimers.clear();
    this.activeVoices.forEach((voice) => voice.stop(0.06));
    this.activeVoices.clear();
  }

  /**
   * Synthesizes a single acoustic piano note in 12-TET (A4 = 440 Hz).
   */
  public playNote(
    midi: number,
    durationSec = 1.35,
    startOffsetSec = 0,
    velocity = 0.72
  ): void {
    const ctx = this.ensureContext();
    if (!this.compressor) return;

    const now = ctx.currentTime + Math.max(0, startOffsetSec);
    const freq = midiToFrequency(midi);

    // Pitch-dependent brightness and decay scaling (bass sustains longer, treble decays crisper)
    const pitchNorm = Math.max(0, Math.min(1, (midi - 36) / 60));
    const adjustedDuration = durationSec * (1.25 - pitchNorm * 0.42);
    const attack = 0.008;
    const decay = Math.min(0.45, adjustedDuration * 0.45);
    const sustainLevel = Math.max(0.16, 0.32 - pitchNorm * 0.12);
    const release = 0.42;
    const endTime = now + adjustedDuration + release;

    // Note master ADSR envelope
    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(velocity * 0.48, now + attack);
    noteGain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, velocity * 0.48 * sustainLevel),
      now + attack + decay
    );
    noteGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0008, velocity * 0.12 * sustainLevel),
      now + adjustedDuration
    );
    noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    // Warm piano string low-pass filter that gently closes as the note decays
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const brightCutoff = Math.min(6200, Math.max(1500, freq * (5.8 - pitchNorm * 2.4)));
    const warmCutoff = Math.min(2400, Math.max(680, freq * 2.1));
    filter.frequency.setValueAtTime(brightCutoff, now);
    filter.frequency.exponentialRampToValueAtTime(warmCutoff, now + Math.min(0.85, adjustedDuration));
    filter.Q.setValueAtTime(0.65, now);

    filter.connect(noteGain);
    noteGain.connect(this.compressor);

    const oscNodes: OscillatorNode[] = [];

    // Multi-harmonic acoustic piano partials (slight realistic stretch detuning)
    const partials: Array<{ ratio: number; type: OscillatorType; gain: number; detune: number }> = [
      { ratio: 1, type: 'triangle', gain: 0.62, detune: 0 },
      { ratio: 1, type: 'sine', gain: 0.34, detune: 1.2 }, // soft unison warmth
      { ratio: 2, type: 'sine', gain: 0.24 * (1 - pitchNorm * 0.35), detune: 0.8 },
      { ratio: 3, type: 'sine', gain: 0.11 * (1 - pitchNorm * 0.45), detune: 1.8 },
      { ratio: 4, type: 'sine', gain: 0.05 * (1 - pitchNorm * 0.55), detune: 2.5 },
    ];

    partials.forEach((p) => {
      if (freq * p.ratio > 11000) return;
      const osc = ctx.createOscillator();
      const partialGain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.ratio, now);
      osc.detune.setValueAtTime(p.detune, now);
      partialGain.gain.setValueAtTime(p.gain, now);
      osc.connect(partialGain);
      partialGain.connect(filter);
      osc.start(now);
      osc.stop(endTime + 0.04);
      oscNodes.push(osc);
    });

    // Subtle felt hammer transient for crisp tactile attack
    const hammerOsc = ctx.createOscillator();
    const hammerGain = ctx.createGain();
    hammerOsc.type = 'triangle';
    hammerOsc.frequency.setValueAtTime(Math.min(3400, freq * 3.5), now);
    hammerGain.gain.setValueAtTime(0.0001, now);
    hammerGain.gain.linearRampToValueAtTime(velocity * 0.075, now + 0.003);
    hammerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    hammerOsc.connect(hammerGain);
    hammerGain.connect(filter);
    hammerOsc.start(now);
    hammerOsc.stop(now + 0.04);
    oscNodes.push(hammerOsc);

    let stopped = false;
    const voice: ActiveVoice = {
      stop: (fadeTime = 0.05) => {
        if (stopped || !this.ctx) return;
        stopped = true;
        const t = this.ctx.currentTime;
        try {
          noteGain.gain.cancelScheduledValues(t);
          noteGain.gain.setValueAtTime(Math.max(0.0001, noteGain.gain.value), t);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, t + fadeTime);
          oscNodes.forEach((o) => {
            try {
              o.stop(t + fadeTime + 0.02);
            } catch {
              // Oscillator already stopped
            }
          });
        } catch {
          // Ignore teardown race
        }
        this.activeVoices.delete(voice);
      },
    };

    this.activeVoices.add(voice);

    const cleanupMs = Math.ceil((startOffsetSec + adjustedDuration + release + 0.1) * 1000);
    const cleanupTimer = window.setTimeout(() => {
      this.activeVoices.delete(voice);
      this.scheduledTimers.delete(cleanupTimer);
    }, cleanupMs);
    this.scheduledTimers.add(cleanupTimer);
  }

  /**
   * Plays a sequence of MIDI notes melodically (sequentially).
   */
  public playMelodic(
    notes: number[],
    options?: {
      stepSec?: number;
      noteDurationSec?: number;
      velocity?: number;
      onHighlight?: (activeMidis: number[]) => void;
    }
  ): number {
    this.stopAll();
    const stepSec = options?.stepSec ?? 0.52;
    const noteDurationSec = options?.noteDurationSec ?? 1.15;
    const velocity = options?.velocity ?? 0.74;

    notes.forEach((midi, idx) => {
      const delaySec = idx * stepSec;
      this.playNote(midi, noteDurationSec, delaySec, velocity);

      if (options?.onHighlight) {
        const timer = window.setTimeout(() => {
          options.onHighlight?.([midi]);
          this.scheduledTimers.delete(timer);
        }, Math.round(delaySec * 1000));
        this.scheduledTimers.add(timer);
      }
    });

    const totalMs = Math.round(((notes.length - 1) * stepSec + noteDurationSec) * 1000);
    if (options?.onHighlight) {
      const clearTimer = window.setTimeout(() => {
        options.onHighlight?.([]);
        this.scheduledTimers.delete(clearTimer);
      }, totalMs);
      this.scheduledTimers.add(clearTimer);
    }

    return totalMs;
  }

  /**
   * Plays MIDI notes simultaneously (harmonic interval, dyad, or chord).
   */
  public playHarmonic(
    notes: number[],
    options?: {
      durationSec?: number;
      velocity?: number;
      onHighlight?: (activeMidis: number[]) => void;
    }
  ): number {
    this.stopAll();
    const durationSec = options?.durationSec ?? 1.85;
    const baseVelocity = options?.velocity ?? 0.68;
    // Scale velocity gently so 3-4 note chords remain balanced and warm
    const perNoteVel = baseVelocity * (notes.length > 2 ? 0.78 : 0.9);

    notes.forEach((midi, idx) => {
      // Micro 8ms human roll makes piano chords feel natural rather than harsh
      this.playNote(midi, durationSec, idx * 0.008, perNoteVel);
    });

    if (options?.onHighlight) {
      options.onHighlight(notes);
      const clearTimer = window.setTimeout(() => {
        options.onHighlight?.([]);
        this.scheduledTimers.delete(clearTimer);
      }, Math.round(durationSec * 1000));
      this.scheduledTimers.add(clearTimer);
    }

    return Math.round(durationSec * 1000);
  }

  /**
   * Plays a multi-chord cadence progression (e.g., I - IV - V - I).
   */
  public playProgression(
    chords: number[][],
    options?: {
      chordStepSec?: number;
      slowMelodic?: boolean;
      onChordHighlight?: (activeMidis: number[], chordIndex: number) => void;
    }
  ): number {
    this.stopAll();
    const slowMelodic = options?.slowMelodic ?? false;
    const chordStepSec = options?.chordStepSec ?? (slowMelodic ? 1.35 : 0.96);
    const chordDurationSec = chordStepSec * 0.96;

    chords.forEach((chord, chordIdx) => {
      const chordStart = chordIdx * chordStepSec;
      const isLast = chordIdx === chords.length - 1;
      const dur = isLast ? chordDurationSec * 1.55 : chordDurationSec;
      const vel = 0.56;

      chord.forEach((midi, noteIdx) => {
        const arpeggioOffset = slowMelodic ? noteIdx * 0.14 : noteIdx * 0.012;
        this.playNote(midi, dur, chordStart + arpeggioOffset, vel);
      });

      if (options?.onChordHighlight) {
        const timer = window.setTimeout(() => {
          options.onChordHighlight?.(chord, chordIdx);
          this.scheduledTimers.delete(timer);
        }, Math.round(chordStart * 1000));
        this.scheduledTimers.add(timer);
      }
    });

    const totalMs = Math.round(((chords.length - 1) * chordStepSec + chordDurationSec * 1.6) * 1000);
    if (options?.onChordHighlight) {
      const clearTimer = window.setTimeout(() => {
        options.onChordHighlight?.([], -1);
        this.scheduledTimers.delete(clearTimer);
      }, totalMs);
      this.scheduledTimers.add(clearTimer);
    }

    return totalMs;
  }

  /**
   * Plays a crisp conservatory metronome tick (accented on downbeat).
   */
  public playMetronomeClick(accent = false, startOffsetSec = 0): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime + Math.max(0, startOffsetSec);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    const baseFreq = accent ? 1480 : 980;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.035);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.Q.setValueAtTime(2.2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(accent ? 0.36 : 0.22, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);

    osc.start(now);
    osc.stop(now + 0.055);
  }

  /**
   * Plays a warm, resonant conservatory woodblock / clave strike for rhythm exercises.
   */
  public playRhythmTap(accent = false, startOffsetSec = 0): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime + Math.max(0, startOffsetSec);

    // Primary wooden resonance body
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    const bodyFilter = ctx.createBiquadFilter();

    const f0 = accent ? 760 : 620;
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(f0 * 1.12, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(f0, now + 0.018);

    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.setValueAtTime(f0 * 1.2, now);
    bodyFilter.Q.setValueAtTime(3.2, now);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(accent ? 0.58 : 0.48, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(this.compressor);

    // Crisp woody overtone attack click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(f0 * 2.45, now);
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(0.2, now + 0.002);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    clickOsc.connect(clickGain);
    clickGain.connect(this.compressor);

    bodyOsc.start(now);
    clickOsc.start(now);
    bodyOsc.stop(now + 0.13);
    clickOsc.stop(now + 0.035);
  }

  /**
   * Plays a full rhythmic pattern with a 1-measure metronome count-in and live visual callbacks.
   */
  public playRhythmPattern(
    beatsPerMeasure: number,
    hitBeats: number[],
    bpm: number,
    options?: {
      withCountIn?: boolean;
      onCountInBeat?: (beatIndex: number) => void;
      onPatternBeat?: (beatPos: number) => void;
      onPatternHit?: (hitIndex: number) => void;
    }
  ): number {
    this.stopAll();
    const beatSec = 60 / bpm;
    const withCountIn = options?.withCountIn ?? true;
    const countInBeats = withCountIn ? beatsPerMeasure : 0;

    // 1. Schedule count-in metronome clicks
    for (let b = 0; b < countInBeats; b++) {
      const offset = b * beatSec;
      this.playMetronomeClick(b === 0, offset);
      if (options?.onCountInBeat) {
        const timer = window.setTimeout(() => {
          options.onCountInBeat?.(b);
          this.scheduledTimers.delete(timer);
        }, Math.round(offset * 1000));
        this.scheduledTimers.add(timer);
      }
    }

    const patternStartSec = countInBeats * beatSec;

    // 2. Schedule subtle background pulse beats during pattern playback
    for (let b = 0; b < beatsPerMeasure; b++) {
      const offset = patternStartSec + b * beatSec;
      this.playMetronomeClick(b === 0, offset);
      if (options?.onPatternBeat) {
        const timer = window.setTimeout(() => {
          options.onPatternBeat?.(b);
          this.scheduledTimers.delete(timer);
        }, Math.round(offset * 1000));
        this.scheduledTimers.add(timer);
      }
    }

    // 3. Schedule crisp woodblock rhythm strikes
    hitBeats.forEach((beatPos, idx) => {
      const offset = patternStartSec + beatPos * beatSec;
      const isDownbeat = Math.abs(beatPos - Math.round(beatPos)) < 0.01 && Math.round(beatPos) === 0;
      this.playRhythmTap(isDownbeat, offset);
      if (options?.onPatternHit) {
        const timer = window.setTimeout(() => {
          options.onPatternHit?.(idx);
          this.scheduledTimers.delete(timer);
        }, Math.round(offset * 1000));
        this.scheduledTimers.add(timer);
      }
    });

    const totalMs = Math.round((patternStartSec + beatsPerMeasure * beatSec + 0.15) * 1000);
    const clearTimer = window.setTimeout(() => {
      options?.onCountInBeat?.(-1);
      options?.onPatternBeat?.(-1);
      options?.onPatternHit?.(-1);
      this.scheduledTimers.delete(clearTimer);
    }, totalMs);
    this.scheduledTimers.add(clearTimer);

    return totalMs;
  }

  /**
   * Plays an engraved rhythmic measure with exact note durations (whole, half, quarter,
   * eighth, sixteenth, dotted, and triplet subdivisions) on a steady concert pitch
   * without a spoiler count-in, syncing each sounding note index to visual highlights.
   */
  public playRhythmMeasure(
    events: Array<{ startBeat: number; durationBeats: number }>,
    bpm: number,
    options?: {
      onNoteIndex?: (noteIndex: number) => void;
    }
  ): number {
    this.stopAll();
    const beatSec = 60 / bpm;
    let maxEndSec = 0;

    events.forEach((ev, idx) => {
      const startSec = ev.startBeat * beatSec;
      const durSec = Math.max(0.11, ev.durationBeats * beatSec * 0.92);
      const isDownbeat = ev.startBeat < 0.001;
      // Clear warm piano tone (Sol4 = MIDI 67) paired with subtle woody articulation
      this.playNote(67, durSec, startSec, isDownbeat ? 0.66 : 0.52);
      this.playRhythmTap(isDownbeat, startSec);

      if (options?.onNoteIndex) {
        const timer = window.setTimeout(() => {
          options.onNoteIndex?.(idx);
          this.scheduledTimers.delete(timer);
        }, Math.round(startSec * 1000));
        this.scheduledTimers.add(timer);
      }

      const endSec = startSec + ev.durationBeats * beatSec;
      if (endSec > maxEndSec) {
        maxEndSec = endSec;
      }
    });

    const totalMs = Math.round((maxEndSec + 0.16) * 1000);
    if (options?.onNoteIndex) {
      const clearTimer = window.setTimeout(() => {
        options.onNoteIndex?.(-1);
        this.scheduledTimers.delete(clearTimer);
      }, totalMs);
      this.scheduledTimers.add(clearTimer);
    }

    return totalMs;
  }

  private breathBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private glottalWave: PeriodicWave | null = null;

  private getBreathBuffer(ctx: AudioContext): AudioBuffer {
    if (this.breathBuffer && this.breathBuffer.sampleRate === ctx.sampleRate) {
      return this.breathBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.75);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.breathBuffer = buffer;
    return buffer;
  }

  /**
   * Warm 1/f pink noise buffer for lush, organic feline purr & soft breath texture.
   */
  private getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.pinkNoiseBuffer && this.pinkNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkNoiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 2.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  /**
   * Smooth Rosenberg-inspired feline vocal-fold waveform (rich warm fundamental & soft upper
   * harmonics without the harsh metallic buzz of a raw sawtooth wave).
   */
  private getGlottalWave(ctx: AudioContext): PeriodicWave {
    if (this.glottalWave) return this.glottalWave;
    const real = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const imag = new Float32Array([0, 1.0, 0.76, 0.48, 0.30, 0.18, 0.11, 0.065, 0.038, 0.02, 0.01]);
    this.glottalWave = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    return this.glottalWave;
  }

  /**
   * Synthesizes a warm, expressive feline voice using a custom glottal PeriodicWave,
   * initial throat trill ("mrr-"), velvety parallel oral/nasal formants, and pink breath.
   */
  private synthesizeMeowVoice(
    ctx: AudioContext,
    startTime: number,
    pitchScale: number,
    durationSec: number,
    volume: number,
    expression: 'happy' | 'chirp' | 'sad' = 'happy'
  ): void {
    if (!this.compressor) return;

    const dur = durationSec;
    const endTime = startTime + dur + 0.05;

    // 1. Warm feline glottal source + subtle sub-body sine
    const glottalOsc = ctx.createOscillator();
    const warmSine = ctx.createOscillator();
    glottalOsc.setPeriodicWave(this.getGlottalWave(ctx));
    warmSine.type = 'sine';

    const glottalGain = ctx.createGain();
    const sineGain = ctx.createGain();
    const voiceBus = ctx.createGain();

    glottalGain.gain.setValueAtTime(0.72, startTime);
    sineGain.gain.setValueAtTime(0.28, startTime);

    // Pitch contour tailored to feline emotion
    const schedulePitch = (param: AudioParam) => {
      if (expression === 'chirp') {
        // Sweet affectionate upward greeting chirp ("mrrp!")
        param.setValueAtTime(440 * pitchScale, startTime);
        param.exponentialRampToValueAtTime(610 * pitchScale, startTime + dur * 0.45);
        param.exponentialRampToValueAtTime(845 * pitchScale, startTime + dur * 0.85);
        param.exponentialRampToValueAtTime(790 * pitchScale, startTime + dur);
      } else if (expression === 'sad') {
        // Gentle, unmistakable drooping sad cat sigh ("mrrr-owww...")
        param.setValueAtTime(510 * pitchScale, startTime);
        param.exponentialRampToValueAtTime(545 * pitchScale, startTime + dur * 0.16);
        param.exponentialRampToValueAtTime(420 * pitchScale, startTime + dur * 0.56);
        param.exponentialRampToValueAtTime(305 * pitchScale, startTime + dur);
      } else {
        // Warm, sweet happy kitten meow ("mrr-iyaa-v")
        param.setValueAtTime(475 * pitchScale, startTime);
        param.exponentialRampToValueAtTime(695 * pitchScale, startTime + dur * 0.16);
        param.exponentialRampToValueAtTime(795 * pitchScale, startTime + dur * 0.36);
        param.exponentialRampToValueAtTime(640 * pitchScale, startTime + dur * 0.72);
        param.exponentialRampToValueAtTime(485 * pitchScale, startTime + dur);
      }
    };
    schedulePitch(glottalOsc.frequency);
    schedulePitch(warmSine.frequency);

    // Subtle organic throat trill (27 Hz flutter on the opening "mrr-" consonant)
    const trillOsc = ctx.createOscillator();
    const trillGain = ctx.createGain();
    trillOsc.type = 'sine';
    trillOsc.frequency.setValueAtTime(expression === 'sad' ? 23 : 28, startTime);
    trillGain.gain.setValueAtTime(expression === 'chirp' ? 26 : 18, startTime);
    trillGain.gain.exponentialRampToValueAtTime(0.5, startTime + Math.min(0.14, dur * 0.34));
    trillOsc.connect(trillGain);
    trillGain.connect(glottalOsc.frequency);
    trillGain.connect(warmSine.frequency);

    // Natural feline vocal vibrato (~5.6 Hz)
    const vibOsc = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vibOsc.type = 'sine';
    vibOsc.frequency.setValueAtTime(expression === 'sad' ? 4.4 : 5.8, startTime);
    vibGain.gain.setValueAtTime(1.5, startTime);
    vibGain.gain.linearRampToValueAtTime(8.5 * pitchScale, startTime + dur * 0.35);
    vibGain.gain.linearRampToValueAtTime(4.0 * pitchScale, startTime + dur);
    vibOsc.connect(vibGain);
    vibGain.connect(glottalOsc.frequency);
    vibGain.connect(warmSine.frequency);

    glottalOsc.connect(glottalGain);
    warmSine.connect(sineGain);
    glottalGain.connect(voiceBus);
    sineGain.connect(voiceBus);

    // Velvety pink-noise breathiness
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = this.getPinkNoiseBuffer(ctx);
    const breathFilter = ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.setValueAtTime(expression === 'sad' ? 1450 : 1950, startTime);
    breathFilter.Q.setValueAtTime(1.4, startTime);
    const breathGain = ctx.createGain();
    breathGain.gain.setValueAtTime(0.055, startTime);
    breathSrc.connect(breathFilter);
    breathFilter.connect(breathGain);
    breathGain.connect(voiceBus);

    // 2. Velvety vocal-tract formants (moderate Q so it stays warm, organic & never metallic)
    const warmthLP = ctx.createBiquadFilter();
    warmthLP.type = 'lowpass';
    warmthLP.frequency.setValueAtTime(expression === 'sad' ? 2350 : 3050, startTime);
    warmthLP.Q.setValueAtTime(0.65, startTime);

    const f1 = ctx.createBiquadFilter();
    const f1Gain = ctx.createGain();
    f1.type = 'bandpass';
    f1.Q.setValueAtTime(2.5, startTime);
    if (expression === 'sad') {
      f1.frequency.setValueAtTime(520, startTime);
      f1.frequency.exponentialRampToValueAtTime(760, startTime + dur * 0.25);
      f1.frequency.exponentialRampToValueAtTime(420, startTime + dur);
    } else if (expression === 'chirp') {
      f1.frequency.setValueAtTime(420, startTime);
      f1.frequency.exponentialRampToValueAtTime(840, startTime + dur);
    } else {
      f1.frequency.setValueAtTime(460, startTime);
      f1.frequency.exponentialRampToValueAtTime(980, startTime + dur * 0.36);
      f1.frequency.exponentialRampToValueAtTime(660, startTime + dur * 0.76);
      f1.frequency.exponentialRampToValueAtTime(480, startTime + dur);
    }
    f1Gain.gain.setValueAtTime(1.15, startTime);

    const f2 = ctx.createBiquadFilter();
    const f2Gain = ctx.createGain();
    f2.type = 'bandpass';
    f2.Q.setValueAtTime(3.1, startTime);
    if (expression === 'sad') {
      f2.frequency.setValueAtTime(1520, startTime);
      f2.frequency.exponentialRampToValueAtTime(1180, startTime + dur * 0.45);
      f2.frequency.exponentialRampToValueAtTime(820, startTime + dur);
    } else if (expression === 'chirp') {
      f2.frequency.setValueAtTime(1450, startTime);
      f2.frequency.exponentialRampToValueAtTime(2150, startTime + dur);
    } else {
      f2.frequency.setValueAtTime(1950, startTime);
      f2.frequency.exponentialRampToValueAtTime(2280, startTime + dur * 0.16);
      f2.frequency.exponentialRampToValueAtTime(1480, startTime + dur * 0.46);
      f2.frequency.exponentialRampToValueAtTime(940, startTime + dur);
    }
    f2Gain.gain.setValueAtTime(0.82, startTime);

    // Subtle chest body bypass keeps voice natural and full
    const bodyBypass = ctx.createGain();
    bodyBypass.gain.setValueAtTime(0.24, startTime);

    voiceBus.connect(f1);
    voiceBus.connect(f2);
    voiceBus.connect(bodyBypass);
    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f1Gain.connect(warmthLP);
    f2Gain.connect(warmthLP);
    bodyBypass.connect(warmthLP);

    // 3. Soft rounded vocal envelope
    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, startTime);
    envGain.gain.linearRampToValueAtTime(volume * 0.65, startTime + dur * 0.12);
    envGain.gain.linearRampToValueAtTime(volume, startTime + dur * 0.28);
    envGain.gain.exponentialRampToValueAtTime(volume * 0.62, startTime + dur * 0.72);
    envGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    warmthLP.connect(envGain);
    envGain.connect(this.compressor);

    glottalOsc.start(startTime);
    warmSine.start(startTime);
    trillOsc.start(startTime);
    vibOsc.start(startTime);
    breathSrc.start(startTime);

    glottalOsc.stop(endTime);
    warmSine.stop(endTime);
    trillOsc.stop(endTime);
    vibOsc.stop(endTime);
    breathSrc.stop(endTime);
  }

  /**
   * Plays Miyo's sweet, lifelike happy cat meow ("Mrr-iyav!") on correct answers.
   */
  public playMiyoMeow(startOffsetSec = 0, variant: 'happy' | 'excited' = 'happy'): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime + Math.max(0, startOffsetSec);
    const pitchScale = 0.96 + Math.random() * 0.08;

    if (variant === 'excited') {
      // Affectionate upward chirp ("Mrrp!") + joyful singing meow ("Miyav!")
      this.synthesizeMeowVoice(ctx, now, pitchScale * 1.04, 0.17, 0.36, 'chirp');
      this.synthesizeMeowVoice(ctx, now + 0.18, pitchScale * 1.02, 0.44, 0.48, 'happy');
    } else {
      this.synthesizeMeowVoice(ctx, now, pitchScale, 0.42, 0.45, 'happy');
    }
  }

  /**
   * Plays a lush, realistic cat purring rumble (26 Hz laryngeal pulse across inhale/exhale)
   * preceded by a tiny affectionate "mrrp" trill when petting/touching Miyo.
   */
  public playMiyoPurr(durationSec = 1.75): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime;
    const endTime = now + durationSec + 0.08;

    // 1. Tiny affectionate greeting chirp ("mrrp") as hand touches Miyo
    this.synthesizeMeowVoice(ctx, now + 0.02, 0.92 + Math.random() * 0.06, 0.15, 0.22, 'chirp');

    // 2. Dual-phase warm vibrating cat purr (~26 Hz AM chest rumble + filtered pink noise)
    const purrBus = ctx.createGain();
    const rumbleOsc1 = ctx.createOscillator();
    const rumbleOsc2 = ctx.createOscillator();
    rumbleOsc1.type = 'triangle';
    rumbleOsc2.type = 'sine';
    rumbleOsc1.frequency.setValueAtTime(52, now);
    rumbleOsc2.frequency.setValueAtTime(104, now);

    const rumbleGain1 = ctx.createGain();
    const rumbleGain2 = ctx.createGain();
    rumbleGain1.gain.setValueAtTime(0.32, now);
    rumbleGain2.gain.setValueAtTime(0.14, now);

    rumbleOsc1.connect(rumbleGain1);
    rumbleOsc2.connect(rumbleGain2);
    rumbleGain1.connect(purrBus);
    rumbleGain2.connect(purrBus);

    // Warm resonant throat rattle noise (180–460 Hz)
    const pinkSrc = ctx.createBufferSource();
    pinkSrc.buffer = this.getPinkNoiseBuffer(ctx);
    const purrBP = ctx.createBiquadFilter();
    purrBP.type = 'bandpass';
    purrBP.frequency.setValueAtTime(290, now);
    purrBP.Q.setValueAtTime(1.5, now);

    const purrLP = ctx.createBiquadFilter();
    purrLP.type = 'lowpass';
    purrLP.frequency.setValueAtTime(620, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.95, now);

    pinkSrc.connect(purrBP);
    purrBP.connect(purrLP);
    purrLP.connect(noiseGain);
    noiseGain.connect(purrBus);

    // Characteristic ~26 Hz feline purr amplitude modulation (distinct "prrrrrr" pulse)
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(0.55, now);

    const purrLfo = ctx.createOscillator();
    const purrLfoDepth = ctx.createGain();
    purrLfo.type = 'sine';
    purrLfo.frequency.setValueAtTime(26.5, now);
    purrLfo.frequency.linearRampToValueAtTime(24.0, now + durationSec * 0.52);
    purrLfo.frequency.linearRampToValueAtTime(26.0, now + durationSec * 0.78);
    purrLfo.frequency.linearRampToValueAtTime(23.5, now + durationSec);
    purrLfoDepth.gain.setValueAtTime(0.42, now);

    purrLfo.connect(purrLfoDepth);
    purrLfoDepth.connect(modGain.gain);

    // Two gentle breathing swells (inhale purr -> soft exhale purr)
    const breathEnv = ctx.createGain();
    breathEnv.gain.setValueAtTime(0.0001, now);
    breathEnv.gain.linearRampToValueAtTime(0.52, now + 0.24);
    breathEnv.gain.linearRampToValueAtTime(0.46, now + 0.68);
    breathEnv.gain.linearRampToValueAtTime(0.14, now + 0.86); // tiny breath turn
    breathEnv.gain.linearRampToValueAtTime(0.44, now + 1.12);
    breathEnv.gain.linearRampToValueAtTime(0.36, now + durationSec - 0.28);
    breathEnv.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    purrBus.connect(modGain);
    modGain.connect(breathEnv);
    breathEnv.connect(this.compressor);

    rumbleOsc1.start(now);
    rumbleOsc2.start(now);
    pinkSrc.start(now);
    purrLfo.start(now);

    rumbleOsc1.stop(endTime);
    rumbleOsc2.stop(endTime);
    pinkSrc.stop(endTime);
    purrLfo.stop(endTime);
  }

  /**
   * Plays a gentle, sympathetic disappointed descending cat sound ("Mrrr-owww...")
   * when an answer is incorrect — unmistakable negative feedback in Miyo's own voice.
   */
  public playMiyoSadMeow(startOffsetSec = 0): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime + Math.max(0, startOffsetSec);
    const pitchScale = 0.94 + Math.random() * 0.06;
    this.synthesizeMeowVoice(ctx, now, pitchScale, 0.5, 0.4, 'sad');
  }

  /**
   * Celebratory Miyo meow alias (used across exercises & MR stage).
   */
  public playMiyoPurrChime(): void {
    this.playMiyoMeow(0, 'happy');
  }

  /**
   * Soft tactile conservatory wood-key click for bare-hand 3D button pokes in VR/MR.
   */
  public playSpatialPokeClick(pitchHz = 860): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz, now);
    osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.58, now + 0.032);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /**
   * Festive warm 3D firework pops & golden shimmer sparkles layered softly behind Miyo's meow.
   */
  public playFireworkCelebration(): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime;
    const noiseBuf = this.getBreathBuffer(ctx);

    // 3 staggered soft celebratory firework bursts
    const burstOffsets = [0.22, 0.44, 0.68];
    burstOffsets.forEach((offset, idx) => {
      const t = now + offset;

      // Soft warm thump/pop
      const popOsc = ctx.createOscillator();
      const popGain = ctx.createGain();
      popOsc.type = 'sine';
      popOsc.frequency.setValueAtTime(165 + idx * 24, t);
      popOsc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
      popGain.gain.setValueAtTime(0.0001, t);
      popGain.gain.linearRampToValueAtTime(0.16, t + 0.008);
      popGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      popOsc.connect(popGain);
      popGain.connect(this.compressor!);
      popOsc.start(t);
      popOsc.stop(t + 0.18);

      // Filtered crackle/sparkle burst
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400 + idx * 550, t);
      bp.Q.setValueAtTime(1.4, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, t);
      nGain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.compressor!);
      src.start(t);
      src.stop(t + 0.36);
    });

    // Delicate ascending golden celesta sparkle arpeggio
    [84, 88, 91, 96].forEach((midi, i) => {
      const t = now + 0.18 + i * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFrequency(midi), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.048, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      osc.connect(g);
      g.connect(this.compressor!);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }
}

export const pianoSynth = new PianoSynthEngine();
