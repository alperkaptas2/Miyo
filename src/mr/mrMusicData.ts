import { diatonicStepToMidi, ExerciseMode, LevelId, MiyoMood, QuestionKind } from '../types/music';

/**
 * Every exercise available inside the Quest 3S MR / VR Tabletop Conservatory:
 * - Levels 1..11 mirror the full MİYO curriculum (CurriculumRepository) and shared unlock progression
 * - 'free' is the open 3D staff sandbox where notes can be grabbed & dropped freely
 */
export type MRExerciseId = LevelId | 'free';

export interface MRExerciseMenuEntry {
  id: MRExerciseId;
  shortCode: string;
  label: string;
  subtitle: string;
  accentHex: string;
}

export const MR_EXERCISE_CATALOG: MRExerciseMenuEntry[] = [
  { id: 1, shortCode: '01', label: 'Nota Okuma', subtitle: 'Sol & Fa · A-D', accentHex: '#F59E0B' },
  { id: 2, shortCode: '02', label: 'Ritim & Ölçü', subtitle: 'Ölçü & Vuruş', accentHex: '#2DD4BF' },
  { id: 3, shortCode: '03', label: 'Konsonans', subtitle: 'Uyumlu / Uyumsuz', accentHex: '#F472B6' },
  { id: 4, shortCode: '04', label: 'Temel Aralık', subtitle: "2'li & 3'lü", accentHex: '#FBBF24' },
  { id: 5, shortCode: '05', label: "4'lü & 5'li", subtitle: 'T4 · Triton · T5', accentHex: '#34D399' },
  { id: 6, shortCode: '06', label: 'Geniş Aralık', subtitle: "6'lı · 7'li · 8'li", accentHex: '#38BDF8' },
  { id: 7, shortCode: '07', label: 'Çoklu Ses', subtitle: '3D Piyano', accentHex: '#818CF8' },
  { id: 8, shortCode: '08', label: 'Ezgi Diktesi', subtitle: 'Elle Dizeğe At', accentHex: '#FB923C' },
  { id: 9, shortCode: '09', label: 'Akorlar', subtitle: 'Kök & Çevrim', accentHex: '#C084FC' },
  { id: 10, shortCode: '10', label: 'Kadanslar', subtitle: 'I-IV-V-I', accentHex: '#F43F5E' },
  { id: 11, shortCode: '11', label: 'Dört Anahtar', subtitle: 'Sol·Alto·Tenor·Fa', accentHex: '#A78BFA' },
  { id: 'free', shortCode: '♪', label: 'Serbest Dizek', subtitle: 'Özgür Beste', accentHex: '#EAB308' },
];

export interface MRNotePaletteItem {
  id: string;
  diatonicStep: number; // E4 = 0, C4 = -2, D4 = -1, F4 = 1, G4 = 2, A4 = 3, B4 = 4, C5 = 5
  midi: number;
  shortName: string;
  fullName: string;
  accentHex: number;
}

/**
 * Natural diatonic steps from Do4 (-2) up to Do5 (5) for the 3D Grab-and-Drop Note Tray.
 */
export const MR_STAFF_STEPS: MRNotePaletteItem[] = [
  { id: 'c4', diatonicStep: -2, midi: diatonicStepToMidi(-2), shortName: 'Do', fullName: 'Do4', accentHex: 0xf59e0b },
  { id: 'd4', diatonicStep: -1, midi: diatonicStepToMidi(-1), shortName: 'Re', fullName: 'Re4', accentHex: 0xfbbf24 },
  { id: 'e4', diatonicStep: 0, midi: diatonicStepToMidi(0), shortName: 'Mi', fullName: 'Mi4', accentHex: 0x34d399 },
  { id: 'f4', diatonicStep: 1, midi: diatonicStepToMidi(1), shortName: 'Fa', fullName: 'Fa4', accentHex: 0x38bdf8 },
  { id: 'g4', diatonicStep: 2, midi: diatonicStepToMidi(2), shortName: 'Sol', fullName: 'Sol4', accentHex: 0x818cf8 },
  { id: 'a4', diatonicStep: 3, midi: diatonicStepToMidi(3), shortName: 'La', fullName: 'La4', accentHex: 0xc084fc },
  { id: 'b4', diatonicStep: 4, midi: diatonicStepToMidi(4), shortName: 'Si', fullName: 'Si4', accentHex: 0xf472b6 },
  { id: 'c5', diatonicStep: 5, midi: diatonicStepToMidi(5), shortName: 'Do5', fullName: 'Do5', accentHex: 0xf59e0b },
];

export const MR_MIN_STAFF_STEP = -2; // Do4 (ledger line below)
export const MR_MAX_STAFF_STEP = 10; // La5 (ledger line above)

export interface MRSceneStateSnapshot {
  exerciseId: MRExerciseId;
  mode: ExerciseMode;
  unlockedLevel: LevelId;
  questionKind?: QuestionKind;
  exerciseTitle: string;
  exerciseSubtitle: string;
  questionPrompt: string;
  miyoMood: MiyoMood;
  miyoSpeech: string;
  isAnchoredOnTable: boolean;
  isPlacementMode: boolean;
  isMenuOpen: boolean;
  isXRSessionActive: boolean;
  isXRSupported: boolean;
  handTrackingActive: boolean;
  solvedCount: number;
  streakCount: number;
  answeredCurrent: boolean;
  canSkipQuestion: boolean;
  canRetryQuestion: boolean;
  examQuestionNumber: number;
  examTotalQuestions: number;
  examCorrectCount: number;
  examFinished: boolean;
  examPassed: boolean | null;
  examNewlyUnlockedLevel: LevelId | null;
  rhythmPhase: 'idle' | 'countin' | 'recording';
  stageAtmosphere: 'concert' | 'passthrough';
}
