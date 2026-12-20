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
    if (this.muted) {
      this.flushCrowdEndListeners();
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
   * Returns current Web Audio hardware clock time in seconds (ensuring context is active).
   */
  public getAudioTime(): number {
    const ctx = this.ensureContext();
    return ctx.currentTime;
  }

  /**
   * Stops all pending scheduled sequences and softly damps active voices.
   */
  public stopAll(): void {
    this.scheduledTimers.forEach((id) => window.clearTimeout(id));
    this.scheduledTimers.clear();
    this.activeVoices.forEach((voice) => voice.stop(0.04));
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
    const adjustedDuration = durationSec * (1.28 - pitchNorm * 0.42);
    const attack = 0.0045;
    const decay = Math.min(0.42, adjustedDuration * 0.38);
    const sustainLevel = Math.max(0.18, 0.35 - pitchNorm * 0.13);
    const release = 0.46;
    const endTime = now + adjustedDuration + release;

    // Note master ADSR envelope (authentic two-stage piano decay)
    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(velocity * 0.52, now + attack);
    noteGain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, velocity * 0.52 * sustainLevel),
      now + attack + decay
    );
    noteGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0008, velocity * 0.13 * sustainLevel),
      now + adjustedDuration
    );
    noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    // Warm acoustic piano soundboard low-pass filter that gently mellows as string vibrates
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const brightCutoff = Math.min(7200, Math.max(1750, freq * (6.4 - pitchNorm * 2.5)));
    const warmCutoff = Math.min(2500, Math.max(720, freq * 2.25));
    filter.frequency.setValueAtTime(brightCutoff, now);
    filter.frequency.exponentialRampToValueAtTime(warmCutoff, now + Math.min(0.75, adjustedDuration));
    filter.Q.setValueAtTime(0.7, now);

    // Gentle wooden soundboard body warmth around 520 Hz
    const bodyEQ = ctx.createBiquadFilter();
    bodyEQ.type = 'peaking';
    bodyEQ.frequency.setValueAtTime(520, now);
    bodyEQ.Q.setValueAtTime(0.9, now);
    bodyEQ.gain.setValueAtTime(2.2, now);

    filter.connect(bodyEQ);
    bodyEQ.connect(noteGain);
    noteGain.connect(this.compressor);

    const oscNodes: OscillatorNode[] = [];

    // Stretched inharmonic acoustic grand piano partials + unison twin-string chorus
    const inharmonicity = 0.00024;
    const partials: Array<{ n: number; type: OscillatorType; gain: number; detune: number; decayMult: number }> = [
      { n: 1, type: 'triangle', gain: 0.52, detune: -0.9, decayMult: 1.0 },
      { n: 1, type: 'sine', gain: 0.44, detune: 1.0, decayMult: 1.0 },
      { n: 2, type: 'sine', gain: 0.28 * (1 - pitchNorm * 0.3), detune: 0.6, decayMult: 0.85 },
      { n: 3, type: 'sine', gain: 0.14 * (1 - pitchNorm * 0.4), detune: -0.7, decayMult: 0.7 },
      { n: 4, type: 'sine', gain: 0.075 * (1 - pitchNorm * 0.5), detune: 1.4, decayMult: 0.55 },
      { n: 5, type: 'sine', gain: 0.038 * (1 - pitchNorm * 0.58), detune: 2.1, decayMult: 0.45 },
      { n: 6, type: 'sine', gain: 0.02 * (1 - pitchNorm * 0.65), detune: 2.8, decayMult: 0.35 },
    ];

    partials.forEach((p) => {
      const stretchedFreq = freq * p.n * Math.sqrt(1 + inharmonicity * p.n * p.n);
      if (stretchedFreq > 11500) return;
      const osc = ctx.createOscillator();
      const partialGain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(stretchedFreq, now);
      osc.detune.setValueAtTime(p.detune, now);
      partialGain.gain.setValueAtTime(p.gain, now);
      // Higher piano harmonics naturally damp faster than the fundamental
      if (p.decayMult < 1) {
        partialGain.gain.exponentialRampToValueAtTime(
          Math.max(0.001, p.gain * 0.12),
          now + Math.max(0.09, adjustedDuration * p.decayMult)
        );
      }
      osc.connect(partialGain);
      partialGain.connect(filter);
      osc.start(now);
      osc.stop(endTime + 0.04);
      oscNodes.push(osc);
    });

    // Authentic felt-hammer strike transient (filtered noise thump + subtle string knock)
    const hammerNoise = ctx.createBufferSource();
    hammerNoise.buffer = this.getBreathBuffer(ctx);
    const hammerBP = ctx.createBiquadFilter();
    hammerBP.type = 'bandpass';
    hammerBP.frequency.setValueAtTime(Math.min(3200, Math.max(900, freq * 2.6)), now);
    hammerBP.Q.setValueAtTime(1.1, now);
    const hammerNoiseGain = ctx.createGain();
    hammerNoiseGain.gain.setValueAtTime(0.0001, now);
    hammerNoiseGain.gain.linearRampToValueAtTime(velocity * 0.095, now + 0.002);
    hammerNoiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
    hammerNoise.connect(hammerBP);
    hammerBP.connect(hammerNoiseGain);
    hammerNoiseGain.connect(noteGain);
    hammerNoise.start(now);
    hammerNoise.stop(now + 0.03);

    const hammerOsc = ctx.createOscillator();
    const hammerGain = ctx.createGain();
    hammerOsc.type = 'triangle';
    hammerOsc.frequency.setValueAtTime(Math.min(3400, freq * 3.0), now);
    hammerGain.gain.setValueAtTime(0.0001, now);
    hammerGain.gain.linearRampToValueAtTime(velocity * 0.065, now + 0.0025);
    hammerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    hammerOsc.connect(hammerGain);
    hammerGain.connect(filter);
    hammerOsc.start(now);
    hammerOsc.stop(now + 0.035);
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
   * Plays an expressive musical phrase with per-note timing, duration, and velocity
   * for Dynamics & Articulation ear training (staccato, legato, crescendo, diminuendo, accent, p/f, fermata).
   */
  public playExpressivePhrase(
    events: Array<{ midi: number; delaySec: number; durationSec: number; velocity: number }>,
    options?: {
      speedScale?: number;
      onHighlight?: (activeMidis: number[]) => void;
    }
  ): number {
    this.stopAll();
    if (events.length === 0) return 300;
    const scale = options?.speedScale ?? 1;
    let maxEndSec = 0;

    events.forEach((ev) => {
      const delay = ev.delaySec * scale;
      const dur = Math.max(0.06, ev.durationSec * scale);
      this.playNote(ev.midi, dur, delay, ev.velocity);
      if (delay + dur > maxEndSec) {
        maxEndSec = delay + dur;
      }

      if (options?.onHighlight) {
        const timer = window.setTimeout(() => {
          options.onHighlight?.([ev.midi]);
          this.scheduledTimers.delete(timer);
        }, Math.round(delay * 1000));
        this.scheduledTimers.add(timer);
      }
    });

    const totalMs = Math.round((maxEndSec + 0.16) * 1000);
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
   * Plays a razor-short, dry high-frequency mechanical metronome tick
   * (kept strictly in the upper register >1.5 kHz so it NEVER clashes with the low-mid rhythm drum).
   * Tracked in activeVoices so stopAll() cancels future scheduled clicks immediately.
   */
  public playMetronomeClick(
    accent = false,
    startOffsetSec = 0,
    volumeScale = 1,
    absoluteAudioTimeSec?: number
  ): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now =
      absoluteAudioTimeSec !== undefined
        ? Math.max(ctx.currentTime, absoluteAudioTimeSec)
        : ctx.currentTime + Math.max(0, startOffsetSec);
    const vol = Math.max(0.1, Math.min(1.2, volumeScale));

    // High, ultra-dry mechanical tick oscillator (no low/mid body)
    const osc = ctx.createOscillator();
    const hp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const baseFreq = accent ? 2350 : 1720;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + 0.018);

    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, now);

    const peak = (accent ? 0.24 : 0.14) * vol;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    osc.connect(hp);
    hp.connect(gain);
    gain.connect(this.compressor);

    osc.start(now);
    osc.stop(now + 0.03);

    let noiseSrc: AudioBufferSourceNode | null = null;
    let nGain: GainNode | null = null;

    // Subtle crisp metallic micro-transient on accented beat 1
    if (accent) {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.getBreathBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(4200, now);
      bp.Q.setValueAtTime(3.0, now);
      nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.09 * vol, now + 0.001);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
      noiseSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.compressor);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.02);
    }

    const voice: ActiveVoice = {
      stop: () => {
        try {
          const t = ctx.currentTime;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(0.0001, t);
          osc.stop(t + 0.002);
          if (noiseSrc && nGain) {
            nGain.gain.cancelScheduledValues(t);
            nGain.gain.setValueAtTime(0.0001, t);
            noiseSrc.stop(t + 0.002);
          }
        } catch {
          // Already ended
        }
      },
    };
    this.activeVoices.add(voice);
    osc.onended = () => {
      this.activeVoices.delete(voice);
    };
  }

  /**
   * Plays a deep, warm, unmistakable concert hand-drum / djembe strike for rhythm patterns
   * and the student's Vuruş Pedi — sitting cleanly in the 130–480 Hz body range so it stands
   * miles apart from the light high-register metronome tick.
   */
  public playRhythmTap(
    accent = false,
    startOffsetSec = 0,
    absoluteAudioTimeSec?: number
  ): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now =
      absoluteAudioTimeSec !== undefined
        ? Math.max(ctx.currentTime, absoluteAudioTimeSec)
        : ctx.currentTime + Math.max(0, startOffsetSec);

    // 1. Deep resonant drumhead fundamental with natural pitch drop (warm concert djembe / tom)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    const bodyLp = ctx.createBiquadFilter();

    const startPitch = accent ? 255 : 220;
    const settlePitch = accent ? 148 : 132;
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(startPitch, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(settlePitch, now + 0.042);

    bodyLp.type = 'lowpass';
    bodyLp.frequency.setValueAtTime(920, now);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(accent ? 0.82 : 0.7, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.195);

    bodyOsc.connect(bodyLp);
    bodyLp.connect(bodyGain);
    bodyGain.connect(this.compressor);

    // 2. Warm musical overtone shell (gives clear melodic drum tone, clearly audible on phone speakers too)
    const shellOsc = ctx.createOscillator();
    const shellGain = ctx.createGain();
    shellOsc.type = 'triangle';
    shellOsc.frequency.setValueAtTime(accent ? 392 : 349, now); // G4 / F4 resonant drum harmonic
    shellOsc.frequency.exponentialRampToValueAtTime(accent ? 296 : 262, now + 0.065);

    shellGain.gain.setValueAtTime(0.0001, now);
    shellGain.gain.linearRampToValueAtTime(accent ? 0.34 : 0.27, now + 0.0025);
    shellGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);

    shellOsc.connect(shellGain);
    shellGain.connect(this.compressor);

    // 3. Organic hand-skin slap transient (mid-frequency punch for crisp 16th-note definition)
    const slapSrc = ctx.createBufferSource();
    slapSrc.buffer = this.getBreathBuffer(ctx);
    const slapBp = ctx.createBiquadFilter();
    slapBp.type = 'bandpass';
    slapBp.frequency.setValueAtTime(accent ? 680 : 560, now);
    slapBp.Q.setValueAtTime(1.6, now);

    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.0001, now);
    slapGain.gain.linearRampToValueAtTime(accent ? 0.38 : 0.3, now + 0.002);
    slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    slapSrc.connect(slapBp);
    slapBp.connect(slapGain);
    slapGain.connect(this.compressor);

    bodyOsc.start(now);
    shellOsc.start(now);
    slapSrc.start(now);
    bodyOsc.stop(now + 0.22);
    shellOsc.stop(now + 0.13);
    slapSrc.stop(now + 0.036);

    const voice: ActiveVoice = {
      stop: () => {
        try {
          const t = ctx.currentTime;
          bodyGain.gain.cancelScheduledValues(t);
          bodyGain.gain.setValueAtTime(0.0001, t);
          shellGain.gain.cancelScheduledValues(t);
          shellGain.gain.setValueAtTime(0.0001, t);
          slapGain.gain.cancelScheduledValues(t);
          slapGain.gain.setValueAtTime(0.0001, t);
          bodyOsc.stop(t + 0.002);
          shellOsc.stop(t + 0.002);
          slapSrc.stop(t + 0.002);
        } catch {
          // Already ended
        }
      },
    };
    this.activeVoices.add(voice);
    bodyOsc.onended = () => {
      this.activeVoices.delete(voice);
    };
  }

  /**
   * Schedules a single sample-accurate 2-bar metronome timeline on the Web Audio clock:
   * - Bar 1 (Hazırlan count-in) at exact `bpm`
   * - Bar 2 (Sıra Sende recording pulse) at exact same `bpm` with zero gap or drift
   */
  public scheduleMetronomeTimeline(
    beatsPerMeasure: number,
    bpm: number,
    countInVolume = 0.85,
    recordVolume = 0.36
  ): {
    countInStartAudioSec: number;
    recordStartAudioSec: number;
    beatSec: number;
  } {
    this.stopAll();
    const ctx = this.ensureContext();
    const leadInSec = 0.06;
    const beatSec = 60 / bpm;
    const countInStartAudioSec = ctx.currentTime + leadInSec;
    const recordStartAudioSec = countInStartAudioSec + beatsPerMeasure * beatSec;

    for (let b = 0; b < beatsPerMeasure; b++) {
      this.playMetronomeClick(b === 0, 0, countInVolume, countInStartAudioSec + b * beatSec);
    }
    for (let b = 0; b < beatsPerMeasure; b++) {
      this.playMetronomeClick(b === 0, 0, recordVolume, recordStartAudioSec + b * beatSec);
    }

    return {
      countInStartAudioSec,
      recordStartAudioSec,
      beatSec,
    };
  }

  /**
   * Plays a full rhythmic pattern with a 1-measure metronome count-in and live visual callbacks,
   * anchored to a single AudioContext timestamp so count-in and pattern share the exact same BPM.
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
    const ctx = this.ensureContext();
    const leadInSec = 0.05;
    const anchorTime = ctx.currentTime + leadInSec;
    const beatSec = 60 / bpm;
    const withCountIn = options?.withCountIn ?? true;
    const countInBeats = withCountIn ? beatsPerMeasure : 0;

    // 1. Schedule clear count-in metronome ticks on the exact audio clock
    for (let b = 0; b < countInBeats; b++) {
      const offset = b * beatSec;
      this.playMetronomeClick(b === 0, 0, 0.85, anchorTime + offset);
      if (options?.onCountInBeat) {
        const timer = window.setTimeout(() => {
          options.onCountInBeat?.(b);
          this.scheduledTimers.delete(timer);
        }, Math.round((leadInSec + offset) * 1000));
        this.scheduledTimers.add(timer);
      }
    }

    const patternStartSec = countInBeats * beatSec;

    // 2. Schedule quiet background metronome pulse during pattern playback so drum rhythm dominates
    for (let b = 0; b < beatsPerMeasure; b++) {
      const offset = patternStartSec + b * beatSec;
      this.playMetronomeClick(b === 0, 0, 0.38, anchorTime + offset);
      if (options?.onPatternBeat) {
        const timer = window.setTimeout(() => {
          options.onPatternBeat?.(b);
          this.scheduledTimers.delete(timer);
        }, Math.round((leadInSec + offset) * 1000));
        this.scheduledTimers.add(timer);
      }
    }

    // 3. Schedule rich concert drum rhythm strikes
    hitBeats.forEach((beatPos, idx) => {
      const offset = patternStartSec + beatPos * beatSec;
      const isDownbeat = Math.abs(beatPos - Math.round(beatPos)) < 0.01 && Math.round(beatPos) === 0;
      this.playRhythmTap(isDownbeat, 0, anchorTime + offset);
      if (options?.onPatternHit) {
        const timer = window.setTimeout(() => {
          options.onPatternHit?.(idx);
          this.scheduledTimers.delete(timer);
        }, Math.round((leadInSec + offset) * 1000));
        this.scheduledTimers.add(timer);
      }
    });

    const totalMs = Math.round((leadInSec + patternStartSec + beatsPerMeasure * beatSec + 0.15) * 1000);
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

  private catBuffers: Partial<Record<'happy' | 'excited' | 'sad' | 'purr' | 'applause' | 'aww', AudioBuffer>> = {};
  private catLoadPromises: Partial<Record<'happy' | 'excited' | 'sad' | 'purr' | 'applause' | 'aww', Promise<AudioBuffer | null>>> = {};
  private activePurrSource: AudioBufferSourceNode | null = null;
  private activePurrGain: GainNode | null = null;
  private activeCrowdSource: AudioBufferSourceNode | null = null;
  private activeCrowdGain: GainNode | null = null;
  private activeCrowdInterrupt: (() => void) | null = null;
  private crowdReactionActive = false;
  private crowdEndListeners = new Set<() => void>();

  /**
   * Returns true while a crowd applause or crowd "aww" reaction is actively playing.
   */
  public isCrowdReactionPlaying(): boolean {
    return this.crowdReactionActive && !this.muted;
  }

  /**
   * Runs `callback` immediately if no crowd reaction is playing, or right after the
   * currently playing applause/aww finishes completely. Returns a cancel handle.
   */
  public whenCrowdReactionEnds(callback: () => void): () => void {
    if (!this.isCrowdReactionPlaying()) {
      callback();
      return () => {};
    }
    this.crowdEndListeners.add(callback);
    return () => {
      this.crowdEndListeners.delete(callback);
    };
  }

  private flushCrowdEndListeners(): void {
    this.crowdReactionActive = false;
    if (this.crowdEndListeners.size === 0) return;
    const listeners = Array.from(this.crowdEndListeners);
    this.crowdEndListeners.clear();
    listeners.forEach((fn) => fn());
  }

  /**
   * Smoothly fades out any currently playing crowd reaction (applause / aww)
   * and cancels its natural-end callbacks.
   */
  public stopCrowdReaction(): void {
    this.activeCrowdInterrupt?.();
    this.activeCrowdInterrupt = null;
    this.crowdReactionActive = false;
    this.crowdEndListeners.clear();
    if (this.ctx && this.activeCrowdSource && this.activeCrowdGain) {
      try {
        const t = this.ctx.currentTime;
        this.activeCrowdGain.gain.cancelScheduledValues(t);
        this.activeCrowdGain.gain.setValueAtTime(
          Math.max(0.0001, this.activeCrowdGain.gain.value),
          t
        );
        this.activeCrowdGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
        this.activeCrowdSource.stop(t + 0.09);
      } catch {
        // Ignore if already ended
      }
      this.activeCrowdSource = null;
      this.activeCrowdGain = null;
    }
  }

  private getCatSampleUrl(key: 'happy' | 'excited' | 'sad' | 'purr' | 'applause' | 'aww'): string {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
    switch (key) {
      case 'happy':
        return `${base}sounds/miyo-meow-happy.mp3?v=2`;
      case 'excited':
        return `${base}sounds/miyo-meow-excited.mp3?v=2`;
      case 'sad':
        return `${base}sounds/miyo-meow-sad.mp3?v=2`;
      case 'purr':
        return `${base}sounds/miyo-purr.mp3?v=2`;
      case 'applause':
        return `${base}sounds/crowd-applause.mp3?v=1`;
      case 'aww':
        return `${base}sounds/crowd-aww.mp3?v=1`;
    }
  }

  /**
   * Preloads and decodes all bundled real cat vocalization & audience reaction MP3s
   * into Web Audio buffers for instant, zero-latency playback across web, mobile, and VR.
   */
  public preloadCatSounds(): void {
    (['happy', 'excited', 'sad', 'purr', 'applause', 'aww'] as const).forEach((key) => {
      void this.loadCatBuffer(key);
    });
  }

  private async loadCatBuffer(
    key: 'happy' | 'excited' | 'sad' | 'purr' | 'applause' | 'aww'
  ): Promise<AudioBuffer | null> {
    if (this.catBuffers[key]) {
      return this.catBuffers[key]!;
    }
    if (this.catLoadPromises[key]) {
      return this.catLoadPromises[key]!;
    }
    const ctx = this.ctx;
    if (!ctx) return null;

    const promise = (async () => {
      try {
        const resp = await fetch(this.getCatSampleUrl(key));
        if (!resp.ok) return null;
        const arrayBuf = await resp.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        this.catBuffers[key] = decoded;
        return decoded;
      } catch {
        return null;
      }
    })();

    this.catLoadPromises[key] = promise;
    return promise;
  }

  private playRealCatBuffer(
    key: 'happy' | 'excited' | 'sad' | 'purr' | 'applause' | 'aww',
    options: {
      startOffsetSec?: number;
      volume?: number;
      playbackRate?: number;
      replacePurr?: boolean;
      replaceCrowd?: boolean;
      onEnded?: () => void;
      endedPostDelayMs?: number;
      mutedFallbackMs?: number;
      fallback?: () => void;
    }
  ): () => void {
    let cancelled = false;
    let interrupted = false;
    let endedFired = false;
    let postEndTimer: number | null = null;
    let watchdogTimer: number | null = null;

    const clearEndTimers = () => {
      if (postEndTimer !== null) {
        window.clearTimeout(postEndTimer);
        postEndTimer = null;
      }
      if (watchdogTimer !== null) {
        window.clearTimeout(watchdogTimer);
        watchdogTimer = null;
      }
    };

    const fireOnEndedOnce = () => {
      if (interrupted || endedFired) return;
      endedFired = true;
      clearEndTimers();
      if (options.replaceCrowd) {
        this.flushCrowdEndListeners();
      }
      if (!cancelled) {
        options.onEnded?.();
      }
    };

    const cancel = () => {
      cancelled = true;
      if (!options.replaceCrowd) {
        clearEndTimers();
      }
    };

    const ctx = this.ensureContext();
    if (!this.compressor || this.muted || !ctx) {
      if (options.replaceCrowd) {
        this.crowdReactionActive = false;
      }
      if (options.onEnded) {
        watchdogTimer = window.setTimeout(fireOnEndedOnce, options.mutedFallbackMs ?? 900);
      }
      return cancel;
    }

    if (options.replaceCrowd) {
      this.activeCrowdInterrupt?.();
      this.activeCrowdInterrupt = null;
      this.crowdReactionActive = true;
    }

    const triggerPlayback = (buffer: AudioBuffer) => {
      if (interrupted) return;
      if (!this.ctx || !this.compressor || this.muted) {
        if (options.replaceCrowd) {
          this.flushCrowdEndListeners();
        }
        if (!cancelled && options.onEnded) {
          watchdogTimer = window.setTimeout(fireOnEndedOnce, options.mutedFallbackMs ?? 900);
        }
        return;
      }
      const offsetSec = Math.max(0, options.startOffsetSec ?? 0);
      const now = this.ctx.currentTime + offsetSec;
      const rate = options.playbackRate ?? 1.0;

      // Smoothly fade out any previous purr before starting a fresh petting purr
      if (options.replacePurr && this.activePurrSource && this.activePurrGain) {
        try {
          const t = this.ctx.currentTime;
          this.activePurrGain.gain.cancelScheduledValues(t);
          this.activePurrGain.gain.setValueAtTime(
            Math.max(0.0001, this.activePurrGain.gain.value),
            t
          );
          this.activePurrGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
          this.activePurrSource.stop(t + 0.09);
        } catch {
          // Ignore if already ended
        }
        this.activePurrSource = null;
        this.activePurrGain = null;
      }

      // Smoothly fade out any previous crowd reaction on rapid answers
      if (options.replaceCrowd && this.activeCrowdSource && this.activeCrowdGain) {
        try {
          const t = this.ctx.currentTime;
          this.activeCrowdGain.gain.cancelScheduledValues(t);
          this.activeCrowdGain.gain.setValueAtTime(
            Math.max(0.0001, this.activeCrowdGain.gain.value),
            t
          );
          this.activeCrowdGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
          this.activeCrowdSource.stop(t + 0.09);
        } catch {
          // Ignore if already ended
        }
        this.activeCrowdSource = null;
        this.activeCrowdGain = null;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(rate, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(options.volume ?? 0.85, now);

      src.connect(gain);
      gain.connect(this.compressor);
      src.start(now);

      const postDelayMs = Math.max(0, options.endedPostDelayMs ?? 0);
      const handleNaturalEnd = () => {
        if (interrupted || endedFired) return;
        if (postDelayMs > 0) {
          postEndTimer = window.setTimeout(fireOnEndedOnce, postDelayMs);
        } else {
          fireOnEndedOnce();
        }
      };

      if (options.onEnded || options.replaceCrowd) {
        const expectedMs = Math.ceil((offsetSec + buffer.duration / Math.max(0.5, rate)) * 1000);
        watchdogTimer = window.setTimeout(fireOnEndedOnce, expectedMs + postDelayMs + 450);
      }

      if (options.replacePurr) {
        this.activePurrSource = src;
        this.activePurrGain = gain;
        src.onended = () => {
          if (this.activePurrSource === src) {
            this.activePurrSource = null;
            this.activePurrGain = null;
          }
          handleNaturalEnd();
        };
      } else if (options.replaceCrowd) {
        this.activeCrowdSource = src;
        this.activeCrowdGain = gain;
        const interruptSelf = () => {
          interrupted = true;
          clearEndTimers();
        };
        this.activeCrowdInterrupt = interruptSelf;
        src.onended = () => {
          if (this.activeCrowdSource === src) {
            this.activeCrowdSource = null;
            this.activeCrowdGain = null;
          }
          if (this.activeCrowdInterrupt === interruptSelf) {
            this.activeCrowdInterrupt = null;
          }
          handleNaturalEnd();
        };
      } else if (options.onEnded) {
        src.onended = () => {
          handleNaturalEnd();
        };
      }
    };

    const cached = this.catBuffers[key];
    if (cached) {
      triggerPlayback(cached);
      return cancel;
    }

    void this.loadCatBuffer(key).then((decoded) => {
      if (interrupted) return;
      if (decoded) {
        triggerPlayback(decoded);
      } else {
        options.fallback?.();
        if (options.replaceCrowd) {
          this.flushCrowdEndListeners();
        }
        if (!cancelled && options.onEnded) {
          watchdogTimer = window.setTimeout(fireOnEndedOnce, options.mutedFallbackMs ?? 900);
        }
      }
    });

    return cancel;
  }

  /**
   * Plays a warm, lively concert-hall crowd applause burst on correct answers.
   */
  public playCrowdApplause(startOffsetSec = 0.08, onEnded?: () => void): () => void {
    return this.playRealCatBuffer('applause', {
      startOffsetSec,
      volume: 0.62,
      playbackRate: 0.98 + Math.random() * 0.04,
      replaceCrowd: true,
      onEnded,
      endedPostDelayMs: 180,
      mutedFallbackMs: 900,
    });
  }

  /**
   * Plays a classic descending crowd "aaaaawww" disappointed reaction on wrong answers.
   */
  public playCrowdAww(startOffsetSec = 0.06, onEnded?: () => void): () => void {
    return this.playRealCatBuffer('aww', {
      startOffsetSec,
      volume: 0.68,
      playbackRate: 0.98 + Math.random() * 0.04,
      replaceCrowd: true,
      onEnded,
      endedPostDelayMs: 180,
      mutedFallbackMs: 900,
    });
  }

  /**
   * Plays a REAL recorded happy/excited cat meow on correct answers.
   */
  public playMiyoMeow(startOffsetSec = 0, variant: 'happy' | 'excited' = 'happy'): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const rate =
      variant === 'excited'
        ? 1.01 + Math.random() * 0.06
        : 0.97 + Math.random() * 0.06;

    this.playRealCatBuffer(variant === 'excited' ? 'excited' : 'happy', {
      startOffsetSec,
      volume: variant === 'excited' ? 0.88 : 0.82,
      playbackRate: rate,
      fallback: () => {
        const now = ctx.currentTime + Math.max(0, startOffsetSec);
        const pitchScale = 0.96 + Math.random() * 0.08;
        this.synthesizeMeowVoice(ctx, now, pitchScale, 0.42, 0.45, 'happy');
      },
    });
  }

  /**
   * Plays a REAL recorded cozy cat purring sound when petting/touching Miyo.
   */
  public playMiyoPurr(durationSec = 2.4): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const safeDur = durationSec > 0.2 ? durationSec : 2.4;
    this.playRealCatBuffer('purr', {
      startOffsetSec: 0,
      volume: 1.28,
      playbackRate: 0.98 + Math.random() * 0.04,
      replacePurr: true,
      fallback: () => {
        const now = ctx.currentTime;
        this.synthesizeMeowVoice(ctx, now, 0.94, Math.min(0.4, safeDur * 0.2), 0.26, 'chirp');
      },
    });
  }

  /**
   * Plays a REAL recorded sympathetic/plaintive cat meow on incorrect answers.
   */
  public playMiyoSadMeow(startOffsetSec = 0): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    this.playRealCatBuffer('sad', {
      startOffsetSec,
      volume: 0.78,
      playbackRate: 0.96 + Math.random() * 0.05,
      fallback: () => {
        const now = ctx.currentTime + Math.max(0, startOffsetSec);
        this.synthesizeMeowVoice(ctx, now, 0.96, 0.5, 0.4, 'sad');
      },
    });
  }

  /**
   * Celebratory Miyo meow alias (used across exercises & MR stage).
   */
  public playMiyoPurrChime(): void {
    this.playMiyoMeow(0, 'happy');
  }

  /**
   * Crisp, realistic mechanical keyboard key click ("klavye tıkı") for UI & 3D VR button presses:
   * combines an ultra-short filtered tactile switch snap + damped keycap bottom-out thock.
   */
  public playKeyClick(pitchBias = 1.0): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    const toneScale = Math.max(0.78, Math.min(1.25, pitchBias)) * jitter;

    // 1. Crisp mechanical keycap switch snap (short bandpass white noise transient ~6ms)
    const snapSrc = ctx.createBufferSource();
    snapSrc.buffer = this.getBreathBuffer(ctx);
    const snapBP = ctx.createBiquadFilter();
    snapBP.type = 'bandpass';
    snapBP.frequency.setValueAtTime(3400 * toneScale, now);
    snapBP.Q.setValueAtTime(1.65, now);

    const snapHP = ctx.createBiquadFilter();
    snapHP.type = 'highpass';
    snapHP.frequency.setValueAtTime(1350, now);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.0001, now);
    snapGain.gain.linearRampToValueAtTime(0.28, now + 0.0012);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.011);

    snapSrc.connect(snapHP);
    snapHP.connect(snapBP);
    snapBP.connect(snapGain);
    snapGain.connect(this.compressor);
    snapSrc.start(now, Math.random() * 0.35, 0.02);

    // 2. Subtle tactile plastic keycap bottom-out "tok" (~16ms damped impulse)
    const thockOsc = ctx.createOscillator();
    const thockGain = ctx.createGain();
    thockOsc.type = 'triangle';
    thockOsc.frequency.setValueAtTime(320 * toneScale, now);
    thockOsc.frequency.exponentialRampToValueAtTime(115 * toneScale, now + 0.014);

    thockGain.gain.setValueAtTime(0.0001, now);
    thockGain.gain.linearRampToValueAtTime(0.14, now + 0.0015);
    thockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.019);

    thockOsc.connect(thockGain);
    thockGain.connect(this.compressor);
    thockOsc.start(now);
    thockOsc.stop(now + 0.024);
  }

  /**
   * Tactile keyboard-click feedback for 3D VR/MR spatial button & pad pokes.
   */
  public playSpatialPokeClick(pitchHz = 860): void {
    const bias = Math.max(0.84, Math.min(1.18, pitchHz / 920));
    this.playKeyClick(bias);
  }

  /**
   * Festive warm 3D firework pops & golden shimmer sparkles layered softly behind Miyo's meow.
   */
  public playFireworkCelebration(): void {
    const ctx = this.ensureContext();
    if (!this.compressor || this.muted) return;

    const now = ctx.currentTime;
    const noiseBuf = this.getBreathBuffer(ctx);

    // 5 staggered celebratory firework bursts starting immediately for instant impact
    const burstOffsets = [0.03, 0.19, 0.38, 0.58, 0.8];
    burstOffsets.forEach((offset, idx) => {
      const t = now + offset;

      // Punchy warm firework pop
      const popOsc = ctx.createOscillator();
      const popGain = ctx.createGain();
      popOsc.type = 'sine';
      popOsc.frequency.setValueAtTime(175 + idx * 26, t);
      popOsc.frequency.exponentialRampToValueAtTime(46, t + 0.15);
      popGain.gain.setValueAtTime(0.0001, t);
      popGain.gain.linearRampToValueAtTime(0.21, t + 0.007);
      popGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      popOsc.connect(popGain);
      popGain.connect(this.compressor!);
      popOsc.start(t);
      popOsc.stop(t + 0.2);

      // Filtered bright crackle/sparkle burst
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200 + idx * 520, t);
      bp.Q.setValueAtTime(1.25, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, t);
      nGain.gain.linearRampToValueAtTime(0.15, t + 0.014);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.compressor!);
      src.start(t);
      src.stop(t + 0.44);
    });

    // Radiant ascending golden celesta sparkle fanfare
    [72, 76, 79, 84, 88, 91, 96].forEach((midi, i) => {
      const t = now + 0.06 + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFrequency(midi), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.062, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      osc.connect(g);
      g.connect(this.compressor!);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }
}

export const pianoSynth = new PianoSynthEngine();
