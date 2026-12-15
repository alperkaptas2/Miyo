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

  private breathBuffer: AudioBuffer | null = null;

  private getBreathBuffer(ctx: AudioContext): AudioBuffer {
    if (this.breathBuffer && this.breathBuffer.sampleRate === ctx.sampleRate) {
      return this.breathBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.65);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.breathBuffer = buffer;
    return buffer;
  }

  /**
   * Synthesizes a single expressive kitten meow ("mi-ya-v") using parallel vocal-tract
   * formant filters (F1/F2/F3), glottal harmonics, subtle breathiness, and curved pitch glide.
   */
  private synthesizeMeowVoice(
    ctx: AudioContext,
    startTime: number,
    pitchScale: number,
    durationSec: number,
    volume: number
  ): void {
    if (!this.compressor) return;

    const dur = durationSec;
    const endTime = startTime + dur + 0.04;

    // 1. Glottal vocal source (sawtooth harmonics + soft triangle fundamental)
    const sawOsc = ctx.createOscillator();
    const triOsc = ctx.createOscillator();
    const sawGain = ctx.createGain();
    const triGain = ctx.createGain();
    const voiceBus = ctx.createGain();

    sawOsc.type = 'sawtooth';
    triOsc.type = 'triangle';
    sawGain.gain.setValueAtTime(0.58, startTime);
    triGain.gain.setValueAtTime(0.42, startTime);

    // Expressive happy kitten pitch contour: m(530) -> mi(745) -> ya(825) -> aa(635) -> v(450)
    const schedulePitch = (param: AudioParam) => {
      param.setValueAtTime(530 * pitchScale, startTime);
      param.exponentialRampToValueAtTime(745 * pitchScale, startTime + dur * 0.14);
      param.exponentialRampToValueAtTime(830 * pitchScale, startTime + dur * 0.36);
      param.exponentialRampToValueAtTime(630 * pitchScale, startTime + dur * 0.72);
      param.exponentialRampToValueAtTime(445 * pitchScale, startTime + dur);
    };
    schedulePitch(sawOsc.frequency);
    schedulePitch(triOsc.frequency);

    // Subtle organic vocal vibrato (~6.2 Hz)
    const vibOsc = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vibOsc.type = 'sine';
    vibOsc.frequency.setValueAtTime(6.2, startTime);
    vibGain.gain.setValueAtTime(2, startTime);
    vibGain.gain.linearRampToValueAtTime(11 * pitchScale, startTime + dur * 0.32);
    vibGain.gain.linearRampToValueAtTime(5 * pitchScale, startTime + dur);
    vibOsc.connect(vibGain);
    vibGain.connect(sawOsc.frequency);
    vibGain.connect(triOsc.frequency);

    sawOsc.connect(sawGain);
    triOsc.connect(triGain);
    sawGain.connect(voiceBus);
    triGain.connect(voiceBus);

    // Soft airy breath layer for organic feline realism
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = this.getBreathBuffer(ctx);
    const breathFilter = ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.setValueAtTime(2150, startTime);
    breathFilter.Q.setValueAtTime(1.6, startTime);
    const breathGain = ctx.createGain();
    breathGain.gain.setValueAtTime(0.032, startTime);
    breathSrc.connect(breathFilter);
    breathFilter.connect(breathGain);
    breathGain.connect(voiceBus);

    // 2. Parallel vocal-tract formant filters sculpting "m -> i -> y -> a -> v"
    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.setValueAtTime(3450, startTime);
    warmthFilter.Q.setValueAtTime(0.7, startTime);

    // Formant 1 (mouth opening: closed 'm/i' -> wide 'a' -> closed 'v')
    const f1 = ctx.createBiquadFilter();
    const f1Gain = ctx.createGain();
    f1.type = 'bandpass';
    f1.Q.setValueAtTime(4.0, startTime);
    f1.frequency.setValueAtTime(430, startTime);
    f1.frequency.exponentialRampToValueAtTime(560, startTime + dur * 0.16);
    f1.frequency.exponentialRampToValueAtTime(1060, startTime + dur * 0.42);
    f1.frequency.exponentialRampToValueAtTime(740, startTime + dur * 0.78);
    f1.frequency.exponentialRampToValueAtTime(480, startTime + dur);
    f1Gain.gain.setValueAtTime(1.2, startTime);

    // Formant 2 (tongue position: high front 'ee' -> mid 'aa' -> back rounded 'oo/v')
    const f2 = ctx.createBiquadFilter();
    const f2Gain = ctx.createGain();
    f2.type = 'bandpass';
    f2.Q.setValueAtTime(5.0, startTime);
    f2.frequency.setValueAtTime(1880, startTime);
    f2.frequency.exponentialRampToValueAtTime(2440, startTime + dur * 0.16);
    f2.frequency.exponentialRampToValueAtTime(1580, startTime + dur * 0.44);
    f2.frequency.exponentialRampToValueAtTime(1040, startTime + dur * 0.8);
    f2.frequency.exponentialRampToValueAtTime(860, startTime + dur);
    f2Gain.gain.setValueAtTime(0.95, startTime);

    // Formant 3 (sweet kitten clarity)
    const f3 = ctx.createBiquadFilter();
    const f3Gain = ctx.createGain();
    f3.type = 'bandpass';
    f3.Q.setValueAtTime(4.5, startTime);
    f3.frequency.setValueAtTime(3050, startTime);
    f3.frequency.exponentialRampToValueAtTime(2680, startTime + dur);
    f3Gain.gain.setValueAtTime(0.28, startTime);

    voiceBus.connect(f1);
    voiceBus.connect(f2);
    voiceBus.connect(f3);
    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f3.connect(f3Gain);
    f1Gain.connect(warmthFilter);
    f2Gain.connect(warmthFilter);
    f3Gain.connect(warmthFilter);

    // 3. Curved vocal envelope
    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, startTime);
    envGain.gain.linearRampToValueAtTime(volume * 0.58, startTime + dur * 0.11);
    envGain.gain.linearRampToValueAtTime(volume, startTime + dur * 0.3);
    envGain.gain.exponentialRampToValueAtTime(volume * 0.68, startTime + dur * 0.68);
    envGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    warmthFilter.connect(envGain);
    envGain.connect(this.compressor);

    sawOsc.start(startTime);
    triOsc.start(startTime);
    vibOsc.start(startTime);
    breathSrc.start(startTime);

    sawOsc.stop(endTime);
    triOsc.stop(endTime);
    vibOsc.stop(endTime);
    breathSrc.stop(endTime);
  }

  /**
   * Plays Miyo's adorable synthesized kitten meow ("Miyav!") on correct answers or petting.
   */
  public playMiyoMeow(startOffsetSec = 0, variant: 'happy' | 'excited' = 'happy'): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime + Math.max(0, startOffsetSec);
    // Slight organic pitch variation so Miyo sounds lively across repeated correct answers
    const pitchScale = 0.96 + Math.random() * 0.09;

    if (variant === 'excited') {
      // Joyful double chirp ("Mrr-miyav!") for exam graduation
      this.synthesizeMeowVoice(ctx, now, pitchScale * 1.1, 0.21, 0.42);
      this.synthesizeMeowVoice(ctx, now + 0.2, pitchScale * 1.02, 0.48, 0.54);
    } else {
      this.synthesizeMeowVoice(ctx, now, pitchScale, 0.46, 0.5);
    }
  }

  /**
   * Celebratory Miyo meow alias (used across exercises, MR stage, and petting Miyo).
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
