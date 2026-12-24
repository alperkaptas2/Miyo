import { getLanguage, Language } from '../i18n';
import {
  AnswerOption,
  ClefType,
  EarQuestion,
  getClefDisplayName,
  midiToSolfege,
} from '../types/music';

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ============================================================================
// LEVEL 12: KEY SIGNATURES & CIRCLE OF FIFTHS
// ============================================================================

export interface KeySignatureSpec {
  id: string;
  accidentals: 'sharp' | 'flat' | 'none';
  count: number;
  majorTr: string;
  majorEn: string;
  minorTr: string;
  minorEn: string;
  majorTonicMidi: number;
  minorTonicMidi: number;
  accidentalListTr: string;
  accidentalListEn: string;
}

export const KEY_SIGNATURE_LIBRARY: KeySignatureSpec[] = [
  {
    id: 'ks-0',
    accidentals: 'none',
    count: 0,
    majorTr: 'Do Majör',
    majorEn: 'C Major',
    minorTr: 'La Minör',
    minorEn: 'A Minor',
    majorTonicMidi: 60,
    minorTonicMidi: 57,
    accidentalListTr: 'Donanımsız (0 değiştirici)',
    accidentalListEn: 'No sharps or flats',
  },
  {
    id: 'ks-1s',
    accidentals: 'sharp',
    count: 1,
    majorTr: 'Sol Majör',
    majorEn: 'G Major',
    minorTr: 'Mi Minör',
    minorEn: 'E Minor',
    majorTonicMidi: 67,
    minorTonicMidi: 64,
    accidentalListTr: '1 Diyez (Fa♯)',
    accidentalListEn: '1 Sharp (F♯)',
  },
  {
    id: 'ks-2s',
    accidentals: 'sharp',
    count: 2,
    majorTr: 'Re Majör',
    majorEn: 'D Major',
    minorTr: 'Si Minör',
    minorEn: 'B Minor',
    majorTonicMidi: 62,
    minorTonicMidi: 59,
    accidentalListTr: '2 Diyez (Fa♯, Do♯)',
    accidentalListEn: '2 Sharps (F♯, C♯)',
  },
  {
    id: 'ks-3s',
    accidentals: 'sharp',
    count: 3,
    majorTr: 'La Majör',
    majorEn: 'A Major',
    minorTr: 'Fa♯ Minör',
    minorEn: 'F♯ Minor',
    majorTonicMidi: 69,
    minorTonicMidi: 66,
    accidentalListTr: '3 Diyez (Fa♯, Do♯, Sol♯)',
    accidentalListEn: '3 Sharps (F♯, C♯, G♯)',
  },
  {
    id: 'ks-4s',
    accidentals: 'sharp',
    count: 4,
    majorTr: 'Mi Majör',
    majorEn: 'E Major',
    minorTr: 'Do♯ Minör',
    minorEn: 'C♯ Minor',
    majorTonicMidi: 64,
    minorTonicMidi: 61,
    accidentalListTr: '4 Diyez (Fa♯, Do♯, Sol♯, Re♯)',
    accidentalListEn: '4 Sharps (F♯, C♯, G♯, D♯)',
  },
  {
    id: 'ks-5s',
    accidentals: 'sharp',
    count: 5,
    majorTr: 'Si Majör',
    majorEn: 'B Major',
    minorTr: 'Sol♯ Minör',
    minorEn: 'G♯ Minor',
    majorTonicMidi: 71,
    minorTonicMidi: 68,
    accidentalListTr: '5 Diyez (Fa♯, Do♯, Sol♯, Re♯, La♯)',
    accidentalListEn: '5 Sharps (F♯, C♯, G♯, D♯, A♯)',
  },
  {
    id: 'ks-6s',
    accidentals: 'sharp',
    count: 6,
    majorTr: 'Fa♯ Majör',
    majorEn: 'F♯ Major',
    minorTr: 'Re♯ Minör',
    minorEn: 'D♯ Minor',
    majorTonicMidi: 66,
    minorTonicMidi: 63,
    accidentalListTr: '6 Diyez (Fa♯–Mi♯)',
    accidentalListEn: '6 Sharps (F♯–E♯)',
  },
  {
    id: 'ks-7s',
    accidentals: 'sharp',
    count: 7,
    majorTr: 'Do♯ Majör',
    majorEn: 'C♯ Major',
    minorTr: 'La♯ Minör',
    minorEn: 'A♯ Minor',
    majorTonicMidi: 61,
    minorTonicMidi: 58,
    accidentalListTr: '7 Diyez (Fa♯–Si♯)',
    accidentalListEn: '7 Sharps (F♯–B♯)',
  },
  {
    id: 'ks-1f',
    accidentals: 'flat',
    count: 1,
    majorTr: 'Fa Majör',
    majorEn: 'F Major',
    minorTr: 'Re Minör',
    minorEn: 'D Minor',
    majorTonicMidi: 65,
    minorTonicMidi: 62,
    accidentalListTr: '1 Bemol (Si♭)',
    accidentalListEn: '1 Flat (B♭)',
  },
  {
    id: 'ks-2f',
    accidentals: 'flat',
    count: 2,
    majorTr: 'Si♭ Majör',
    majorEn: 'B♭ Major',
    minorTr: 'Sol Minör',
    minorEn: 'G Minor',
    majorTonicMidi: 70,
    minorTonicMidi: 67,
    accidentalListTr: '2 Bemol (Si♭, Mi♭)',
    accidentalListEn: '2 Flats (B♭, E♭)',
  },
  {
    id: 'ks-3f',
    accidentals: 'flat',
    count: 3,
    majorTr: 'Mi♭ Majör',
    majorEn: 'E♭ Major',
    minorTr: 'Do Minör',
    minorEn: 'C Minor',
    majorTonicMidi: 63,
    minorTonicMidi: 60,
    accidentalListTr: '3 Bemol (Si♭, Mi♭, La♭)',
    accidentalListEn: '3 Flats (B♭, E♭, A♭)',
  },
  {
    id: 'ks-4f',
    accidentals: 'flat',
    count: 4,
    majorTr: 'La♭ Majör',
    majorEn: 'A♭ Major',
    minorTr: 'Fa Minör',
    minorEn: 'F Minor',
    majorTonicMidi: 68,
    minorTonicMidi: 65,
    accidentalListTr: '4 Bemol (Si♭, Mi♭, La♭, Re♭)',
    accidentalListEn: '4 Flats (B♭, E♭, A♭, D♭)',
  },
  {
    id: 'ks-5f',
    accidentals: 'flat',
    count: 5,
    majorTr: 'Re♭ Majör',
    majorEn: 'D♭ Major',
    minorTr: 'Si♭ Minör',
    minorEn: 'B♭ Minor',
    majorTonicMidi: 61,
    minorTonicMidi: 58,
    accidentalListTr: '5 Bemol (Si♭, Mi♭, La♭, Re♭, Sol♭)',
    accidentalListEn: '5 Flats (B♭, E♭, A♭, D♭, G♭)',
  },
  {
    id: 'ks-6f',
    accidentals: 'flat',
    count: 6,
    majorTr: 'Sol♭ Majör',
    majorEn: 'G♭ Major',
    minorTr: 'Mi♭ Minör',
    minorEn: 'E♭ Minor',
    majorTonicMidi: 66,
    minorTonicMidi: 63,
    accidentalListTr: '6 Bemol (Si♭–Do♭)',
    accidentalListEn: '6 Flats (B♭–C♭)',
  },
  {
    id: 'ks-7f',
    accidentals: 'flat',
    count: 7,
    majorTr: 'Do♭ Majör',
    majorEn: 'C♭ Major',
    minorTr: 'La♭ Minör',
    minorEn: 'A♭ Minor',
    majorTonicMidi: 59,
    minorTonicMidi: 56,
    accidentalListTr: '7 Bemol (Si♭–Fa♭)',
    accidentalListEn: '7 Flats (B♭–F♭)',
  },
];

export function generateKeySignatureQuestion(
  questionIndex = 0,
  previousAnswerId?: string,
  lang: Language = getLanguage()
): EarQuestion {
  const en = lang === 'en';

  // Progressive 4-tier difficulty (Kolay -> Orta -> İleri -> Usta)
  // Designed for both the 20-question exam (0..19) and extended practice (20+)
  let tier: 'easy' | 'medium' | 'advanced' | 'master';
  let minCount: number;
  let maxCount: number;
  let mode: 'major' | 'minor';
  let trebleProbability: number;
  let distractorMinCount: number;
  let distractorMaxCount: number;

  if (questionIndex <= 4) {
    tier = 'easy';
    if (questionIndex === 0) {
      minCount = 0;
      maxCount = 1;
      mode = 'major';
    } else if (questionIndex === 1) {
      minCount = 1;
      maxCount = 2;
      mode = 'major';
    } else if (questionIndex === 2) {
      minCount = 0;
      maxCount = 2;
      mode = 'major';
    } else if (questionIndex === 3) {
      minCount = 0;
      maxCount = 1;
      mode = 'minor';
    } else {
      minCount = 1;
      maxCount = 2;
      mode = 'minor';
    }
    trebleProbability = 1.0; // Start on Treble clef for easy reading
    distractorMinCount = 0;
    distractorMaxCount = 3;
  } else if (questionIndex <= 9) {
    tier = 'medium';
    minCount = 2;
    maxCount = questionIndex <= 7 ? 3 : 4;
    mode = questionIndex % 2 === 1 ? 'major' : 'minor';
    trebleProbability = 0.7; // Gently introduce Bass clef
    distractorMinCount = 1;
    distractorMaxCount = 5;
  } else if (questionIndex <= 14) {
    tier = 'advanced';
    minCount = questionIndex <= 12 ? 3 : 4;
    maxCount = 5;
    mode = questionIndex % 2 === 0 ? 'major' : 'minor';
    trebleProbability = 0.55;
    distractorMinCount = 2;
    distractorMaxCount = 6;
  } else if (questionIndex <= 19) {
    tier = 'master';
    minCount = questionIndex <= 16 ? 5 : 6;
    maxCount = questionIndex <= 16 ? 6 : 7;
    mode = questionIndex % 2 === 1 ? 'major' : 'minor';
    trebleProbability = 0.5;
    distractorMinCount = 4;
    distractorMaxCount = 7;
  } else {
    tier = 'master';
    minCount = 3;
    maxCount = 7;
    mode = questionIndex % 2 === 0 ? 'major' : 'minor';
    trebleProbability = 0.5;
    distractorMinCount = 2;
    distractorMaxCount = 7;
  }

  const clef: ClefType = Math.random() < trebleProbability ? 'treble' : 'bass';
  const prevSpecId = previousAnswerId?.replace(/-(major|minor)$/, '');

  const tierPool = KEY_SIGNATURE_LIBRARY.filter(
    (k) => k.count >= minCount && k.count <= maxCount
  );
  const nonRepeatingPool = prevSpecId
    ? tierPool.filter((k) => k.id !== prevSpecId)
    : tierPool;
  const spec = pickRandom(
    nonRepeatingPool.length > 0
      ? nonRepeatingPool
      : tierPool.length > 0
        ? tierPool
        : KEY_SIGNATURE_LIBRARY
  );

  // Pick 3 smart, tier-appropriate distractors from neighboring accidental counts & opposite side
  const distractorScope = KEY_SIGNATURE_LIBRARY.filter(
    (k) => k.id !== spec.id && k.count >= distractorMinCount && k.count <= distractorMaxCount
  );
  const sameSideNeighbors = distractorScope.filter(
    (k) => k.accidentals === spec.accidentals && Math.abs(k.count - spec.count) <= 2
  );
  const oppositeSameCount = distractorScope.filter((k) => k.count === spec.count);
  const distractorCandidates = [
    ...shuffleArray(oppositeSameCount),
    ...shuffleArray(sameSideNeighbors),
    ...shuffleArray(distractorScope),
    ...shuffleArray(KEY_SIGNATURE_LIBRARY.filter((k) => k.id !== spec.id)),
  ];

  const distractors: KeySignatureSpec[] = [];
  for (const cand of distractorCandidates) {
    if (cand.id === spec.id || distractors.some((d) => d.id === cand.id)) continue;
    distractors.push(cand);
    if (distractors.length >= 3) break;
  }

  const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  const allChoices = shuffleArray([spec, ...distractors]);

  const getModeName = (k: KeySignatureSpec, m: 'major' | 'minor') =>
    m === 'major' ? (en ? k.majorEn : k.majorTr) : en ? k.minorEn : k.minorTr;

  const options: AnswerOption[] = allChoices.map((k, idx) => ({
    id: `${k.id}-${mode}`,
    label: getModeName(k, mode),
    sublabel:
      mode === 'major'
        ? en
          ? 'Major key'
          : 'Majör ton'
        : en
          ? 'Relative minor'
          : 'İlgili minör',
    letter: letters[idx],
  }));

  const answerTitle = getModeName(spec, mode);
  const pairTitle = `${getModeName(spec, 'major')} / ${getModeName(spec, 'minor')}`;
  const accList = en ? spec.accidentalListEn : spec.accidentalListTr;
  const tonic = mode === 'major' ? spec.majorTonicMidi : spec.minorTonicMidi;
  const triad = mode === 'major' ? [tonic, tonic + 4, tonic + 7] : [tonic, tonic + 3, tonic + 7];
  const ruleTip =
    spec.count === 0
      ? en
        ? 'No sharps or flats always means C Major / A Minor.'
        : 'Hiç diyez veya bemol yoksa ton Do Majör / La Minör’dür.'
      : spec.accidentals === 'sharp'
        ? en
          ? 'For sharps, go up a semitone from the last sharp to find the Major tonic (and down a minor 3rd for the relative minor).'
          : 'Diyezli donanımlarda son diyezin yarım ses üstü Majör tonu, onun 1.5 ses altı ise ilgili Minör tonu verir.'
        : en
          ? 'For flats, the second-to-last flat is the Major tonic (1 flat = F Major / D Minor).'
          : 'Bemollü donanımlarda sondan bir önceki bemol Majör tonu verir (1 bemol = Fa Majör / Re Minör).';

  const clefName = getClefDisplayName(clef, lang);
  const tierLabel =
    tier === 'easy'
      ? en
        ? 'Easy'
        : 'Kolay'
      : tier === 'medium'
        ? en
          ? 'Medium'
          : 'Orta'
        : tier === 'advanced'
          ? en
            ? 'Advanced'
            : 'İleri'
          : en
            ? 'Master'
            : 'Usta';

  return {
    id: `q-l7-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    levelId: 7,
    kind: 'key_signature',
    category: 'key_signatures',
    prompt:
      mode === 'major'
        ? en
          ? 'Which Major key matches this key signature?'
          : 'Bu donanım hangi Majör tona aittir?'
        : en
          ? 'Which Minor key matches this key signature?'
          : 'Bu donanım hangi Minör (ilgili minör) tona aittir?',
    notes: triad,
    clef,
    keySignature: {
      accidentals: spec.accidentals,
      count: spec.count,
      mode,
    },
    defaultPlayback: 'melodic',
    options,
    correctOptionId: `${spec.id}-${mode}`,
    answerTitle,
    theoryDetail: `${accList} · ${pairTitle}`,
    miyoHintText: en
      ? `${accList} belongs to ${pairTitle}. ${ruleTip}`
      : `${accList} donanımı ${pairTitle} tonlarına aittir. ${ruleTip}`,
    rootLabel: answerTitle,
    presentationBadge: `${tierLabel} · ${clefName} · ${mode === 'major' ? (en ? 'Major' : 'Majör') : en ? 'Minor' : 'Minör'}`,
  };
}

// ============================================================================
// LEVEL 8: SCALES (GAMLAR) & LEVEL 9: MODES (KİLİSE MODLARI)
// ============================================================================

export interface ScaleSpec {
  id: string;
  group: 'scale' | 'mode';
  family: 'major' | 'minor' | 'modal';
  intervals: number[];
  labelTr: string;
  labelEn: string;
  formula: string;
  tipTr: string;
  tipEn: string;
}

export const PURE_SCALE_LIBRARY: ScaleSpec[] = [
  {
    id: 'major',
    group: 'scale',
    family: 'major',
    intervals: [0, 2, 4, 5, 7, 9, 11, 12],
    labelTr: 'Majör Gam',
    labelEn: 'Major Scale',
    formula: 'T–T–Y–T–T–T–Y',
    tipTr: 'Parlak, dengeli ve doğal yeden sesli (7→8) klasik Majör dizi.',
    tipEn: 'Bright, balanced major scale with a natural leading note (7→8).',
  },
  {
    id: 'natural_minor',
    group: 'scale',
    family: 'minor',
    intervals: [0, 2, 3, 5, 7, 8, 10, 12],
    labelTr: 'Doğal Minör Gamı',
    labelEn: 'Natural Minor Scale',
    formula: '1 · 2 · ♭3 · 4 · 5 · ♭6 · ♭7',
    tipTr: 'Yumuşak, hüzünlü ve pesleşmiş 7. dereceyle (yeden sessiz) ilerler.',
    tipEn: 'Soft, reflective minor with a lowered 6th and lowered 7th (no raised leading note).',
  },
  {
    id: 'harmonic_minor',
    group: 'scale',
    family: 'minor',
    intervals: [0, 2, 3, 5, 7, 8, 11, 12],
    labelTr: 'Armonik Minör Gamı',
    labelEn: 'Harmonic Minor Scale',
    formula: '1 · 2 · ♭3 · 4 · 5 · ♭6 · ♮7',
    tipTr: '♭6 ile ♮7 arasındaki 1.5 tonluk (Artık 2’li) dramatik ve egzotik sıçramayı duy.',
    tipEn: 'Listen for the unmistakable augmented 2nd leap between ♭6 and raised ♮7.',
  },
  {
    id: 'melodic_minor',
    group: 'scale',
    family: 'minor',
    intervals: [0, 2, 3, 5, 7, 9, 11, 12],
    labelTr: 'Melodik Minör (Çıkıcı)',
    labelEn: 'Melodic Minor (Ascending)',
    formula: '1 · 2 · ♭3 · 4 · 5 · ♮6 · ♮7',
    tipTr: 'İlk 5 ses minör, üst yarı (6–7–8) ise Majör gibi pürüzsüz ve aydınlık yükselir.',
    tipEn: 'Starts minor (♭3) then rises smoothly like a Major scale on top (♮6, ♮7).',
  },
  {
    id: 'pentatonic_maj',
    group: 'scale',
    family: 'modal',
    intervals: [0, 2, 4, 7, 9, 12],
    labelTr: 'Majör Pentatonik Gam',
    labelEn: 'Major Pentatonic Scale',
    formula: '1 · 2 · 3 · 5 · 6 · 8 (5 Ses)',
    tipTr: 'Yarım ses barındırmayan 5 sesli açık, şarkısal ve ferah Majör dizi.',
    tipEn: 'Open 5-note major scale with no semitones — airy, folklike, and lyrical.',
  },
  {
    id: 'pentatonic_min',
    group: 'scale',
    family: 'modal',
    intervals: [0, 3, 5, 7, 10, 12],
    labelTr: 'Minör Pentatonik Gam',
    labelEn: 'Minor Pentatonic Scale',
    formula: '1 · ♭3 · 4 · 5 · ♭7 · 8 (5 Ses)',
    tipTr: 'Başlangıçtaki Küçük 3’lü atlayışıyla blues, rock ve halk ezgilerinin 5 sesli minör rengini taşır.',
    tipEn: 'Opens with a minor 3rd leap — the classic 5-note minor blues and folk scale.',
  },
  {
    id: 'whole_tone',
    group: 'scale',
    family: 'modal',
    intervals: [0, 2, 4, 6, 8, 10, 12],
    labelTr: 'Tam Ton Gamı',
    labelEn: 'Whole-Tone Scale',
    formula: 'T–T–T–T–T–T (6 Eşit Adım)',
    tipTr: 'Her adım tam sestir; empresyonist, puslu ve yerçekimsiz bir his yaratır.',
    tipEn: 'Built purely of tones — dreamy, floating, and impressionistic.',
  },
];

export const MODE_LIBRARY: ScaleSpec[] = [
  {
    id: 'ionian',
    group: 'mode',
    family: 'major',
    intervals: [0, 2, 4, 5, 7, 9, 11, 12],
    labelTr: 'Ionian Modu',
    labelEn: 'Ionian Mode',
    formula: '1 · 2 · 3 · 4 · 5 · 6 · 7',
    tipTr: 'Majör gam ile aynı yapıdadır; 4. derece tam ve 7. derece yeden ses olarak parlak tınlar.',
    tipEn: 'Identical to the Major scale — bright, stable, with a natural 4th and leading 7th.',
  },
  {
    id: 'dorian',
    group: 'mode',
    family: 'minor',
    intervals: [0, 2, 3, 5, 7, 9, 10, 12],
    labelTr: 'Dorian Modu',
    labelEn: 'Dorian Mode',
    formula: '1 · 2 · ♭3 · 4 · 5 · ♮6 · ♭7',
    tipTr: 'Minör karakterli ama parlak Büyük 6’lı (♮6) rengiyle caz ve halk ezgilerini andırır.',
    tipEn: 'A minor mode brightened by its signature raised natural 6th (♮6).',
  },
  {
    id: 'phrygian',
    group: 'mode',
    family: 'minor',
    intervals: [0, 1, 3, 5, 7, 8, 10, 12],
    labelTr: 'Phrygian Modu',
    labelEn: 'Phrygian Mode',
    formula: '1 · ♭2 · ♭3 · 4 · 5 · ♭6 · ♭7',
    tipTr: 'Hemen ilk adımda yarım ton (♭2) ile başlayan flamenko ve Akdeniz rengi taşır.',
    tipEn: 'Opens immediately with a dramatic semitone (♭2), evoking Spanish/Mediterranean colour.',
  },
  {
    id: 'lydian',
    group: 'mode',
    family: 'major',
    intervals: [0, 2, 4, 6, 7, 9, 11, 12],
    labelTr: 'Lydian Modu',
    labelEn: 'Lydian Mode',
    formula: '1 · 2 · 3 · ♯4 · 5 · 6 · 7',
    tipTr: 'Majör diziye eklenen tizleşmiş 4. derece (♯4) rüyamsı ve sinematik bir parlaklık verir.',
    tipEn: 'Like Major but with a dreamy, floating raised 4th (♯4) used in film scores.',
  },
  {
    id: 'mixolydian',
    group: 'mode',
    family: 'major',
    intervals: [0, 2, 4, 5, 7, 9, 10, 12],
    labelTr: 'Mixolydian Modu',
    labelEn: 'Mixolydian Mode',
    formula: '1 · 2 · 3 · 4 · 5 · 6 · ♭7',
    tipTr: 'Majör gibi başlar ama 7. derece pes (♭7) olduğu için blues ve dominant tınısı verir.',
    tipEn: 'Major colour with a relaxed lowered 7th (♭7) giving a warm dominant/blues feel.',
  },
  {
    id: 'aeolian',
    group: 'mode',
    family: 'minor',
    intervals: [0, 2, 3, 5, 7, 8, 10, 12],
    labelTr: 'Aeolian Modu',
    labelEn: 'Aeolian Mode',
    formula: '1 · 2 · ♭3 · 4 · 5 · ♭6 · ♭7',
    tipTr: 'Doğal Minör ile aynıdır; ♭3, ♭6 ve ♭7 dereceleriyle dingin ve hüzünlü tınlar.',
    tipEn: 'Identical to Natural Minor — warm, reflective, with lowered 3rd, 6th, and 7th.',
  },
  {
    id: 'locrian',
    group: 'mode',
    family: 'minor',
    intervals: [0, 1, 3, 5, 6, 8, 10, 12],
    labelTr: 'Locrian Modu',
    labelEn: 'Locrian Mode',
    formula: '1 · ♭2 · ♭3 · 4 · ♭5 · ♭6 · ♭7',
    tipTr: 'Hem ilk adımda yarım ton (♭2) hem de Eksik 5’li (♭5) taşıdığı için en karanlık ve gergin moddur.',
    tipEn: 'The darkest, most unstable mode — combining both a lowered ♭2 and diminished ♭5.',
  },
];

export const SCALE_LIBRARY: ScaleSpec[] = [...PURE_SCALE_LIBRARY, ...MODE_LIBRARY];

function localizeScaleFormula(spec: ScaleSpec, lang: Language): string {
  if (lang !== 'en') return spec.formula;
  if (spec.id === 'major') return 'T–T–S–T–T–T–S';
  if (spec.id === 'pentatonic_maj') return '1 · 2 · 3 · 5 · 6 · 8 (5 Notes)';
  if (spec.id === 'pentatonic_min') return '1 · ♭3 · 4 · 5 · ♭7 · 8 (5 Notes)';
  if (spec.id === 'whole_tone') return 'T–T–T–T–T–T (6 Tones)';
  return spec.formula;
}

export function getScaleLibrary(lang: Language = getLanguage()) {
  const en = lang === 'en';
  return SCALE_LIBRARY.map((s) => ({
    ...s,
    formula: localizeScaleFormula(s, lang),
    label: en ? s.labelEn : s.labelTr,
    tip: en ? s.tipEn : s.tipTr,
  }));
}

function buildScaleOrModeQuestion(
  group: 'scale' | 'mode',
  previousAnswerId?: string,
  lang: Language = getLanguage()
): EarQuestion {
  const en = lang === 'en';
  const rawLib = group === 'scale' ? PURE_SCALE_LIBRARY : MODE_LIBRARY;
  const lib = rawLib.map((s) => ({
    ...s,
    formula: localizeScaleFormula(s, lang),
    label: en ? s.labelEn : s.labelTr,
    tip: en ? s.tipEn : s.tipTr,
  }));

  const filtered = previousAnswerId ? lib.filter((s) => s.id !== previousAnswerId) : lib;
  const spec = pickRandom(filtered.length > 0 ? filtered : lib);

  // Keep scale/mode inside C4..G5 so it sits cleanly on the treble staff
  const rootMidi = randomInt(60, 67);
  const notes = spec.intervals.map((iv) => rootMidi + iv);
  const rootName = midiToSolfege(rootMidi, false, lang);

  // Pick 3 musically relevant distractors (prioritize same family so ear training is meaningful)
  const sameFamily = shuffleArray(lib.filter((s) => s.id !== spec.id && s.family === spec.family));
  const others = shuffleArray(lib.filter((s) => s.id !== spec.id && s.family !== spec.family));
  const distractors = [...sameFamily, ...others].slice(0, 3);

  const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  const allChoices = shuffleArray([spec, ...distractors]);
  const options: AnswerOption[] = allChoices.map((item, idx) => ({
    id: item.id,
    label: item.label,
    sublabel: item.formula,
    letter: letters[idx],
  }));

  const noteStr = notes.map((n) => midiToSolfege(n, false, lang)).join(' – ');
  const isMode = group === 'mode';

  return {
    id: `q-l${isMode ? 9 : 8}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    levelId: isMode ? 9 : 8,
    kind: 'scale',
    category: isMode ? 'modes' : 'scales',
    prompt: isMode
      ? en
        ? 'Identify the church mode you hear'
        : 'Duyduğun kilise modunu seç'
      : en
        ? 'Identify the scale you hear'
        : 'Duyduğun gamı seç',
    notes,
    clef: 'treble',
    defaultPlayback: 'melodic',
    options,
    correctOptionId: spec.id,
    answerTitle: `${rootName} ${spec.label}`,
    theoryDetail: `${spec.formula} · ${noteStr}`,
    miyoHintText: isMode
      ? en
        ? `That was ${rootName} ${spec.label} (${spec.formula}). ${spec.tip}`
        : `Bu mod ${rootName} ${spec.label} (${spec.formula}) idi. ${spec.tip}`
      : en
        ? `That was ${rootName} ${spec.label} (${spec.formula}). ${spec.tip}`
        : `Bu gam ${rootName} ${spec.label} (${spec.formula}) idi. ${spec.tip}`,
    rootLabel: rootName,
    presentationBadge: isMode
      ? en
        ? `Root: ${rootName} · Church Mode`
        : `Kök: ${rootName} · Kilise Modu`
      : en
        ? `Root: ${rootName} · Ascending Scale`
        : `Kök: ${rootName} · Çıkıcı Gam`,
  };
}

export function generateScaleQuestion(
  previousAnswerId?: string,
  lang: Language = getLanguage()
): EarQuestion {
  return buildScaleOrModeQuestion('scale', previousAnswerId, lang);
}

export function generateModeQuestion(
  previousAnswerId?: string,
  lang: Language = getLanguage()
): EarQuestion {
  return buildScaleOrModeQuestion('mode', previousAnswerId, lang);
}

// ============================================================================
// LEVEL 14: DYNAMICS, ARTICULATION & MUSICAL MARKINGS
// ============================================================================

export interface ExpressiveMarkingSpec {
  id: string;
  symbol: string;
  labelTr: string;
  labelEn: string;
  sublabelTr: string;
  sublabelEn: string;
  tipTr: string;
  tipEn: string;
  buildEvents: (rootMidi: number) => Array<{
    midi: number;
    delaySec: number;
    durationSec: number;
    velocity: number;
  }>;
}

export const DYNAMICS_ARTICULATION_LIBRARY: ExpressiveMarkingSpec[] = [
  {
    id: 'staccato',
    symbol: '•',
    labelTr: 'Staccato',
    labelEn: 'Staccato',
    sublabelTr: 'Ayrık, kısa çalım (detached)',
    sublabelEn: 'Detached, short notes',
    tipTr: 'Notalar birbirinden ayrık, kısa ve hafif sıçrayarak çalınır (nota başının altında/üstünde nokta).',
    tipEn: 'Notes are played detached and short (a dot above or below the notehead).',
    buildEvents: (root) =>
      [0, 2, 4, 5, 7, 4].map((iv, i) => ({
        midi: root + iv,
        delaySec: i * 0.34,
        durationSec: 0.085,
        velocity: 0.72,
      })),
  },
  {
    id: 'legato',
    symbol: '⌒',
    labelTr: 'Legato',
    labelEn: 'Legato',
    sublabelTr: 'Bağlı ve akıcı çalım',
    sublabelEn: 'Smooth, connected phrasing',
    tipTr: 'Notalar hiç boşluk bırakmadan yumuşakça birbirine bağlanır (uzun bağ çizgisi).',
    tipEn: 'Notes flow seamlessly into each other without gaps (curved slur line).',
    buildEvents: (root) =>
      [0, 2, 4, 5, 7, 4].map((iv, i) => ({
        midi: root + iv,
        delaySec: i * 0.38,
        durationSec: 0.72,
        velocity: 0.64,
      })),
  },
  {
    id: 'crescendo',
    symbol: '<',
    labelTr: 'Crescendo (cresc.)',
    labelEn: 'Crescendo (cresc.)',
    sublabelTr: 'Giderek güçlenerek',
    sublabelEn: 'Gradually louder',
    tipTr: 'Cümle hafif başlar ve her notada ses şiddeti düzenli olarak artar (< işareti).',
    tipEn: 'The phrase starts softly and steadily grows louder toward the end (< hairpin).',
    buildEvents: (root) => {
      const vels = [0.16, 0.25, 0.38, 0.56, 0.76, 0.96];
      return [0, 2, 4, 5, 7, 9].map((iv, i) => ({
        midi: root + iv,
        delaySec: i * 0.34,
        durationSec: 0.44,
        velocity: vels[i],
      }));
    },
  },
  {
    id: 'diminuendo',
    symbol: '>',
    labelTr: 'Diminuendo (dim.)',
    labelEn: 'Diminuendo (dim.)',
    sublabelTr: 'Giderek hafifleyerek',
    sublabelEn: 'Gradually softer',
    tipTr: 'Cümle güçlü başlar ve sona doğru adım adım yumuşayıp sönümlenir (> işareti).',
    tipEn: 'The phrase opens boldly and gradually fades softer (> hairpin).',
    buildEvents: (root) => {
      const vels = [0.96, 0.76, 0.56, 0.38, 0.24, 0.14];
      return [9, 7, 5, 4, 2, 0].map((iv, i) => ({
        midi: root + iv,
        delaySec: i * 0.34,
        durationSec: 0.44,
        velocity: vels[i],
      }));
    },
  },
  {
    id: 'accent',
    symbol: '>',
    labelTr: 'Aksan (> · Vurgu)',
    labelEn: 'Accent (> · Emphasis)',
    sublabelTr: 'Tek notada belirgin vurgu',
    sublabelEn: 'Clear emphasis on a note',
    tipTr: 'Nota başının üstüne veya altına konulan “>” aksan işareti, o notanın belirgin vurguyla çalınmasını ister (sf = ani ve zorlayıcı vurgu).',
    tipEn: 'An accent mark (“>”) above or below a notehead gives that note clear emphasis (distinct from sf, meaning forced, accented).',
    buildEvents: (root) => {
      const vels = [0.34, 0.34, 0.98, 0.34, 0.34];
      return [0, 2, 7, 4, 0].map((iv, i) => ({
        midi: root + iv,
        delaySec: i * 0.36,
        durationSec: i === 2 ? 0.52 : 0.34,
        velocity: vels[i],
      }));
    },
  },
  {
    id: 'piano',
    symbol: 'p',
    labelTr: 'Piano',
    labelEn: 'Piano',
    sublabelTr: 'Hafif ve yumuşak',
    sublabelEn: 'Soft and gentle',
    tipTr: 'Tüm cümle baştan sona sakin, fısıltılı ve düşük şiddette (p) çalınır.',
    tipEn: 'The entire phrase stays quiet, delicate, and hushed from start to finish (p).',
    buildEvents: (root) =>
      [0, 4, 7, 4, 0].map((iv, i) => ({
        midi: root + iv,
        delaySec: i * 0.38,
        durationSec: 0.52,
        velocity: 0.18,
      })),
  },
  {
    id: 'forte',
    symbol: 'f',
    labelTr: 'Forte',
    labelEn: 'Forte',
    sublabelTr: 'Güçlü ve gür',
    sublabelEn: 'Loud and powerful',
    tipTr: 'Tüm cümle baştan sona dolgun, güçlü ve kararlı bir hacimle (f) çalınır.',
    tipEn: 'The entire phrase rings out bold, full, and powerful throughout (f).',
    buildEvents: (root) =>
      [0, 4, 7, 12, 7].map((iv, i) => ({
        midi: root + iv,
        delaySec: i * 0.36,
        durationSec: 0.5,
        velocity: 0.95,
      })),
  },
  {
    id: 'fermata',
    symbol: '𝄐',
    labelTr: 'Fermata (Puandorg)',
    labelEn: 'Pause (Fermata)',
    sublabelTr: 'Notayı uzatarak duraklama',
    sublabelEn: 'Pause / hold the note',
    tipTr: 'Düzenli giden ezginin sonunda nota normal süresinden çok daha uzun tutulur (𝄐 işareti).',
    tipEn: 'After steady beats, the final note is held noticeably longer than its written value (𝄐).',
    buildEvents: (root) =>
      [0, 2, 4, 5, 7].map((iv, i) => ({
        midi: root + iv,
        delaySec: i * 0.34,
        durationSec: i === 4 ? 2.25 : 0.36,
        velocity: i === 4 ? 0.78 : 0.64,
      })),
  },
];

export function getDynamicsLibrary(lang: Language = getLanguage()) {
  const en = lang === 'en';
  return DYNAMICS_ARTICULATION_LIBRARY.map((d) => ({
    ...d,
    label: en ? d.labelEn : d.labelTr,
    sublabel: en ? d.sublabelEn : d.sublabelTr,
    tip: en ? d.tipEn : d.tipTr,
  }));
}

export function generateDynamicsArticulationQuestion(
  _questionIndex = 0,
  previousAnswerId?: string,
  lang: Language = getLanguage()
): EarQuestion {
  const en = lang === 'en';
  const lib = getDynamicsLibrary(lang);
  const filtered = previousAnswerId ? lib.filter((d) => d.id !== previousAnswerId) : lib;
  const spec = pickRandom(filtered.length > 0 ? filtered : lib);

  const rootMidi = pickRandom([60, 62, 64, 65, 67]);
  const events = spec.buildEvents(rootMidi);
  const notes = events.map((e) => e.midi);

  const distractors = shuffleArray(lib.filter((d) => d.id !== spec.id)).slice(0, 3);
  const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  const allChoices = shuffleArray([spec, ...distractors]);

  const options: AnswerOption[] = allChoices.map((item, idx) => ({
    id: item.id,
    label: item.label,
    sublabel: item.sublabel,
    letter: letters[idx],
  }));

  return {
    id: `q-l15-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    levelId: 15,
    kind: 'dynamics_articulation',
    category: 'dynamics_articulation',
    prompt: en
      ? 'Identify the dynamic or articulation marking shown on the stave'
      : 'Dizekteki dinamik veya artikülasyon işaretini tanı',
    notes,
    clef: 'treble',
    expressivePhrase: {
      markingId: spec.id,
      symbol: spec.symbol,
      visualOnly: true,
      events,
    },
    defaultPlayback: 'expressive',
    options,
    correctOptionId: spec.id,
    answerTitle: spec.label,
    theoryDetail: `${spec.label} (${spec.symbol}) · ${spec.sublabel}`,
    miyoHintText: en
      ? `This was ${spec.label}. ${spec.tip}`
      : `Doğru cevap ${spec.label} idi. ${spec.tip}`,
    rootLabel: spec.label,
    presentationBadge: en
      ? 'Symbol Reading · Hear & See Example'
      : 'İşaret Okuma · Görerek ve Dinleyerek',
  };
}

// ============================================================================
// LEVEL 15: BASS CLEF & EXTENDED MELODIC DICTATION (5–6 NOTES)
// ============================================================================

export function generateBassDictationQuestion(
  questionIndex = 0,
  lang: Language = getLanguage()
): EarQuestion {
  const en = lang === 'en';
  // Bass clef comfortable conservatory range: G2 (43, step 0) .. C4 (60, step 10)
  const tonalities: Array<{ name: string; tonic: number; scale: number[] }> = en
    ? [
        { name: 'C Major (Bass)', tonic: 48, scale: [43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60] },
        { name: 'G Major (Bass)', tonic: 43, scale: [43, 45, 47, 48, 50, 52, 54, 55, 57, 59] },
        { name: 'F Major (Bass)', tonic: 53, scale: [45, 46, 48, 50, 52, 53, 55, 57, 58, 60] },
        { name: 'A Minor (Bass)', tonic: 45, scale: [45, 47, 48, 50, 52, 53, 55, 57, 59, 60] },
        { name: 'D Minor (Bass)', tonic: 50, scale: [45, 46, 48, 50, 52, 53, 55, 57, 58, 60] },
      ]
    : [
        { name: 'Do Majör (Fa Anahtarı)', tonic: 48, scale: [43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60] },
        { name: 'Sol Majör (Fa Anahtarı)', tonic: 43, scale: [43, 45, 47, 48, 50, 52, 54, 55, 57, 59] },
        { name: 'Fa Majör (Fa Anahtarı)', tonic: 53, scale: [45, 46, 48, 50, 52, 53, 55, 57, 58, 60] },
        { name: 'La Minör (Fa Anahtarı)', tonic: 45, scale: [45, 47, 48, 50, 52, 53, 55, 57, 59, 60] },
        { name: 'Re Minör (Fa Anahtarı)', tonic: 50, scale: [45, 46, 48, 50, 52, 53, 55, 57, 58, 60] },
      ];

  const key = pickRandom(tonalities);
  const noteCount = questionIndex >= 6 || questionIndex % 2 === 1 ? 6 : 5;

  const firstNote = key.tonic;
  const notes: number[] = [firstNote];

  for (let i = 1; i < noteCount; i++) {
    const prev = notes[i - 1];
    const prevIdx = key.scale.indexOf(prev);
    const validNext = key.scale.filter((candidate, idx) => {
      if (candidate === prev) return false;
      const dist = Math.abs(idx - prevIdx);
      return dist >= 1 && dist <= 3;
    });
    notes.push(pickRandom(validNext.length > 0 ? validNext : key.scale));
  }

  const solfegeSeq = notes.map((m) => midiToSolfege(m, true, lang)).join(' – ');
  const firstLabel = midiToSolfege(notes[0], true, lang);

  return {
    id: `q-l16-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    levelId: 16,
    kind: 'dictation',
    category: 'bass_dictation',
    prompt: en
      ? `Notate the ${noteCount}-note bass melody onto the Bass Clef stave`
      : `Duyduğun ${noteCount} notalık bas ezgisini Fa Anahtarlı dizeğe sırayla işaretle`,
    notes,
    clef: 'bass',
    defaultPlayback: 'melodic',
    targetNoteCount: noteCount,
    referenceMidi: notes[0],
    answerTitle: solfegeSeq,
    theoryDetail: en
      ? `${key.name} · First note: ${firstLabel} · ${noteCount} notes`
      : `${key.name} · İlk ses: ${firstLabel} · ${noteCount} nota`,
    miyoHintText: en
      ? `The bass melody was ${solfegeSeq}. Follow the bass line step by step from ${firstLabel}.`
      : `Doğru bas ezgisi ${solfegeSeq} idi. İlk ses ${firstLabel}’dan başlayarak adım adım tekrar dinleyelim.`,
    rootLabel: key.name,
    presentationBadge: `${key.name} · ${noteCount} ${en ? 'Notes' : 'Nota'}`,
  };
}

// ============================================================================
// LEVEL 16: 4-VOICE MULTI-NOTE EAR TRAINING
// ============================================================================

export function generateFourNoteQuestion(lang: Language = getLanguage()): EarQuestion {
  const en = lang === 'en';
  const voicings: Array<{ nameTr: string; nameEn: string; intervals: number[] }> = [
    { nameTr: 'Majör 7’li', nameEn: 'Major 7th', intervals: [0, 4, 7, 11] },
    { nameTr: 'Minör 7’li', nameEn: 'Minor 7th', intervals: [0, 3, 7, 10] },
    { nameTr: 'Dominant 7’li', nameEn: 'Dominant 7th', intervals: [0, 4, 7, 10] },
    { nameTr: 'Yarı Eksik 7’li (m7♭5)', nameEn: 'Half-Diminished 7th', intervals: [0, 3, 6, 10] },
    { nameTr: 'Eksik 7’li (Dim7)', nameEn: 'Diminished 7th', intervals: [0, 3, 6, 9] },
    { nameTr: 'Majör 6’lı', nameEn: 'Major 6th', intervals: [0, 4, 7, 9] },
    { nameTr: 'Minör 6’lı', nameEn: 'Minor 6th', intervals: [0, 3, 7, 9] },
    { nameTr: 'Majör Add9', nameEn: 'Major Add9', intervals: [0, 2, 4, 7] },
    { nameTr: '1. Çevrim Majör 7’li', nameEn: '1st Inv. Major 7th', intervals: [0, 3, 7, 8] },
    { nameTr: '1. Çevrim Dominant 7’li', nameEn: '1st Inv. Dominant 7th', intervals: [0, 3, 6, 8] },
  ];

  const spec = pickRandom(voicings);
  const rootMidi = randomInt(60, 71);
  let notes = spec.intervals.map((iv) => rootMidi + iv);
  while (notes[notes.length - 1] > 84) {
    notes = notes.map((n) => n - 12);
  }
  while (notes[0] < 60) {
    notes = notes.map((n) => n + 12);
  }
  notes.sort((a, b) => a - b);

  const solfegeList = notes.map((n) => midiToSolfege(n, true, lang)).join(' – ');
  const lowNote = midiToSolfege(notes[0], true, lang);
  const highNote = midiToSolfege(notes[notes.length - 1], true, lang);
  const voicingLabel = en ? spec.nameEn : spec.nameTr;

  return {
    id: `q-l17-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    levelId: 17,
    kind: 'multi_note',
    category: 'four_note_chords',
    prompt: en
      ? 'Find all 4 simultaneous notes on the piano'
      : 'Aynı anda basılan 4 sesi piyano tuşlarından tek tek bul',
    notes,
    defaultPlayback: 'harmonic',
    targetNoteCount: 4,
    referenceMidi: 60,
    answerTitle: solfegeList,
    theoryDetail: en
      ? `4-voice structure (${voicingLabel}) · Bass: ${lowNote} · Top: ${highNote}`
      : `4 sesli yapı (${voicingLabel}) · Bas: ${lowNote} · Tiz: ${highNote}`,
    miyoHintText: en
      ? `The 4 notes were ${solfegeList} (${voicingLabel}). Anchor the bass (${lowNote}) and soprano (${highNote}) first, then isolate the two inner voices.`
      : `Doğru 4 ses ${solfegeList} (${voicingLabel}) idi. Önce en pes (${lowNote}) ve en tiz (${highNote}) sesi, sonra iki iç sesi yakala.`,
    rootLabel: lowNote,
    presentationBadge: en ? '4-Voice Conservatory Chord' : '4 Sesli Konservatuvar Yapısı',
  };
}

// ============================================================================
// LEVEL 17: HARMONIC PROGRESSIONS (ROMAN NUMERAL ANALYSIS)
// ============================================================================

export interface ProgressionSpec {
  id: string;
  mode: 'major' | 'minor';
  romanDisplay: string;
  romanLabels: string[];
  sublabelTr: string;
  sublabelEn: string;
  tipTr: string;
  tipEn: string;
  steps: Array<{ degreeOffset: number; quality: 'maj' | 'min' | 'dom7' }>;
}

export const PROGRESSION_LIBRARY: ProgressionSpec[] = [
  {
    id: 'prog-I-V-vi-IV',
    mode: 'major',
    romanDisplay: 'I – V – vi – IV',
    romanLabels: ['I', 'V', 'vi', 'IV'],
    sublabelTr: 'Çağdaş klasik döngü',
    sublabelEn: 'Classic 4-chord anthem',
    tipTr: 'Karardan çekene (V) çıkıp ilgili minöre (vi) dokunur, ardından alt çekene (IV) iner.',
    tipEn: 'Moves bright I→V, turns warmly to minor vi, and settles onto IV.',
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 7, quality: 'maj' },
      { degreeOffset: 9, quality: 'min' },
      { degreeOffset: 5, quality: 'maj' },
    ],
  },
  {
    id: 'prog-I-vi-IV-V',
    mode: 'major',
    romanDisplay: 'I – vi – IV – V',
    romanLabels: ['I', 'vi', 'IV', 'V'],
    sublabelTr: 'Klasik döngü (50’ler)',
    sublabelEn: 'Classic 50s turnaround',
    tipTr: 'İkinci akorda hemen ilgili minöre (vi) geçer, IV üzerinden güçlü V akoruna tırmanır.',
    tipEn: 'Drops immediately to relative minor (vi), then climbs IV→V.',
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 9, quality: 'min' },
      { degreeOffset: 5, quality: 'maj' },
      { degreeOffset: 7, quality: 'dom7' },
    ],
  },
  {
    id: 'prog-I-IV-V-I',
    mode: 'major',
    romanDisplay: 'I – IV – V – I',
    romanLabels: ['I', 'IV', 'V', 'I'],
    sublabelTr: 'Temel tonal çember',
    sublabelEn: 'Core tonal circle',
    tipTr: 'Üç ana derece (I, IV, V) sırayla yükselip kesin olarak karara (I) döner.',
    tipEn: 'All primary major chords climbing I→IV→V and resolving home to I.',
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 5, quality: 'maj' },
      { degreeOffset: 7, quality: 'dom7' },
      { degreeOffset: 0, quality: 'maj' },
    ],
  },
  {
    id: 'prog-ii-V-I-vi',
    mode: 'major',
    romanDisplay: 'ii – V – I – vi',
    romanLabels: ['ii', 'V', 'I', 'vi'],
    sublabelTr: 'Caz & klasik hazırlık',
    sublabelEn: 'Jazz & classical ii–V–I',
    tipTr: 'Minör ii akoruyla başlayıp V–I çözülümü yapar ve sonunda ilgili minöre (vi) yaslanır.',
    tipEn: 'Opens on minor ii, resolves V→I, then gently leans onto vi.',
    steps: [
      { degreeOffset: 2, quality: 'min' },
      { degreeOffset: 7, quality: 'dom7' },
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 9, quality: 'min' },
    ],
  },
  {
    id: 'prog-I-vi-ii-V',
    mode: 'major',
    romanDisplay: 'I – vi – ii – V',
    romanLabels: ['I', 'vi', 'ii', 'V'],
    sublabelTr: 'Beşliler çemberi dönüşü',
    sublabelEn: 'Circle-of-fifths turnaround',
    tipTr: 'I sonrası iki ardışık minör akor (vi–ii) üzerinden çekene (V) bağlanır.',
    tipEn: 'Flows through two consecutive minor chords (vi–ii) straight into V.',
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 9, quality: 'min' },
      { degreeOffset: 2, quality: 'min' },
      { degreeOffset: 7, quality: 'dom7' },
    ],
  },
  {
    id: 'prog-I-IV-ii-V',
    mode: 'major',
    romanDisplay: 'I – IV – ii – V',
    romanLabels: ['I', 'IV', 'ii', 'V'],
    sublabelTr: 'Subdominant genişleme',
    sublabelEn: 'Pre-dominant expansion',
    tipTr: 'I–IV sonrası rengi koyulaştıran minör ii gelir ve çekende (V) askıda biter.',
    tipEn: 'Moves I→IV, darkens slightly to minor ii, and pauses on dominant V.',
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 5, quality: 'maj' },
      { degreeOffset: 2, quality: 'min' },
      { degreeOffset: 7, quality: 'dom7' },
    ],
  },
  {
    id: 'prog-i-iv-V-i',
    mode: 'minor',
    romanDisplay: 'i – iv – V – i',
    romanLabels: ['i', 'iv', 'V', 'i'],
    sublabelTr: 'Klasik armonik minör',
    sublabelEn: 'Classical harmonic minor',
    tipTr: 'Minör karar ve alt çekenden (i–iv) parlak Majör çekene (V) çıkıp minör karara (i) döner.',
    tipEn: 'Minor tonic and subdominant (i–iv) rise to a bright major V before resolving to i.',
    steps: [
      { degreeOffset: 0, quality: 'min' },
      { degreeOffset: 5, quality: 'min' },
      { degreeOffset: 7, quality: 'dom7' },
      { degreeOffset: 0, quality: 'min' },
    ],
  },
  {
    id: 'prog-i-VI-III-VII',
    mode: 'minor',
    romanDisplay: 'i – VI – III – VII',
    romanLabels: ['i', 'VI', 'III', 'VII'],
    sublabelTr: 'Epik sinematik minör',
    sublabelEn: 'Epic cinematic minor',
    tipTr: 'Tek bir minör kararla (i) açılıp üç görkemli Majör akorla (VI–III–VII) genişler.',
    tipEn: 'Opens dark on minor i, then expands across three bold major chords (VI–III–VII).',
    steps: [
      { degreeOffset: 0, quality: 'min' },
      { degreeOffset: 8, quality: 'maj' },
      { degreeOffset: 3, quality: 'maj' },
      { degreeOffset: 10, quality: 'maj' },
    ],
  },
  {
    id: 'prog-i-VII-VI-V',
    mode: 'minor',
    romanDisplay: 'i – VII – VI – V',
    romanLabels: ['i', 'VII', 'VI', 'V'],
    sublabelTr: 'Endülüs (İnici bas)',
    sublabelEn: 'Andalusian descending bass',
    tipTr: 'Bas sesi adım adım aşağı iner (1 – ♭7 – ♭6 – 5) ve çekende dramatik biçimde durur.',
    tipEn: 'Listen to the unmistakable stepwise descending bass line: 1 – ♭7 – ♭6 – 5.',
    steps: [
      { degreeOffset: 0, quality: 'min' },
      { degreeOffset: 10, quality: 'maj' },
      { degreeOffset: 8, quality: 'maj' },
      { degreeOffset: 7, quality: 'maj' },
    ],
  },
  {
    id: 'prog-i-VI-iv-V',
    mode: 'minor',
    romanDisplay: 'i – VI – iv – V',
    romanLabels: ['i', 'VI', 'iv', 'V'],
    sublabelTr: 'Dramatik romantik minör',
    sublabelEn: 'Dramatic romantic minor',
    tipTr: 'Minör karardan sıcak VI’ya açılır, tekrar koyu iv üzerinden gerilimli V’e bağlanır.',
    tipEn: 'Lifts from minor i to warm VI, deepens to iv, and builds tension onto V.',
    steps: [
      { degreeOffset: 0, quality: 'min' },
      { degreeOffset: 8, quality: 'maj' },
      { degreeOffset: 5, quality: 'min' },
      { degreeOffset: 7, quality: 'dom7' },
    ],
  },
];

export function getProgressionLibrary(lang: Language = getLanguage()) {
  const en = lang === 'en';
  return PROGRESSION_LIBRARY.map((p) => ({
    ...p,
    sublabel: en ? p.sublabelEn : p.sublabelTr,
    tip: en ? p.tipEn : p.tipTr,
  }));
}

function buildVoiceLedProgression(
  tonicMidi: number,
  steps: ProgressionSpec['steps']
): number[][] {
  return steps.map((step) => {
    const bassRaw = tonicMidi - 12 + step.degreeOffset;
    const bass = bassRaw < 45 ? bassRaw + 12 : bassRaw > 58 ? bassRaw - 12 : bassRaw;
    const rootUpper = tonicMidi + step.degreeOffset;
    const ivs =
      step.quality === 'maj'
        ? [0, 4, 7]
        : step.quality === 'min'
          ? [0, 3, 7]
          : [0, 4, 7, 10];
    const upper = ivs.map((iv) => {
      let n = rootUpper + iv;
      while (n > 77) n -= 12;
      while (n < 60) n += 12;
      return n;
    });
    const uniqueUpper = Array.from(new Set(upper)).sort((a, b) => a - b);
    return [bass, ...uniqueUpper];
  });
}

export function generateProgressionQuestion(
  previousAnswerId?: string,
  lang: Language = getLanguage()
): EarQuestion {
  const en = lang === 'en';
  const lib = getProgressionLibrary(lang);
  const filtered = previousAnswerId ? lib.filter((p) => p.id !== previousAnswerId) : lib;
  const spec = pickRandom(filtered.length > 0 ? filtered : lib);

  const tonicMidi = randomInt(60, 71);
  const progression = buildVoiceLedProgression(tonicMidi, spec.steps);
  const finalChord = progression[progression.length - 1];

  // Distractors from the same mode (major vs minor) so students genuinely analyze chord functions
  const sameMode = shuffleArray(lib.filter((p) => p.id !== spec.id && p.mode === spec.mode));
  const otherMode = shuffleArray(lib.filter((p) => p.id !== spec.id && p.mode !== spec.mode));
  const distractors = [...sameMode, ...otherMode].slice(0, 3);

  const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  const allChoices = shuffleArray([spec, ...distractors]);
  const options: AnswerOption[] = allChoices.map((item, idx) => ({
    id: item.id,
    label: item.romanDisplay,
    sublabel: item.sublabel,
    letter: letters[idx],
  }));

  const tonalityName = `${midiToSolfege(tonicMidi, false, lang)} ${
    spec.mode === 'major' ? (en ? 'Major' : 'Majör') : en ? 'Minor' : 'Minör'
  }`;

  return {
    id: `q-l18-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    levelId: 18,
    kind: 'progression',
    category: 'harmonic_progressions',
    prompt: en
      ? 'Identify the 4-chord Roman numeral progression you hear'
      : 'Duyduğun 4 akorluk Romen rakamlı yürüyüşü seç',
    notes: finalChord,
    progression,
    progressionLabels: spec.romanLabels,
    defaultPlayback: 'progression',
    options,
    correctOptionId: spec.id,
    answerTitle: spec.romanDisplay,
    theoryDetail: `${tonalityName} · ${spec.romanDisplay} (${spec.sublabel})`,
    miyoHintText: en
      ? `This progression in ${tonalityName} was ${spec.romanDisplay}. ${spec.tip}`
      : `${tonalityName} tonundaki bu yürüyüş ${spec.romanDisplay} idi. ${spec.tip}`,
    rootLabel: tonalityName,
    presentationBadge: `${tonalityName} · ${en ? '4-Chord Progression' : '4 Akorluk Yürüyüş'}`,
  };
}
