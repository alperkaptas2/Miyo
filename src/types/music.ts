import { getLanguage, Language } from '../i18n';

export type MiyoMood = 'idle' | 'talking' | 'happy' | 'hint';

export type AppTab = 'home' | 'exercise' | 'metronome' | 'piano' | 'mr' | 'stats';

export type ExerciseMode = 'practice' | 'exam';

export type LevelId =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18;

export const MAX_LEVEL_ID: LevelId = 18;

export type ClefType = 'treble' | 'alto' | 'tenor' | 'bass';

export function getClefDisplayName(clef: ClefType, lang: Language = getLanguage()): string {
  if (lang === 'en') {
    switch (clef) {
      case 'treble':
        return 'Treble Clef';
      case 'alto':
        return 'Alto Clef';
      case 'tenor':
        return 'Tenor Clef';
      case 'bass':
        return 'Bass Clef';
    }
  }
  switch (clef) {
    case 'treble':
      return 'Sol Anahtarı';
    case 'alto':
      return 'Alto Do Anahtarı';
    case 'tenor':
      return 'Tenor Do Anahtarı';
    case 'bass':
      return 'Fa Anahtarı';
  }
}

export type StaffAccidental = 'sharp' | 'flat' | 'natural' | null;

export type AbrsmGrade = 1 | 2 | 3 | 4 | 5;

export type QuestionKind =
  | 'note_reading'
  | 'consonance_dissonance'
  | 'interval'
  | 'multi_note'
  | 'chord'
  | 'cadence'
  | 'dictation'
  | 'rhythm'
  | 'time_signature'
  | 'key_signature'
  | 'scale'
  | 'dynamics_articulation'
  | 'progression'
  | 'abrsm_theory';

export type PlaybackStyle = 'melodic' | 'harmonic' | 'progression' | 'rhythm' | 'expressive';

export type SkillCategory =
  | 'note_reading'
  | 'multi_clef_reading'
  | 'consonance_dissonance'
  | 'basic_intervals'
  | 'perfect_intervals'
  | 'wide_intervals'
  | 'multi_note'
  | 'chords'
  | 'cadences'
  | 'dictation'
  | 'rhythm'
  | 'key_signatures'
  | 'scales'
  | 'modes'
  | 'dynamics_articulation'
  | 'bass_dictation'
  | 'four_note_chords'
  | 'harmonic_progressions';

export interface AnswerOption {
  id: string;
  label: string;
  sublabel?: string;
  /** Optional A / B / C / D choice marker */
  letter?: 'A' | 'B' | 'C' | 'D';
}

export interface SpelledStaffNote {
  midi: number;
  clef: ClefType;
  /** Diatonic step relative to bottom staff line (Treble: E4 = 0, Bass: G2 = 0) */
  diatonicStep: number;
  accidental: StaffAccidental;
  /** Solfège name without octave, e.g. 'Fa♯', 'Si♭', 'Mi♮', 'Sol' */
  solfege: string;
  /** Full conservatory display label, e.g. 'Fa♯4' or 'Si♭2' */
  fullName: string;
  octave: number;
}

export interface RhythmPatternData {
  id: string;
  name: string;
  timeSignature: '2/4' | '3/4' | '4/4';
  beatsPerMeasure: number;
  bpm: number;
  /** Target hit times in beat units starting at 0 (e.g., [0, 1, 1.5, 2, 3]) */
  hitBeats: number[];
  /** Notation tokens revealed after answer (e.g., ['♩', '♪', '♪', '♩', '♩']) */
  notationSymbols: string[];
  /** Turkish conservatory rhythmic syllable tip (e.g., 'Van - İz-mir - Van - Van') */
  syllableGuide: string;
  characterTip: string;
  /** Engraved staff notation groups for post-answer visual reveal */
  notationGroups?: RhythmMeasureGroup[];
}

export type RhythmNoteValue =
  | 'whole'
  | 'half'
  | 'dotted_half'
  | 'quarter'
  | 'dotted_quarter'
  | 'eighth'
  | 'dotted_eighth'
  | 'sixteenth'
  | 'quarter_rest';

export interface RhythmGroupItem {
  value: RhythmNoteValue;
  /** Exact sounding duration in quarter-note beats */
  beats: number;
}

export interface RhythmMeasureGroup {
  items: RhythmGroupItem[];
  /** Total beats occupied by this visual group */
  totalBeats: number;
  /** Draw conservatory triplet '3' bracket/numeral above group */
  triplet?: boolean;
  /** Short Turkish beat breakdown shown after answering (e.g., "1.5", "1 (Üçleme)") */
  breakdownLabel: string;
}

export interface TimeSignatureQuestionData {
  id: string;
  timeSignature: '2/4' | '3/4' | '4/4';
  beatsPerMeasure: 2 | 3 | 4;
  difficulty: 'easy' | 'medium' | 'hard';
  difficultyLabel: string;
  bpm: number;
  groups: RhythmMeasureGroup[];
  formulaText: string;
  mathProof: string;
  tip: string;
}

export interface EarQuestion {
  id: string;
  levelId: LevelId;
  kind: QuestionKind;
  category: SkillCategory;
  prompt: string;
  /** Primary notes for melodic/harmonic/dictation/note_reading questions (MIDI numbers) */
  notes: number[];
  /** Optional spelled staff notation for Note Reading (Sol, Alto Do, Tenor Do & Fa clefs + ♯/♭/♮ + ledger lines) */
  clef?: ClefType;
  /** Hides the clef name in the staff header until answered (used for clef recognition questions) */
  hideClefLabel?: boolean;
  spelledNote?: SpelledStaffNote;
  /** Optional array of accurately spelled staff notes (e.g., visual/revealed intervals on Treble or Bass stave) */
  spelledNotes?: SpelledStaffNote[];
  /** When true, question is answered visually from the stave without auto-playing audio */
  visualOnly?: boolean;
  /** Chord progression array for cadences */
  progression?: number[][];
  /** Roman numeral labels for cadences */
  progressionLabels?: string[];
  /** Rhythm pattern metadata for rhythm repetition */
  rhythm?: RhythmPatternData;
  /** Engraved rhythm measure data for time-signature identification (2/4, 3/4, 4/4) */
  timeSignatureData?: TimeSignatureQuestionData;
  /** Key signature visual data (0–7 sharps or flats) */
  keySignature?: {
    accidentals: 'sharp' | 'flat' | 'none';
    count: number;
    mode: 'major' | 'minor';
  };
  /** Expressive phrase events & marking metadata for Dynamics & Articulation */
  expressivePhrase?: {
    markingId: string;
    symbol: string;
    /** When true, question shows the engraved symbol on the staff and asks to identify it visually */
    visualOnly?: boolean;
    events: Array<{
      midi: number;
      delaySec: number;
      durationSec: number;
      velocity: number;
    }>;
  };
  defaultPlayback: PlaybackStyle;
  /** For multiple choice levels */
  options?: AnswerOption[];
  correctOptionId?: string;
  /** For multi-note identification or dictation slot count */
  targetNoteCount?: number;
  /** Reference pitch MIDI (e.g., C4 = 60 or A4 = 69) */
  referenceMidi?: number;
  /** Human-readable answer title shown in feedback */
  answerTitle: string;
  /** Short theory breakdown shown in feedback & Miyo's hint */
  theoryDetail: string;
  /** Friendly Turkish tip Miyo says when user misses */
  miyoHintText: string;
  /** Key/root display name in Turkish solfège */
  rootLabel: string;
  /** Sub-detail such as Sol Anahtarı / Fa Anahtarı / Melodik Çıkıcı / Armonik / 1. Çevrim */
  presentationBadge: string;
  /** Optional ABRSM Music Theory grade tag (Grade 1–5) */
  abrsmGrade?: AbrsmGrade;
  /** Optional ABRSM syllabus section badge */
  abrsmSection?: string;
  /** Optional exam statement (e.g., TRUE/FALSE quote or Music-in-Context prompt) */
  statementText?: string;
  /** Optional prominent musical symbol/formula displayed on theory cards */
  visualBadgeSymbol?: string;
}

export interface LevelDefinition {
  id: LevelId;
  abrsmGrade: AbrsmGrade;
  numberLabel: string;
  title: string;
  subtitle: string;
  category: SkillCategory;
  questionKind: QuestionKind;
  /** Immediately accessible without waiting for prior exam pass */
  alwaysUnlocked?: boolean;
  /** Featured in the Home Screen "Hızlı Atölyeler" quick-launch grid */
  quickWorkshop?: boolean;
  topics: string[];
  miyoIntroTitle: string;
  miyoIntroLines: string[];
  miyoFocusTip: string;
  examQuestionCount: number;
  examPassThreshold: number; // e.g., 0.8 (80%)
}

export interface LevelProgress {
  practicedCount: number;
  practiceCorrect: number;
  examAttempts: number;
  bestExamScore: number; // out of examQuestionCount
  examPassed: boolean;
}

export interface CategoryStats {
  attempts: number;
  correct: number;
}

export interface UserProgress {
  unlockedLevel: LevelId;
  totalAnswered: number;
  totalCorrect: number;
  currentStreakDays: number;
  lastActiveDate: string | null;
  bestAnswerStreak: number;
  levels: Record<LevelId, LevelProgress>;
  categories: Record<SkillCategory, CategoryStats>;
}

export interface ExamResultSummary {
  levelId: LevelId;
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  newlyUnlockedLevel: LevelId | null;
}

export interface StaffNotePosition {
  midi: number;
  /** Diatonic steps relative to bottom line (Treble: E4 = 0, Bass: G2 = 0) */
  diatonicStep: number;
  accidental: StaffAccidental;
  solfege: string;
  fullName: string;
}

export const SOLFEGE_SHARP = [
  'Do',
  'Do♯',
  'Re',
  'Re♯',
  'Mi',
  'Fa',
  'Fa♯',
  'Sol',
  'Sol♯',
  'La',
  'La♯',
  'Si',
] as const;

export const SOLFEGE_PREFERRED = [
  'Do',
  'Do♯',
  'Re',
  'Mi♭',
  'Mi',
  'Fa',
  'Fa♯',
  'Sol',
  'La♭',
  'La',
  'Si♭',
  'Si',
] as const;

export const NOTE_NAMES_PREFERRED_EN = [
  'C',
  'C♯',
  'D',
  'E♭',
  'E',
  'F',
  'F♯',
  'G',
  'A♭',
  'A',
  'B♭',
  'B',
] as const;

export const DIATONIC_SOLFEGE = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'] as const;
export const DIATONIC_NOTES_EN = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

export function getPreferredNoteNames(lang: Language = getLanguage()): readonly string[] {
  return lang === 'en' ? NOTE_NAMES_PREFERRED_EN : SOLFEGE_PREFERRED;
}

export function getDiatonicNoteNames(lang: Language = getLanguage()): readonly string[] {
  return lang === 'en' ? DIATONIC_NOTES_EN : DIATONIC_SOLFEGE;
}

export const BLACK_KEY_PCS = new Set([1, 3, 6, 8, 10]);

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

export function midiToSolfege(midi: number, includeOctave = true, lang: Language = getLanguage()): string {
  const pc = ((midi % 12) + 12) % 12;
  const name = getPreferredNoteNames(lang)[pc];
  return includeOctave ? `${name}${midiToOctave(midi)}` : name;
}

export function isBlackKey(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return BLACK_KEY_PCS.has(pc);
}

/**
 * Converts a diatonic staff step in any clef (Treble: E4=0, Alto: F3=0, Tenor: D3=0, Bass: G2=0)
 * plus optional accidental into its exact MIDI number.
 */
export function clefDiatonicStepToMidi(
  clef: ClefType,
  diatonicStep: number,
  accidental: 'natural' | 'sharp' | 'flat' = 'natural'
): number {
  const baseAbsolute =
    clef === 'treble' ? 30 : clef === 'alto' ? 24 : clef === 'tenor' ? 22 : 18;
  const absoluteDiatonic = baseAbsolute + diatonicStep;
  const octave = Math.floor(absoluteDiatonic / 7);
  const letterIdx = ((absoluteDiatonic % 7) + 7) % 7; // 0=C, 1=D, 2=E, 3=F, 4=G, 5=A, 6=B
  const naturalSemitones = [0, 2, 4, 5, 7, 9, 11][letterIdx];
  const shift = accidental === 'sharp' ? 1 : accidental === 'flat' ? -1 : 0;
  return (octave + 1) * 12 + naturalSemitones + shift;
}

/**
 * Converts a treble clef diatonic step (E4 = 0, C4 = -2, G4 = 2, ..., A5 = 10)
 * plus optional accidental into its exact MIDI number.
 */
export function diatonicStepToMidi(
  diatonicStep: number,
  accidental: 'natural' | 'sharp' | 'flat' = 'natural'
): number {
  return clefDiatonicStepToMidi('treble', diatonicStep, accidental);
}

/**
 * Maps any MIDI pitch to its diatonic step in the specified clef
 * (Treble: E4 = 0, Alto: F3 = 0, Tenor: D3 = 0, Bass: G2 = 0).
 */
export function midiToClefStaffPosition(
  midi: number,
  clef: ClefType = 'treble',
  lang: Language = getLanguage()
): StaffNotePosition {
  const pc = ((midi % 12) + 12) % 12;
  const octave = midiToOctave(midi);

  const pcMap: Array<{ diatonic: number; accidental: 'sharp' | 'flat' | null }> = [
    { diatonic: 0, accidental: null },    // C / Do
    { diatonic: 0, accidental: 'sharp' }, // C# / Do#
    { diatonic: 1, accidental: null },    // D / Re
    { diatonic: 2, accidental: 'flat' },  // Eb / Mib
    { diatonic: 2, accidental: null },    // E / Mi
    { diatonic: 3, accidental: null },    // F / Fa
    { diatonic: 3, accidental: 'sharp' }, // F# / Fa#
    { diatonic: 4, accidental: null },    // G / Sol
    { diatonic: 5, accidental: 'flat' },  // Ab / Lab
    { diatonic: 5, accidental: null },    // A / La
    { diatonic: 6, accidental: 'flat' },  // Bb / Sib
    { diatonic: 6, accidental: null },    // B / Si
  ];

  const baseAbsolute =
    clef === 'treble' ? 30 : clef === 'alto' ? 24 : clef === 'tenor' ? 22 : 18;
  const mapped = pcMap[pc];
  const absoluteDiatonic = octave * 7 + mapped.diatonic;
  const diatonicStep = absoluteDiatonic - baseAbsolute;
  const noteName = getPreferredNoteNames(lang)[pc];

  return {
    midi,
    diatonicStep,
    accidental: mapped.accidental,
    solfege: noteName,
    fullName: `${noteName}${octave}`,
  };
}

/**
 * Maps any MIDI pitch to its treble clef diatonic step where E4 (MIDI 64) = 0.
 * Line 1 = E4 (0), Line 2 = G4 (2), Line 3 = B4 (4), Line 4 = D5 (6), Line 5 = F5 (8).
 * Middle C (C4 = 60) = -2 (first ledger line below).
 */
export function midiToStaffPosition(midi: number, lang: Language = getLanguage()): StaffNotePosition {
  return midiToClefStaffPosition(midi, 'treble', lang);
}

/**
 * Builds an exact spelled staff note in Treble (Sol, bottom line E4 = abs 30),
 * Alto C-clef (Alto Do, bottom line F3 = abs 24, Line 3 = C4),
 * Tenor C-clef (Tenor Do, bottom line D3 = abs 22, Line 4 = C4),
 * or Bass (Fa, bottom line G2 = abs 18) clef with optional ♯ / ♭ / explicit ♮ accidental.
 */
export function buildSpelledStaffNote(
  clef: ClefType,
  diatonicStep: number,
  accidental: StaffAccidental = null,
  lang: Language = getLanguage()
): SpelledStaffNote {
  const baseAbsolute =
    clef === 'treble'
      ? 30 // E4 = 4*7 + 2 (Line 2 = G4 / Sol4)
      : clef === 'alto'
        ? 24 // F3 = 3*7 + 3 (Line 3 = C4 / Do4)
        : clef === 'tenor'
          ? 22 // D3 = 3*7 + 1 (Line 4 = C4 / Do4)
          : 18; // G2 = 2*7 + 4 (Line 4 = F3 / Fa3)
  const absoluteDiatonic = baseAbsolute + diatonicStep;
  const octave = Math.floor(absoluteDiatonic / 7);
  const letterIdx = ((absoluteDiatonic % 7) + 7) % 7; // 0=C/Do..6=B/Si
  const naturalSemitones = [0, 2, 4, 5, 7, 9, 11][letterIdx];
  const shift = accidental === 'sharp' ? 1 : accidental === 'flat' ? -1 : 0;
  const midi = (octave + 1) * 12 + naturalSemitones + shift;
  const baseName = getDiatonicNoteNames(lang)[letterIdx];
  const accSymbol = accidental === 'sharp' ? '♯' : accidental === 'flat' ? '♭' : '';
  const solfege = `${baseName}${accSymbol}`;

  return {
    midi,
    clef,
    diatonicStep,
    accidental,
    solfege,
    fullName: `${solfege}${octave}`,
    octave,
  };
}
