export type MiyoMood = 'idle' | 'talking' | 'happy' | 'hint';

export type AppTab = 'home' | 'exercise' | 'piano' | 'mr' | 'stats';

export type ExerciseMode = 'practice' | 'exam';

export type LevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type QuestionKind = 'interval' | 'multi_note' | 'chord' | 'cadence' | 'dictation' | 'rhythm';

export type PlaybackStyle = 'melodic' | 'harmonic' | 'progression' | 'rhythm';

export type SkillCategory =
  | 'basic_intervals'
  | 'perfect_intervals'
  | 'wide_intervals'
  | 'multi_note'
  | 'chords'
  | 'cadences'
  | 'dictation'
  | 'rhythm';

export interface AnswerOption {
  id: string;
  label: string;
  sublabel?: string;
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
}

export interface EarQuestion {
  id: string;
  levelId: LevelId;
  kind: QuestionKind;
  category: SkillCategory;
  prompt: string;
  /** Primary notes for melodic/harmonic/dictation questions (MIDI numbers) */
  notes: number[];
  /** Chord progression array for Level 5 cadences */
  progression?: number[][];
  /** Roman numeral labels for cadences */
  progressionLabels?: string[];
  /** Rhythm pattern metadata for Level 7 rhythm repetition */
  rhythm?: RhythmPatternData;
  defaultPlayback: PlaybackStyle;
  /** For multiple choice (Levels 1, 2, 4, 5) */
  options?: AnswerOption[];
  correctOptionId?: string;
  /** For Level 3 multi-note identification or Level 6 dictation slot count */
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
  /** Sub-detail such as Melodik Çıkıcı / Armonik / 1. Çevrim / 4/4 Tartım */
  presentationBadge: string;
}

export interface LevelDefinition {
  id: LevelId;
  numberLabel: string;
  title: string;
  subtitle: string;
  category: SkillCategory;
  questionKind: QuestionKind;
  /** Standalone studio tracks (Dictation & Rhythm) are immediately accessible for practice & exam */
  alwaysUnlocked?: boolean;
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
  /** Diatonic steps relative to E4 (bottom line of treble clef = 0) */
  diatonicStep: number;
  accidental: 'sharp' | 'flat' | null;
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

export const DIATONIC_SOLFEGE = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'] as const;

export const BLACK_KEY_PCS = new Set([1, 3, 6, 8, 10]);

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

export function midiToSolfege(midi: number, includeOctave = true): string {
  const pc = ((midi % 12) + 12) % 12;
  const name = SOLFEGE_PREFERRED[pc];
  return includeOctave ? `${name}${midiToOctave(midi)}` : name;
}

export function isBlackKey(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return BLACK_KEY_PCS.has(pc);
}

/**
 * Converts a treble clef diatonic step (E4 = 0, C4 = -2, G4 = 2, ..., A5 = 10)
 * plus optional accidental into its exact MIDI number.
 */
export function diatonicStepToMidi(
  diatonicStep: number,
  accidental: 'natural' | 'sharp' | 'flat' = 'natural'
): number {
  const absoluteDiatonic = 30 + diatonicStep; // E4 = 4*7 + 2 = 30
  const octave = Math.floor(absoluteDiatonic / 7);
  const letterIdx = ((absoluteDiatonic % 7) + 7) % 7; // 0=C, 1=D, 2=E, 3=F, 4=G, 5=A, 6=B
  const naturalSemitones = [0, 2, 4, 5, 7, 9, 11][letterIdx];
  const shift = accidental === 'sharp' ? 1 : accidental === 'flat' ? -1 : 0;
  return (octave + 1) * 12 + naturalSemitones + shift;
}

/**
 * Maps any MIDI pitch to its treble clef diatonic step where E4 (MIDI 64) = 0.
 * Line 1 = E4 (0), Line 2 = G4 (2), Line 3 = B4 (4), Line 4 = D5 (6), Line 5 = F5 (8).
 * Middle C (C4 = 60) = -2 (first ledger line below).
 */
export function midiToStaffPosition(midi: number): StaffNotePosition {
  const pc = ((midi % 12) + 12) % 12;
  const octave = midiToOctave(midi);

  const pcMap: Array<{ diatonic: number; accidental: 'sharp' | 'flat' | null }> = [
    { diatonic: 0, accidental: null },    // Do
    { diatonic: 0, accidental: 'sharp' }, // Do#
    { diatonic: 1, accidental: null },    // Re
    { diatonic: 2, accidental: 'flat' },  // Mib
    { diatonic: 2, accidental: null },    // Mi
    { diatonic: 3, accidental: null },    // Fa
    { diatonic: 3, accidental: 'sharp' }, // Fa#
    { diatonic: 4, accidental: null },    // Sol
    { diatonic: 5, accidental: 'flat' },  // Lab
    { diatonic: 5, accidental: null },    // La
    { diatonic: 6, accidental: 'flat' },  // Sib
    { diatonic: 6, accidental: null },    // Si
  ];

  const mapped = pcMap[pc];
  const absoluteDiatonic = octave * 7 + mapped.diatonic;
  const diatonicStep = absoluteDiatonic - 30;

  return {
    midi,
    diatonicStep,
    accidental: mapped.accidental,
    solfege: SOLFEGE_PREFERRED[pc],
    fullName: `${SOLFEGE_PREFERRED[pc]}${octave}`,
  };
}
