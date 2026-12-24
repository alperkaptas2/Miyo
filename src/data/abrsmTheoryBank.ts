import { Language, getLanguage } from '../i18n';
import {
  AbrsmGrade,
  AnswerOption,
  ClefType,
  EarQuestion,
  LevelId,
  SkillCategory,
  SpelledStaffNote,
  buildSpelledStaffNote,
} from '../types/music';

interface BilingualText {
  tr: string;
  en: string;
}

interface AbrsmOptionSeed {
  id: string;
  label: BilingualText;
  sublabel?: BilingualText;
}

export interface AbrsmTheoryTemplate {
  id: string;
  grade: AbrsmGrade;
  levelIds: LevelId[];
  category: SkillCategory;
  section: BilingualText;
  prompt: BilingualText;
  /** Optional focused exam statement (e.g. TRUE/FALSE statement, note-value math, or music-in-context sentence) */
  statement?: BilingualText;
  /** Large musical badge/symbol displayed cleanly on the theory card */
  visualBadgeSymbol?: string;
  /** Optional staff note to render on MusicalStaff alongside the question */
  staffNote?: {
    clef: ClefType;
    diatonicStep: number;
    accidental?: 'sharp' | 'flat' | 'natural' | null;
    hideClefLabel?: boolean;
  };
  /** Optional key signature visual on MusicalStaff */
  keySignature?: {
    clef: ClefType;
    accidentals: 'sharp' | 'flat' | 'none';
    count: number;
    mode: 'major' | 'minor';
  };
  /** Optional MIDI pitches so user can also audition the musical example if desired */
  sampleNotes?: number[];
  options: AbrsmOptionSeed[];
  correctOptionId: string;
  answerTitle: BilingualText;
  theoryDetail: BilingualText;
  explanation: BilingualText;
}

const LETTERS: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

export const ABRSM_THEORY_BANK: AbrsmTheoryTemplate[] = [
  // =========================================================================
  // ABRSM GRADE 1 (Sample Paper 2020 Grade 1)
  // =========================================================================
  {
    id: 'g1-rhythm-dotted-minim',
    grade: 1,
    levelIds: [2],
    category: 'rhythm',
    section: { tr: 'Grade 1 · Ritim & Nota Değerleri', en: 'Grade 1 · Rhythm' },
    prompt: {
      tr: 'Noktalı bir ikilik nota (𝅗𝅥.) kaç sekizlik notaya (♪) eşittir?',
      en: 'How many quavers (♪) are there in a dotted minim (𝅗𝅥.)?',
    },
    visualBadgeSymbol: '𝅗𝅥. = ? × ♪',
    options: [
      { id: '3', label: { tr: '3', en: '3' } },
      { id: '4', label: { tr: '4', en: '4' } },
      { id: '5', label: { tr: '5', en: '5' } },
      { id: '6', label: { tr: '6', en: '6' } },
    ],
    correctOptionId: '6',
    answerTitle: { tr: '6 sekizlik nota', en: '6 quavers' },
    theoryDetail: {
      tr: 'İkilik (2 vuruş) + nokta (+1 vuruş) = 3 dörtlük = 6 sekizlik',
      en: 'Minim (2 beats) + dot (+1 beat) = 3 crotchets = 6 quavers',
    },
    explanation: {
      tr: 'Bir notanın sağındaki nokta, kendi süresinin yarısını ekler. İkilik nota 2 vuruştur; noktalı ikilik 2 + 1 = 3 dörtlük, yani 3 × 2 = 6 sekizlik eder.',
      en: 'A dot adds half the value of the note. A minim is 2 crotchets, so a dotted minim is 3 crotchets, which equals 6 quavers.',
    },
  },
  {
    id: 'g1-rhythm-semibreve',
    grade: 1,
    levelIds: [2],
    category: 'rhythm',
    section: { tr: 'Grade 1 · Ritim & Nota Değerleri', en: 'Grade 1 · Rhythm' },
    prompt: {
      tr: 'Bir birlik nota (𝅝) kaç dörtlük notaya (♩) eşittir?',
      en: 'How many crotchets (♩) are there in a semibreve (𝅝)?',
    },
    visualBadgeSymbol: '𝅝 = ? × ♩',
    options: [
      { id: '2', label: { tr: '2', en: '2' } },
      { id: '3', label: { tr: '3', en: '3' } },
      { id: '4', label: { tr: '4', en: '4' } },
      { id: '6', label: { tr: '6', en: '6' } },
    ],
    correctOptionId: '4',
    answerTitle: { tr: '4 dörtlük nota', en: '4 crotchets' },
    theoryDetail: {
      tr: '1 birlik = 2 ikilik = 4 dörtlük = 8 sekizlik',
      en: '1 semibreve = 2 minims = 4 crotchets = 8 quavers',
    },
    explanation: {
      tr: 'Birlik nota 4 dörtlük vuruş sürer ve 4/4’lük bir ölçüyü tek başına doldurur.',
      en: 'A semibreve lasts 4 crotchet beats and fills an entire 4/4 bar on its own.',
    },
  },
  {
    id: 'g1-rhythm-shortest-to-longest',
    grade: 1,
    levelIds: [2],
    category: 'rhythm',
    section: { tr: 'Grade 1 · Ritim & Nota Değerleri', en: 'Grade 1 · Rhythm' },
    prompt: {
      tr: 'Hangi seçenek dört notayı EN KISA değerden EN UZUN değere doğru sıralar?',
      en: 'Which option shows the four notes in order from the SHORTEST value to the LONGEST?',
    },
    visualBadgeSymbol: '𝅘𝅥𝅯 · ♪. · 𝅗𝅥 · 𝅝',
    options: [
      {
        id: 'opt-correct',
        label: { tr: 'Onaltılık → Noktalı sekizlik → İkilik → Birlik', en: 'Semiquaver → Dotted quaver → Minim → Semibreve' },
        sublabel: { tr: '¼ → ¾ → 2 → 4 vuruş', en: '¼ → ¾ → 2 → 4 beats' },
      },
      {
        id: 'opt-w1',
        label: { tr: 'Onaltılık → İkilik → Noktalı sekizlik → Birlik', en: 'Semiquaver → Minim → Dotted quaver → Semibreve' },
      },
      {
        id: 'opt-w2',
        label: { tr: 'Onaltılık → Noktalı sekizlik → Birlik → İkilik', en: 'Semiquaver → Dotted quaver → Semibreve → Minim' },
      },
      {
        id: 'opt-w3',
        label: { tr: 'Noktalı sekizlik → Onaltılık → İkilik → Birlik', en: 'Dotted quaver → Semiquaver → Minim → Semibreve' },
      },
    ],
    correctOptionId: 'opt-correct',
    answerTitle: {
      tr: 'Onaltılık → Noktalı sekizlik → İkilik → Birlik',
      en: 'Semiquaver → Dotted quaver → Minim → Semibreve',
    },
    theoryDetail: {
      tr: '¼ vuruş < ¾ vuruş < 2 vuruş < 4 vuruş',
      en: '¼ beat < ¾ beat < 2 beats < 4 beats',
    },
    explanation: {
      tr: 'Onaltılık (¼ vuruş) en kısadır; noktalı sekizlik (¾ vuruş), ikilik (2 vuruş) ve birlik (4 vuruş) sırayla büyür.',
      en: 'A semiquaver (¼ beat) is shortest, followed by a dotted quaver (¾ beat), minim (2 beats), and semibreve (4 beats).',
    },
  },
  {
    id: 'g1-pitch-lower-accidental-1',
    grade: 1,
    levelIds: [1],
    category: 'note_reading',
    section: { tr: 'Grade 1 · Perde & Değiştiriciler', en: 'Grade 1 · Pitch' },
    prompt: {
      tr: 'Bu iki notadan hangisi daha PES (alçak) tınlar?',
      en: 'Which of these two notes sounds LOWER?',
    },
    visualBadgeSymbol: 'B♭   vs   B♮',
    sampleNotes: [70, 71],
    options: [
      { id: 'b-flat', label: { tr: 'Si♭ (B♭)', en: 'B♭' }, sublabel: { tr: 'Bemol ½ ses pesleştirir', en: 'Flat lowers by a semitone' } },
      { id: 'b-nat', label: { tr: 'Si♮ (B♮)', en: 'B♮' }, sublabel: { tr: 'Natürel (doğal) perde', en: 'Natural pitch' } },
    ],
    correctOptionId: 'b-flat',
    answerTitle: { tr: 'Si♭ (B♭) daha pestir', en: 'B♭ is lower' },
    theoryDetail: {
      tr: '♭ (bemol) notayı yarım ses pesleştirir · ♮ (natürel) eski haline getirir',
      en: '♭ (flat) lowers a note by one semitone · ♮ (natural) cancels accidentals',
    },
    explanation: {
      tr: 'Bemol (♭) işareti notayı yarım ses aşağı (pes) çeker. Bu yüzden Si♭, natürel Si’den yarım ses daha pestir.',
      en: 'A flat (♭) lowers a pitch by one semitone, so B♭ always sounds lower than B♮.',
    },
  },
  {
    id: 'g1-pitch-clef-for-note',
    grade: 1,
    levelIds: [1],
    category: 'note_reading',
    section: { tr: 'Grade 1 · Anahtar Seçimi', en: 'Grade 1 · Pitch' },
    prompt: {
      tr: 'Dizeğin 1. çizgisindeki notanın «Sol (G)» olması için hangi anahtar gerekir?',
      en: 'Which clef is needed to make the note on the bottom line sound as G?',
    },
    visualBadgeSymbol: '1. çizgi = G (Sol)',
    options: [
      { id: 'treble', label: { tr: 'Sol Anahtarı (𝄞)', en: 'Treble Clef (𝄞)' } },
      { id: 'bass', label: { tr: 'Fa Anahtarı (𝄢)', en: 'Bass Clef (𝄢)' } },
    ],
    correctOptionId: 'bass',
    answerTitle: { tr: 'Fa Anahtarı (𝄢)', en: 'Bass Clef (𝄢)' },
    theoryDetail: {
      tr: 'Fa anahtarında çizgiler: Sol–Si–Re–Fa–La (G–B–D–F–A)',
      en: 'Bass clef lines from bottom to top: G–B–D–F–A',
    },
    explanation: {
      tr: 'Sol anahtarında 1. çizgi Mi (E4) iken, Fa anahtarında 1. çizgi Sol (G2) notasıdır.',
      en: 'In the treble clef the bottom line is E, whereas in the bass clef the bottom line is G (G2).',
    },
  },
  {
    id: 'g1-keys-f-major-tf',
    grade: 1,
    levelIds: [7],
    category: 'key_signatures',
    section: { tr: 'Grade 1 · Tonlar & Donanım', en: 'Grade 1 · Keys & Scales' },
    prompt: {
      tr: 'Aşağıdaki ifade DOĞRU mu, YANLIŞ mı?',
      en: 'Is the following statement TRUE or FALSE?',
    },
    statement: {
      tr: '«Fa Majör (F major) donanımında bir bemol (Si♭) bulunur.»',
      en: '“There is one flat (B♭) in the key signature of F major.”',
    },
    keySignature: { clef: 'bass', accidentals: 'flat', count: 1, mode: 'major' },
    options: [
      { id: 'true', label: { tr: 'DOĞRU', en: 'TRUE' } },
      { id: 'false', label: { tr: 'YANLIŞ', en: 'FALSE' } },
    ],
    correctOptionId: 'true',
    answerTitle: { tr: 'DOĞRU', en: 'TRUE' },
    theoryDetail: {
      tr: 'Fa Majör: 1 bemol (Si♭) · Fa–Sol–La–Si♭–Do–Re–Mi–Fa',
      en: 'F major: 1 flat (B♭) · F–G–A–B♭–C–D–E–F',
    },
    explanation: {
      tr: 'Fa Majör 1 bemol (Si♭) alan tek majör tondur. Si♭ sayesinde 3–4. dereceler (La–Si♭) yarım ses olur.',
      en: 'F major has one flat in its key signature (B♭), creating the required semitone between the 3rd and 4th degrees (A–B♭).',
    },
  },
  {
    id: 'g1-keys-d-major-tf',
    grade: 1,
    levelIds: [7],
    category: 'key_signatures',
    section: { tr: 'Grade 1 · Tonlar & Donanım', en: 'Grade 1 · Keys & Scales' },
    prompt: {
      tr: 'Aşağıdaki ifade DOĞRU mu, YANLIŞ mı?',
      en: 'Is the following statement TRUE or FALSE?',
    },
    statement: {
      tr: '«Re Majör (D major) donanımında yalnızca bir diyez bulunur.»',
      en: '“There is only one sharp in the key signature of D major.”',
    },
    options: [
      { id: 'true', label: { tr: 'DOĞRU', en: 'TRUE' } },
      { id: 'false', label: { tr: 'YANLIŞ', en: 'FALSE' } },
    ],
    correctOptionId: 'false',
    answerTitle: { tr: 'YANLIŞ (Re Majörde 2 diyez vardır)', en: 'FALSE (D major has 2 sharps)' },
    theoryDetail: {
      tr: 'Sol Majör = 1♯ (Fa♯) · Re Majör = 2♯ (Fa♯, Do♯)',
      en: 'G major = 1♯ (F♯) · D major = 2♯ (F♯, C♯)',
    },
    explanation: {
      tr: 'Bir diyezli ton Sol Majör’dür (Fa♯). Re Majör donanımında iki diyez vardır: Fa♯ ve Do♯.',
      en: 'One sharp belongs to G major (F♯). D major has two sharps in its key signature: F♯ and C♯.',
    },
  },
  {
    id: 'g1-scales-semitones',
    grade: 1,
    levelIds: [8],
    category: 'scales',
    section: { tr: 'Grade 1 · Majör Gam Yapısı', en: 'Grade 1 · Keys & Scales' },
    prompt: {
      tr: 'Çıkıcı bir Majör gamda yarım ses (semitone) hangi dereceler arasındadır?',
      en: 'Between which scale degrees do the two semitones occur in an ascending major scale?',
    },
    visualBadgeSymbol: '1 – 2 – 3 ◡ 4 – 5 – 6 – 7 ◡ 8',
    sampleNotes: [60, 62, 64, 65, 67, 69, 71, 72],
    options: [
      { id: '34-78', label: { tr: '3–4 ve 7–8. dereceler', en: 'Degrees 3–4 and 7–8' } },
      { id: '23-56', label: { tr: '2–3 ve 5–6. dereceler', en: 'Degrees 2–3 and 5–6' } },
      { id: '12-45', label: { tr: '1–2 ve 4–5. dereceler', en: 'Degrees 1–2 and 4–5' } },
      { id: '23-78', label: { tr: '2–3 ve 7–8. dereceler', en: 'Degrees 2–3 and 7–8' } },
    ],
    correctOptionId: '34-78',
    answerTitle: { tr: '3–4 ve 7–8. dereceler', en: 'Degrees 3–4 and 7–8' },
    theoryDetail: {
      tr: 'Majör gam formülü: T – T – Y – T – T – T – Y (Do Majörde Mi–Fa ve Si–Do)',
      en: 'Major scale pattern: T – T – S – T – T – T – S (E–F and B–C in C major)',
    },
    explanation: {
      tr: 'Her majör gamda yarım sesler 3–4 ve 7–8. dereceler arasındadır. Do Majörde bunlar Mi–Fa ve Si–Do’dur.',
      en: 'Every major scale follows T–T–S–T–T–T–S, placing its two semitones between degrees 3–4 and 7–8.',
    },
  },
  {
    id: 'g1-interval-number',
    grade: 1,
    levelIds: [3],
    category: 'consonance_dissonance',
    section: { tr: 'Grade 1 · Aralık Sayıları', en: 'Grade 1 · Intervals' },
    prompt: {
      tr: 'Do Majör tonunda Do’dan (C) yukarı doğru Fa’ya (F) olan aralığın numarası nedir?',
      en: 'In C major, what is the interval number from C up to F?',
    },
    visualBadgeSymbol: 'C → F',
    sampleNotes: [60, 65],
    options: [
      { id: '3rd', label: { tr: '3’lü (3rd)', en: '3rd' } },
      { id: '4th', label: { tr: '4’lü (4th)', en: '4th' } },
      { id: '5th', label: { tr: '5’li (5th)', en: '5th' } },
      { id: '6th', label: { tr: '6’lı (6th)', en: '6th' } },
    ],
    correctOptionId: '4th',
    answerTitle: { tr: '4’lü (4th)', en: '4th' },
    theoryDetail: {
      tr: 'Başlangıç ve bitiş notası dahil sayılır: Do(1)–Re(2)–Mi(3)–Fa(4)',
      en: 'Always include both the lower and upper notes: C(1)–D(2)–E(3)–F(4)',
    },
    explanation: {
      tr: 'Aralık numarası bulunurken başlangıç notası 1 kabul edilir: Do(1), Re(2), Mi(3), Fa(4) → 4’lü.',
      en: 'Count letter names starting with the lower note as 1: C(1)–D(2)–E(3)–F(4), making a 4th.',
    },
  },
  {
    id: 'g1-triad-d-major',
    grade: 1,
    levelIds: [3, 13],
    category: 'chords',
    section: { tr: 'Grade 1 · Tonik Üçlüsü', en: 'Grade 1 · Tonic Triads' },
    prompt: {
      tr: 'Re Majör (D major) tonik üçlüsünü (I) oluşturan üç nota hangileridir?',
      en: 'Which three notes form the tonic triad of D major?',
    },
    visualBadgeSymbol: 'D Major · I',
    sampleNotes: [62, 66, 69],
    options: [
      { id: 'd-f-a', label: { tr: 'Re – Fa – La (D – F – A)', en: 'D – F – A' } },
      { id: 'd-fs-a', label: { tr: 'Re – Fa♯ – La (D – F♯ – A)', en: 'D – F♯ – A' } },
      { id: 'd-g-a', label: { tr: 'Re – Sol – La (D – G – A)', en: 'D – G – A' } },
      { id: 'd-fs-b', label: { tr: 'Re – Fa♯ – Si (D – F♯ – B)', en: 'D – F♯ – B' } },
    ],
    correctOptionId: 'd-fs-a',
    answerTitle: { tr: 'Re – Fa♯ – La (D – F♯ – A)', en: 'D – F♯ – A' },
    theoryDetail: {
      tr: 'Tonik üçlüsü gamın 1., 3. ve 5. derecelerinden oluşur · Re Majörde Fa♯ vardır',
      en: 'A tonic triad uses degrees 1, 3, and 5 · D major has F♯ and C♯',
    },
    explanation: {
      tr: 'Re Majör tonunun 1., 3. ve 5. dereceleri Re, Fa♯ ve La’dır. Fa natürel olursa Re Minör üçlüsü elde edilir.',
      en: 'Degrees 1, 3, and 5 of D major are D, F♯, and A. Using F♮ would produce D minor instead.',
    },
  },
  {
    id: 'g1-terms-staccato',
    grade: 1,
    levelIds: [15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 1 · Terimler & İşaretler', en: 'Grade 1 · Terms & Signs' },
    prompt: {
      tr: '«staccato» terimi ne anlama gelir?',
      en: 'What does “staccato” mean?',
    },
    visualBadgeSymbol: 'staccato (˙)',
    options: [
      { id: 'accent', label: { tr: 'Vurgulu (accent)', en: 'Accent' } },
      { id: 'fairly-quick', label: { tr: 'Oldukça çabuk', en: 'Fairly quick' } },
      { id: 'loud', label: { tr: 'Güçlü (loud)', en: 'Loud' } },
      { id: 'detached', label: { tr: 'Ayrık, kısa (detached)', en: 'Detached' } },
    ],
    correctOptionId: 'detached',
    answerTitle: { tr: 'Ayrık, kısa (detached)', en: 'Detached' },
    theoryDetail: {
      tr: 'Nota başının üstüne veya altına konulan nokta notanın kısa ve ayrık çalınmasını ister',
      en: 'A dot above or below a notehead means play the note short and detached',
    },
    explanation: {
      tr: 'Staccato, notaları birbirine bağlamadan, kısa ve ayrık (detached) şekilde icra etmeyi belirtir.',
      en: 'Staccato means detached—each note is released early so there is brief silence before the next.',
    },
  },
  {
    id: 'g1-terms-metronome-120',
    grade: 1,
    levelIds: [2, 15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 1 · Terimler & İşaretler', en: 'Grade 1 · Terms & Signs' },
    prompt: {
      tr: 'Partisyon başında yazan «♩ = 120» işareti ne anlama gelir?',
      en: 'What does “♩ = 120” mean at the start of a piece?',
    },
    visualBadgeSymbol: '♩ = 120',
    options: [
      { id: '120-beats', label: { tr: 'Toplam 120 dörtlük vuruş', en: '120 crotchet beats in total' } },
      { id: '120-bar', label: { tr: 'Bir ölçüde 120 dörtlük vuruş', en: '120 crotchet beats in a bar' } },
      { id: '120-min', label: { tr: 'Dakikada 120 dörtlük vuruş', en: '120 crotchet beats in a minute' } },
      { id: '120-melody', label: { tr: 'Ezgide 120 adet dörtlük nota', en: '120 crotchets in the melody' } },
    ],
    correctOptionId: '120-min',
    answerTitle: { tr: 'Dakikada 120 dörtlük vuruş', en: '120 crotchet beats in a minute' },
    theoryDetail: {
      tr: 'Metronom işareti (M.M.) 1 dakikadaki vuruş sayısını (BPM) gösterir',
      en: 'A metronome mark shows how many beats of that note value occur per minute (BPM)',
    },
    explanation: {
      tr: '♩ = 120 metronom işaretidir ve saniyede 2, yani dakikada 120 dörtlük vuruş hızında çalınacağını gösterir.',
      en: '♩ = 120 is a metronome mark indicating a tempo of 120 crotchet beats per minute.',
    },
  },
  {
    id: 'g1-terms-mp',
    grade: 1,
    levelIds: [15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 1 · Terimler & İşaretler', en: 'Grade 1 · Terms & Signs' },
    prompt: {
      tr: '«mp» (mezzo piano) dinamik terimi ne anlama gelir?',
      en: 'What does “mp” (mezzo piano) mean?',
    },
    visualBadgeSymbol: 'mp',
    options: [
      { id: 'mod-loud', label: { tr: 'Orta güçte (mf)', en: 'Moderately loud' } },
      { id: 'mod-quiet', label: { tr: 'Orta hafiflikte', en: 'Moderately quiet' } },
      { id: 'very-quiet', label: { tr: 'Çok hafif (pp)', en: 'Very quiet' } },
      { id: 'quiet', label: { tr: 'Hafif (p)', en: 'Quiet' } },
    ],
    correctOptionId: 'mod-quiet',
    answerTitle: { tr: 'Orta hafiflikte (Moderately quiet)', en: 'Moderately quiet' },
    theoryDetail: {
      tr: 'Dinamik sırası: pp < p < mp < mf < f < ff',
      en: 'Dynamic order: pp < p < mp < mf < f < ff',
    },
    explanation: {
      tr: 'mp (mezzo piano) “orta hafiflikte” demektir; p (piano) kadar kısık değil, mf (mezzo forte) kadar güçlü değildir.',
      en: 'mp (mezzo piano) means moderately quiet—louder than p (piano) and quieter than mf (mezzo forte).',
    },
  },

  // =========================================================================
  // ABRSM GRADE 2 (Sample Paper 2020 Grade 2)
  // =========================================================================
  {
    id: 'g2-rhythm-semiquavers-dotted-crotchet',
    grade: 2,
    levelIds: [2],
    category: 'rhythm',
    section: { tr: 'Grade 2 · Ritim & Nota Değerleri', en: 'Grade 2 · Rhythm' },
    prompt: {
      tr: 'Noktalı bir dörtlük nota (♩.) kaç onaltılık notaya (𝅘𝅥𝅯) eşittir?',
      en: 'How many semiquavers (𝅘𝅥𝅯) are there in a dotted crotchet (♩.)?',
    },
    visualBadgeSymbol: '♩. = ? × 𝅘𝅥𝅯',
    options: [
      { id: '3', label: { tr: '3', en: '3' } },
      { id: '4', label: { tr: '4', en: '4' } },
      { id: '5', label: { tr: '5', en: '5' } },
      { id: '6', label: { tr: '6', en: '6' } },
    ],
    correctOptionId: '6',
    answerTitle: { tr: '6 onaltılık nota', en: '6 semiquavers' },
    theoryDetail: {
      tr: 'Dörtlük (4 onaltılık) + nokta (+2 onaltılık) = 6 onaltılık',
      en: 'Crotchet (4 semiquavers) + dot (+2 semiquavers) = 6 semiquavers',
    },
    explanation: {
      tr: 'Bir dörtlük nota 4 onaltılık eder; nokta yarısını (+2 onaltılık) ekler, toplam 6 onaltılık olur.',
      en: 'A crotchet equals 4 semiquavers, and the dot adds half as much again (+2), giving 6 semiquavers.',
    },
  },
  {
    id: 'g2-rhythm-half-value',
    grade: 2,
    levelIds: [2],
    category: 'rhythm',
    section: { tr: 'Grade 2 · Değer Dönüştürme', en: 'Grade 2 · Rhythm' },
    prompt: {
      tr: '2/2 ölçüsündeki bir ezgi «yarı nota değerleriyle» yeniden yazılırsa yeni ölçü sayısı ne olur?',
      en: 'If a bar in 2/2 is rewritten using notes of HALF the value, what is the new time signature?',
    },
    visualBadgeSymbol: '2/2  ÷ 2  →  ?',
    options: [
      { id: '2/4', label: { tr: '2/4', en: '2/4' }, sublabel: { tr: '2 dörtlük vuruş', en: '2 crotchet beats' } },
      { id: '4/4', label: { tr: '4/4', en: '4/4' } },
      { id: '3/4', label: { tr: '3/4', en: '3/4' } },
      { id: '2/8', label: { tr: '2/8', en: '2/8' } },
    ],
    correctOptionId: '2/4',
    answerTitle: { tr: '2/4', en: '2/4' },
    theoryDetail: {
      tr: 'Vuruş sayısı (2) aynı kalır; ikilik vuruşun yarısı dörtlük (4) olur → 2/4',
      en: 'The number of beats (2) stays the same; halving minim beats gives crotchet beats → 2/4',
    },
    explanation: {
      tr: 'Nota değerlerini yarıya indirirken vuruş sayısı (üst rakam) değişmez, vuruş birimi (alt rakam) iki katına çıkar: 2/2 → 2/4.',
      en: 'When halving note values, keep the top number (2 beats) and double the bottom number (minims become crotchets): 2/2 becomes 2/4.',
    },
  },
  {
    id: 'g2-keys-eb-5th',
    grade: 2,
    levelIds: [7, 8],
    category: 'scales',
    section: { tr: 'Grade 2 · Tonlar & Dereceler', en: 'Grade 2 · Keys & Scales' },
    prompt: {
      tr: 'Aşağıdaki ifade DOĞRU mu, YANLIŞ mı?',
      en: 'Is the following statement TRUE or FALSE?',
    },
    statement: {
      tr: '«Si♭ (B♭), Mi♭ Majör (E♭ major) gamının 5. derecesidir.»',
      en: '“B♭ is the 5th degree of the scale of E♭ major.”',
    },
    staffNote: { clef: 'treble', diatonicStep: 4, accidental: 'flat' },
    options: [
      { id: 'true', label: { tr: 'DOĞRU', en: 'TRUE' } },
      { id: 'false', label: { tr: 'YANLIŞ', en: 'FALSE' } },
    ],
    correctOptionId: 'true',
    answerTitle: { tr: 'DOĞRU', en: 'TRUE' },
    theoryDetail: {
      tr: 'Mi♭ Majör (3♭: Si♭, Mi♭, La♭): Mi♭(1)–Fa(2)–Sol(3)–La♭(4)–Si♭(5)',
      en: 'E♭ major (3♭: B♭, E♭, A♭): E♭(1)–F(2)–G(3)–A♭(4)–B♭(5)',
    },
    explanation: {
      tr: 'Mi♭ Majör gamında 3 bemol (Si♭, Mi♭, La♭) vardır. Mi♭’den 5. dereceye saydığımızda Si♭ (B♭) elde edilir.',
      en: 'E♭ major has three flats (B♭, E♭, A♭). Counting up five degrees from E♭ gives B♭.',
    },
  },
  {
    id: 'g2-scales-a-harmonic-minor',
    grade: 2,
    levelIds: [8],
    category: 'scales',
    section: { tr: 'Grade 2 · Armonik Minör', en: 'Grade 2 · Keys & Scales' },
    prompt: {
      tr: 'La Armonik Minör (A harmonic minor) gamında hangi nota yarım ses tizleştirilir?',
      en: 'Which note is raised by a semitone in the scale of A harmonic minor?',
    },
    visualBadgeSymbol: 'A Harmonic Minor',
    sampleNotes: [69, 71, 72, 74, 76, 77, 80, 81],
    options: [
      { id: 'gs', label: { tr: '7. derece: Sol♯ (G♯)', en: '7th degree: G♯' } },
      { id: 'fs', label: { tr: '6. derece: Fa♯ (F♯)', en: '6th degree: F♯' } },
      { id: 'cs', label: { tr: '3. derece: Do♯ (C♯)', en: '3rd degree: C♯' } },
      { id: 'ds', label: { tr: '4. derece: Re♯ (D♯)', en: '4th degree: D♯' } },
    ],
    correctOptionId: 'gs',
    answerTitle: { tr: '7. derece: Sol♯ (G♯)', en: '7th degree: G♯' },
    theoryDetail: {
      tr: 'La Armonik Minör: La – Si – Do – Re – Mi – Fa – Sol♯ – La',
      en: 'A harmonic minor: A – B – C – D – E – F – G♯ – A',
    },
    explanation: {
      tr: 'Armonik minörde her zaman (çıkıcı ve inici) 7. derece yarım ses tizleştirilerek yeden ses oluşturulur: Sol → Sol♯.',
      en: 'In any harmonic minor scale, the 7th degree is raised by a semitone both ascending and descending (G → G♯ in A minor).',
    },
  },
  {
    id: 'g2-terms-dal-segno',
    grade: 2,
    levelIds: [15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 2 · Terimler & İşaretler', en: 'Grade 2 · Terms & Signs' },
    prompt: {
      tr: '«dal segno» (D.S.) terimi ne anlama gelir?',
      en: 'What does “dal segno” (D.S.) mean?',
    },
    visualBadgeSymbol: 'D.S.  𝄋',
    options: [
      { id: 'beginning', label: { tr: 'Baştan tekrarla (Da Capo)', en: 'Repeat from the beginning' } },
      { id: 'in-time', label: { tr: 'Asıl tempoya dön (a tempo)', en: 'In time' } },
      { id: 'end', label: { tr: 'Son (Fine)', en: 'The end' } },
      { id: 'sign', label: { tr: 'İşaretten (𝄋) tekrarla', en: 'Repeat from the sign 𝄋' } },
    ],
    correctOptionId: 'sign',
    answerTitle: { tr: 'İşaretten (𝄋) tekrarla', en: 'Repeat from the sign 𝄋' },
    theoryDetail: {
      tr: 'D.C. (da capo) = baştan · D.S. (dal segno) = senyö (𝄋) işaretinden',
      en: 'D.C. (da capo) = from the start · D.S. (dal segno) = from the sign 𝄋',
    },
    explanation: {
      tr: 'İtalyanca “dal segno” (işaretten) anlamına gelir ve parçanın 𝄋 işaretinin bulunduğu yerden tekrarlanmasını ister.',
      en: 'Dal segno literally means “from the sign”, instructing the performer to repeat from the 𝄋 symbol.',
    },
  },
  {
    id: 'g2-terms-dolce-molto',
    grade: 2,
    levelIds: [15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 2 · Terimler & İşaretler', en: 'Grade 2 · Terms & Signs' },
    prompt: {
      tr: '«dolce» ve «molto» terimleri sırasıyla ne anlama gelir?',
      en: 'What do “dolce” and “molto” mean respectively?',
    },
    visualBadgeSymbol: 'molto dolce',
    options: [
      { id: 'sweet-very', label: { tr: 'Tatlı, yumuşak · Çok, fazlasıyla', en: 'Sweet · Very, much' } },
      { id: 'slow-less', label: { tr: 'Yavaş · Daha az', en: 'Slow · Less' } },
      { id: 'smooth-more', label: { tr: 'Bağlı · Daha fazla', en: 'Smoothly · More' } },
      { id: 'singing-move', label: { tr: 'Şarkı söyler gibi · Hareketli', en: 'In a singing style · Movement' } },
    ],
    correctOptionId: 'sweet-very',
    answerTitle: { tr: 'Tatlı (sweet) · Çok (very, much)', en: 'Sweet · Very, much' },
    theoryDetail: {
      tr: 'dolce = tatlı · molto = çok, fazlasıyla · più = daha fazla · meno = daha az',
      en: 'dolce = sweet · molto = very, much · più = more · meno = less',
    },
    explanation: {
      tr: 'Dolce “tatlı, yumuşak”; molto ise “çok, fazlasıyla” demektir. (Ör. molto dolce = çok tatlı bir ifadeyle.)',
      en: 'Dolce means sweet and molto means very or much (do not confuse molto with più = more).',
    },
  },

  // =========================================================================
  // ABRSM GRADE 3 (Sample Paper 2020 Grade 3)
  // =========================================================================
  {
    id: 'g3-rhythm-demisemiquavers',
    grade: 3,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 3 · Ritim & 32’lik Notalar', en: 'Grade 3 · Rhythm' },
    prompt: {
      tr: 'Noktalı bir sekizlik nota (♪.) kaç adet otuzikilik notaya (𝅘𝅥𝅰) eşittir?',
      en: 'A dotted quaver (♪.) is equal to how many demisemiquavers (𝅘𝅥𝅰)?',
    },
    visualBadgeSymbol: '♪. = ? × 𝅘𝅥𝅰',
    options: [
      { id: '4', label: { tr: '4', en: '4' } },
      { id: '6', label: { tr: '6', en: '6' } },
      { id: '8', label: { tr: '8', en: '8' } },
      { id: '12', label: { tr: '12', en: '12' } },
    ],
    correctOptionId: '6',
    answerTitle: { tr: '6 otuzikilik nota', en: '6 demisemiquavers' },
    theoryDetail: {
      tr: '1 sekizlik = 2 onaltılık = 4 otuzikilik · Nokta (+2) → 4 + 2 = 6',
      en: '1 quaver = 4 demisemiquavers · Dot adds half (+2) → 4 + 2 = 6',
    },
    explanation: {
      tr: 'Bir sekizlik 4 otuzikiliğe eşittir. Nokta kendi değerinin yarısını (+2 otuzikilik) eklediği için toplam 6 otuzikilik olur.',
      en: 'One quaver contains 4 demisemiquavers; the dot adds half that value (+2), making 6 demisemiquavers in total.',
    },
  },
  {
    id: 'g3-rhythm-3-8-classify',
    grade: 3,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 3 · Basit & Bileşik Ölçüler', en: 'Grade 3 · Rhythm' },
    prompt: {
      tr: '3/8 ölçü sayısı nasıl sınıflandırılır?',
      en: 'How is the time signature 3/8 described?',
    },
    visualBadgeSymbol: '3 / 8',
    options: [
      { id: 'comp-duple', label: { tr: 'Bileşik iki zamanlı (Compound duple)', en: 'Compound duple' } },
      { id: 'comp-triple', label: { tr: 'Bileşik üç zamanlı (Compound triple)', en: 'Compound triple' } },
      { id: 'simple-triple', label: { tr: 'Basit üç zamanlı (Simple triple)', en: 'Simple triple' } },
      { id: 'simple-duple', label: { tr: 'Basit iki zamanlı (Simple duple)', en: 'Simple duple' } },
    ],
    correctOptionId: 'simple-triple',
    answerTitle: { tr: 'Basit üç zamanlı (Simple triple)', en: 'Simple triple' },
    theoryDetail: {
      tr: 'Üst rakam 2, 3, 4 → Basit (Simple) · 6, 9, 12 → Bileşik (Compound)',
      en: 'Top number 2, 3, 4 → Simple · Top number 6, 9, 12 → Compound',
    },
    explanation: {
      tr: 'Alt rakam 8 olsa bile üst rakam 3 olduğu için 3/8 «basit üç zamanlı»dır (3 adet sekizlik vuruş). Bileşik ölçüler 6, 9 veya 12 ile başlar.',
      en: 'Although the bottom number is 8, the top number 3 means 3 quaver beats that each divide into two—so 3/8 is simple triple, not compound.',
    },
  },
  {
    id: 'g3-rhythm-6-8-classify',
    grade: 3,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 3 · Basit & Bileşik Ölçüler', en: 'Grade 3 · Rhythm' },
    prompt: {
      tr: '6/8 ölçü sayısı nasıl sınıflandırılır ve bir ölçüde kaç ana vuruş vardır?',
      en: 'How is the time signature 6/8 described, and how many main beats are in a bar?',
    },
    visualBadgeSymbol: '6 / 8',
    options: [
      { id: 'comp-duple', label: { tr: 'Bileşik iki zamanlı · 2 noktalı dörtlük vuruş', en: 'Compound duple · 2 dotted-crotchet beats' } },
      { id: 'simple-triple', label: { tr: 'Basit üç zamanlı · 3 dörtlük vuruş', en: 'Simple triple · 3 crotchet beats' } },
      { id: 'comp-triple', label: { tr: 'Bileşik üç zamanlı · 3 noktalı dörtlük vuruş', en: 'Compound triple · 3 dotted-crotchet beats' } },
      { id: 'simple-duple', label: { tr: 'Basit iki zamanlı · 2 dörtlük vuruş', en: 'Simple duple · 2 crotchet beats' } },
    ],
    correctOptionId: 'comp-duple',
    answerTitle: { tr: 'Bileşik iki zamanlı (2 noktalı dörtlük)', en: 'Compound duple (2 dotted-crotchet beats)' },
    theoryDetail: {
      tr: '6/8 = 2 × (3 sekizlik) = 2 adet noktalı dörtlük (♩.) ana vuruş',
      en: '6/8 = 2 × (3 quavers) = 2 dotted-crotchet (♩.) beats per bar',
    },
    explanation: {
      tr: 'Bileşik ölçülerde üst rakamı 3’e böleriz: 6 ÷ 3 = 2 ana vuruş. Her vuruş 3 sekizlikten (bir noktalı dörtlükten) oluşur.',
      en: 'In compound time, divide the top number by 3 to find the beats: 6 ÷ 3 = 2 dotted-crotchet beats (compound duple).',
    },
  },
  {
    id: 'g3-keys-f-minor',
    grade: 3,
    levelIds: [7],
    category: 'key_signatures',
    section: { tr: 'Grade 3 · 4 Diyez / 4 Bemol', en: 'Grade 3 · Keys & Scales' },
    prompt: {
      tr: 'Fa Minör (F minor) tonunun donanımında hangi işaretler vardır?',
      en: 'What is the key signature of F minor?',
    },
    keySignature: { clef: 'treble', accidentals: 'flat', count: 4, mode: 'minor' },
    options: [
      { id: '4f', label: { tr: '4 bemol (Si♭, Mi♭, La♭, Re♭)', en: '4 flats (B♭, E♭, A♭, D♭)' } },
      { id: '1f', label: { tr: '1 bemol (Si♭)', en: '1 flat (B♭)' } },
      { id: '3f', label: { tr: '3 bemol (Si♭, Mi♭, La♭)', en: '3 flats (B♭, E♭, A♭)' } },
      { id: '4s', label: { tr: '4 diyez (Fa♯, Do♯, Sol♯, Re♯)', en: '4 sharps (F♯, C♯, G♯, D♯)' } },
    ],
    correctOptionId: '4f',
    answerTitle: { tr: '4 bemol (Si♭, Mi♭, La♭, Re♭)', en: '4 flats (B♭, E♭, A♭, D♭)' },
    theoryDetail: {
      tr: 'Fa Minör, La♭ Majör’ün ilgili minörüdür (3 yarım ses aşağı) → 4 bemol',
      en: 'F minor is the relative minor of A♭ major (3 semitones below) → 4 flats',
    },
    explanation: {
      tr: 'Fa Minör’den 3 yarım ses yukarı çıktığımızda ilgili majörü La♭ Majör’ü buluruz; dolayısıyla donanımı 4 bemoldür.',
      en: 'Going up a minor 3rd (3 semitones) from F gives A♭ major, so F minor shares its key signature of 4 flats.',
    },
  },
  {
    id: 'g3-scales-f-melodic-minor',
    grade: 3,
    levelIds: [8],
    category: 'scales',
    section: { tr: 'Grade 3 · Melodik Minör', en: 'Grade 3 · Keys & Scales' },
    prompt: {
      tr: 'Fa Melodik Minör (F melodic minor) gamı İNİCİ (descending) olarak çalınırken 7. ve 6. dereceler nasıldır?',
      en: 'When descending the scale of F melodic minor, what are the 7th and 6th degrees?',
    },
    visualBadgeSymbol: 'F Melodic Minor ↓',
    options: [
      { id: 'eb-db', label: { tr: 'Mi♭ ve Re♭ (E♭ and D♭)', en: 'E♭ and D♭' } },
      { id: 'en-dn', label: { tr: 'Mi♮ ve Re♮ (E♮ and D♮)', en: 'E♮ and D♮' } },
      { id: 'en-db', label: { tr: 'Mi♮ ve Re♭ (E♮ and D♭)', en: 'E♮ and D♭' } },
      { id: 'eb-dn', label: { tr: 'Mi♭ ve Re♮ (E♭ and D♮)', en: 'E♭ and D♮' } },
    ],
    correctOptionId: 'eb-db',
    answerTitle: { tr: 'Mi♭ ve Re♭ (E♭ and D♭)', en: 'E♭ and D♭' },
    theoryDetail: {
      tr: 'Melodik minör: Çıkıcıda 6 & 7 tizleşir (Re♮, Mi♮) · İnicide doğal minöre döner (Mi♭, Re♭)',
      en: 'Melodic minor raises 6th & 7th ascending (D♮, E♮), and restores key signature descending (E♭, D♭)',
    },
    explanation: {
      tr: 'Melodik minör çıkarken 6. ve 7. dereceleri yükseltir (Re♮, Mi♮), inerken donanımındaki doğal haline geri indirir (Mi♭, Re♭).',
      en: 'Melodic minor raises the 6th and 7th ascending, then returns to the natural minor pitches (E♭ and D♭ in F minor) descending.',
    },
  },
  {
    id: 'g3-intervals-fs-to-d',
    grade: 3,
    levelIds: [6],
    category: 'wide_intervals',
    section: { tr: 'Grade 3 · Aralık Nitelikleri', en: 'Grade 3 · Intervals' },
    prompt: {
      tr: 'Fa♯ (F♯) notasından yukarı doğru Re (D) notasına olan aralığın tam adı nedir?',
      en: 'What is the full name of the interval from F♯ up to D?',
    },
    visualBadgeSymbol: 'F♯ → D',
    sampleNotes: [66, 74],
    options: [
      { id: 'm6', label: { tr: 'Küçük 6’lı (Minor 6th)', en: 'Minor 6th' } },
      { id: 'M6', label: { tr: 'Büyük 6’lı (Major 6th)', en: 'Major 6th' } },
      { id: 'P5', label: { tr: 'Tam 5’li (Perfect 5th)', en: 'Perfect 5th' } },
      { id: 'm7', label: { tr: 'Küçük 7’li (Minor 7th)', en: 'Minor 7th' } },
    ],
    correctOptionId: 'm6',
    answerTitle: { tr: 'Küçük 6’lı (Minor 6th)', en: 'Minor 6th' },
    theoryDetail: {
      tr: 'Fa♯ Majörde 6. derece Re♯ (Büyük 6’lı) · Re natürel yarım ses dar → Küçük 6’lı (8 yarım ton)',
      en: 'In F♯ major the 6th degree is D♯ (major 6th) · D♮ is one semitone smaller → minor 6th (8 semitones)',
    },
    explanation: {
      tr: 'Fa♯’ten Re’ye 6 harf adı vardır (6’lı). Fa♯ Majörde 6. derece Re♯ olduğundan, Re natürel yarım ses küçülür ve Küçük 6’lı olur.',
      en: 'F♯ up to D spans 6 letter names. Since F♯ major has D♯ (major 6th), lowering it to D♮ gives a minor 6th (8 semitones).',
    },
  },
  {
    id: 'g3-terms-allargando',
    grade: 3,
    levelIds: [15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 3 · Terimler & İşaretler', en: 'Grade 3 · Terms & Signs' },
    prompt: {
      tr: '«allargando» ve «alla marcia» terimleri ne anlama gelir?',
      en: 'What do “allargando” and “alla marcia” mean?',
    },
    visualBadgeSymbol: 'allargando · alla marcia',
    options: [
      { id: 'broad-march', label: { tr: 'Genişleyerek (yavaşlayıp güçlenerek) · Marş tarzında', en: 'Broadening · In the style of a march' } },
      { id: 'very-slow-majestic', label: { tr: 'Çok yavaş, vakur · Görkemli', en: 'Very slow, solemn · Majestic' } },
      { id: 'in-time-same', label: { tr: 'Asıl tempoda · Aynı şekilde', en: 'In time · In the same way' } },
      { id: 'fast-always', label: { tr: 'Çok hızlı · Her zaman', en: 'Very fast · Always' } },
    ],
    correctOptionId: 'broad-march',
    answerTitle: { tr: 'Genişleyerek · Marş tarzında', en: 'Broadening · In the style of a march' },
    theoryDetail: {
      tr: 'allargando = broadening · alla marcia = in the style of a march · sempre = always · prestissimo = very fast',
      en: 'allargando = broadening · alla marcia = in the style of a march · sempre = always · prestissimo = very fast',
    },
    explanation: {
      tr: 'Allargando “genişleyerek” (genellikle hafifçe yavaşlayıp sesçe dolgunlaşarak), alla marcia ise “marş tarzında” demektir.',
      en: 'Allargando means broadening (becoming slower and fuller), and alla marcia means in the style of a march.',
    },
  },

  // =========================================================================
  // ABRSM GRADE 4 (Sample Paper 2020 Grade 4)
  // =========================================================================
  {
    id: 'g4-rhythm-9-16',
    grade: 4,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 4 · Bileşik Ölçüler (9/16)', en: 'Grade 4 · Rhythm' },
    prompt: {
      tr: '9/16 ölçüsünde bir ölçüde kaç adet «noktalı sekizlik» (♪.) vuruş vardır?',
      en: 'In 9/16, how many dotted-quaver (♪.) beats are there in a bar?',
    },
    visualBadgeSymbol: '9 / 16',
    options: [
      { id: '2', label: { tr: '2', en: '2' } },
      { id: '3', label: { tr: '3', en: '3' } },
      { id: '4', label: { tr: '4', en: '4' } },
      { id: '9', label: { tr: '9', en: '9' } },
    ],
    correctOptionId: '3',
    answerTitle: { tr: '3 noktalı sekizlik vuruş', en: '3 dotted-quaver beats' },
    theoryDetail: {
      tr: '9/16 = bileşik üç zamanlı · 9 onaltılık ÷ 3 = 3 adet noktalı sekizlik (♪.)',
      en: '9/16 is compound triple · 9 semiquavers ÷ 3 = 3 dotted-quaver (♪.) beats',
    },
    explanation: {
      tr: '9/16 bileşik üç zamanlıdır. 3 onaltılık nota bir noktalı sekizlik eder; 9 ÷ 3 = 3 noktalı sekizlik ana vuruş vardır.',
      en: '9/16 is compound triple: group the 9 semiquavers in threes, giving 3 dotted-quaver beats per bar.',
    },
  },
  {
    id: 'g4-rhythm-simple-to-compound',
    grade: 4,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 4 · Basit ↔ Bileşik Dönüşüm', en: 'Grade 4 · Rhythm' },
    prompt: {
      tr: 'Basit zamandaki 3/4’lük bir ölçü, aynı vuruş sayısını koruyarak bileşik zamana çevrilirse hangi ölçü sayısı elde edilir?',
      en: 'When a bar in simple 3/4 is rewritten in compound time keeping the same number of beats, what is the new time signature?',
    },
    visualBadgeSymbol: '3/4  →  ?',
    options: [
      { id: '6/8', label: { tr: '6/8', en: '6/8' } },
      { id: '9/8', label: { tr: '9/8', en: '9/8' } },
      { id: '12/8', label: { tr: '12/8', en: '12/8' } },
      { id: '3/8', label: { tr: '3/8', en: '3/8' } },
    ],
    correctOptionId: '9/8',
    answerTitle: { tr: '9/8 (Bileşik üç zamanlı)', en: '9/8 (Compound triple)' },
    theoryDetail: {
      tr: '2/4 ↔ 6/8 · 3/4 ↔ 9/8 · 4/4 ↔ 12/8 (üst ×3, alt ×2)',
      en: '2/4 ↔ 6/8 · 3/4 ↔ 9/8 · 4/4 ↔ 12/8 (multiply top by 3, bottom by 2)',
    },
    explanation: {
      tr: 'Basitten bileşiğe geçerken her vuruş noktalı hale gelir: üst rakam 3 ile, alt rakam 2 ile çarpılır (3/4 → 9/8).',
      en: 'To convert simple to compound time, multiply the top number by 3 and the bottom by 2: 3/4 (3 crotchets) becomes 9/8 (3 dotted crotchets).',
    },
  },
  {
    id: 'g4-rhythm-double-dotted',
    grade: 4,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 4 · Çift Noktalı Notalar', en: 'Grade 4 · Rhythm' },
    prompt: {
      tr: 'Çift noktalı bir dörtlük nota (♩..) kaç onaltılık notaya (𝅘𝅥𝅯) eşittir?',
      en: 'How many semiquavers (𝅘𝅥𝅯) is a double-dotted crotchet (♩..) worth?',
    },
    visualBadgeSymbol: '♩.. = ? × 𝅘𝅥𝅯',
    options: [
      { id: '5', label: { tr: '5', en: '5' } },
      { id: '6', label: { tr: '6', en: '6' } },
      { id: '7', label: { tr: '7', en: '7' } },
      { id: '8', label: { tr: '8', en: '8' } },
    ],
    correctOptionId: '7',
    answerTitle: { tr: '7 onaltılık nota', en: '7 semiquavers' },
    theoryDetail: {
      tr: 'Dörtlük (4) + 1. nokta (2) + 2. nokta (1) = 7 onaltılık',
      en: 'Crotchet (4) + 1st dot (2) + 2nd dot (1) = 7 semiquavers',
    },
    explanation: {
      tr: 'İlk nokta notanın yarısını (+2 onaltılık), ikinci nokta ise ilk noktanın yarısını (+1 onaltılık) ekler: 4 + 2 + 1 = 7 onaltılık.',
      en: 'The first dot adds half the note (+2 semiquavers) and the second dot adds half of the first dot (+1): 4 + 2 + 1 = 7 semiquavers.',
    },
  },
  {
    id: 'g4-pitch-enharmonic-bbb',
    grade: 4,
    levelIds: [12],
    category: 'multi_clef_reading',
    section: { tr: 'Grade 4 · Çift Değiştiriciler & Anarmonik', en: 'Grade 4 · Pitch' },
    prompt: {
      tr: 'Si çift bemol (B𝄫) notasının anarmonik (aynı perdeye sahip) eşiti hangisidir?',
      en: 'What is the correct enharmonic equivalent of B double flat (B𝄫)?',
    },
    visualBadgeSymbol: 'B𝄫  =  ?',
    sampleNotes: [69],
    options: [
      { id: 'a', label: { tr: 'La (A♮)', en: 'A♮' } },
      { id: 'as', label: { tr: 'La♯ (A♯)', en: 'A♯' } },
      { id: 'g', label: { tr: 'Sol (G♮)', en: 'G♮' } },
      { id: 'gx', label: { tr: 'Sol çift diyez (G𝄪)', en: 'G double sharp (G𝄪)' } },
    ],
    correctOptionId: 'a',
    answerTitle: { tr: 'La (A♮)', en: 'A♮' },
    theoryDetail: {
      tr: 'Çift bemol (𝄫) notayı 2 yarım ses (1 tam ses) pesleştirir: Si → Si♭ → La',
      en: 'A double flat (𝄫) lowers a note by 2 semitones (1 whole tone): B → B♭ → A',
    },
    explanation: {
      tr: 'Çift bemol (𝄫) notayı iki yarım ses (bir tam ses) aşağı çeker. Si’den iki yarım ses aşağı indiğimizde La (A) tuşuna ulaşırız.',
      en: 'A double flat lowers a pitch by two semitones: B lowered by two semitones sounds the same as A♮.',
    },
  },
  {
    id: 'g4-pitch-alto-clef-line',
    grade: 4,
    levelIds: [12],
    category: 'multi_clef_reading',
    section: { tr: 'Grade 4 · Alto Do Anahtarı', en: 'Grade 4 · Pitch' },
    prompt: {
      tr: 'Alto Do anahtarında (𝄡) Orta Do (C4) dizeğin hangi çizgisindedir?',
      en: 'In the Alto Clef (𝄡), on which line of the stave is Middle C (C4)?',
    },
    visualBadgeSymbol: '𝄡  Alto Clef',
    staffNote: { clef: 'alto', diatonicStep: 4, accidental: null },
    options: [
      { id: 'line-3', label: { tr: '3. çizgi (orta çizgi)', en: '3rd line (middle line)' } },
      { id: 'line-4', label: { tr: '4. çizgi (Tenor anahtarı)', en: '4th line (Tenor clef)' } },
      { id: 'line-2', label: { tr: '2. çizgi', en: '2nd line' } },
      { id: 'ledger-below', label: { tr: 'Alttaki 1. ek çizgi', en: '1st ledger line below' } },
    ],
    correctOptionId: 'line-3',
    answerTitle: { tr: '3. çizgi (Orta çizgi)', en: '3rd line (middle line)' },
    theoryDetail: {
      tr: 'Alto Do anahtarının tam ortası 3. çizgiyi (C4) gösterir · Viyola için kullanılır',
      en: 'The centre of the Alto C-clef points directly to the 3rd line (Middle C) · Used by the viola',
    },
    explanation: {
      tr: 'Alto Do anahtarında orta girinti 3. çizgiyi (Orta Do / C4) işaret eder. 4. çizgide olduğunda Tenor Do anahtarı adını alır.',
      en: 'The Alto clef centres on the 3rd (middle) line, fixing it as Middle C (C4). When centred on the 4th line, it is the Tenor clef.',
    },
  },
  {
    id: 'g4-scales-technical-names',
    grade: 4,
    levelIds: [8],
    category: 'scales',
    section: { tr: 'Grade 4 · Derece Adları', en: 'Grade 4 · Keys & Scales' },
    prompt: {
      tr: 'Sol♯ Armonik Minör (G♯ harmonic minor) gamında «mediant» (3. derece) notası hangisidir?',
      en: 'In the scale of G♯ harmonic minor, which note is the MEDIANT (3rd degree)?',
    },
    visualBadgeSymbol: 'G♯ minor · Mediant (III)',
    options: [
      { id: 'b', label: { tr: 'Si (B)', en: 'B' } },
      { id: 'bs', label: { tr: 'Si♯ (B♯)', en: 'B♯' } },
      { id: 'cs', label: { tr: 'Do♯ (C♯)', en: 'C♯' } },
      { id: 'ds', label: { tr: 'Re♯ (D♯)', en: 'D♯' } },
    ],
    correctOptionId: 'b',
    answerTitle: { tr: 'Si (B)', en: 'B' },
    theoryDetail: {
      tr: 'G♯ minor (5♯: F♯, C♯, G♯, D♯, A♯): G♯(1) – A♯(2) – B(3 / Mediant)',
      en: 'G♯ minor (5♯: F♯, C♯, G♯, D♯, A♯): G♯(1) – A♯(2) – B(3 / Mediant)',
    },
    explanation: {
      tr: 'Mediant gamın 3. derecesidir. Sol♯ Minör 5 diyezlidir (Fa♯, Do♯, Sol♯, Re♯, La♯); 3. derece Si natüreldir (B).',
      en: 'The mediant is the 3rd scale degree. G♯ minor has 5 sharps (F♯, C♯, G♯, D♯, A♯), so its 3rd degree is B.',
    },
  },
  {
    id: 'g4-intervals-dim-aug',
    grade: 4,
    levelIds: [5],
    category: 'perfect_intervals',
    section: { tr: 'Grade 4 · Eksik & Artık Aralıklar', en: 'Grade 4 · Intervals' },
    prompt: {
      tr: 'Tam 4’lü (Perfect 4th) aralığı yarım ses DARALTILIRSA hangi aralık oluşur?',
      en: 'If a Perfect 4th is made one semitone SMALLER, what interval does it become?',
    },
    visualBadgeSymbol: 'P4 − 1 semitone = ?',
    options: [
      { id: 'dim4', label: { tr: 'Eksik 4’lü (Diminished 4th)', en: 'Diminished 4th' } },
      { id: 'min4', label: { tr: 'Küçük 4’lü (Minor 4th)', en: 'Minor 4th' } },
      { id: 'aug4', label: { tr: 'Artık 4’lü (Augmented 4th)', en: 'Augmented 4th' } },
      { id: 'maj3', label: { tr: 'Büyük 3’lü (Major 3rd)', en: 'Major 3rd' } },
    ],
    correctOptionId: 'dim4',
    answerTitle: { tr: 'Eksik 4’lü (Diminished 4th)', en: 'Diminished 4th' },
    theoryDetail: {
      tr: 'Tam (1, 4, 5, 8) aralıklar yarım ses daralınca EKSİK (diminished), genişleyince ARTIK (augmented) olur',
      en: 'Perfect intervals (1, 4, 5, 8) become DIMINISHED when narrowed by a semitone and AUGMENTED when widened',
    },
    explanation: {
      tr: '4’lü ve 5’liler “küçük/büyük” olmaz. Bir Tam 4’lü yarım ses daraltıldığında Eksik 4’lü (diminished 4th) adını alır.',
      en: '4ths and 5ths are never minor or major: narrowing a perfect 4th by a semitone produces a diminished 4th.',
    },
  },
  {
    id: 'g4-chords-subdominant-fsm',
    grade: 4,
    levelIds: [13],
    category: 'chords',
    section: { tr: 'Grade 4 · Ana Üçlüler (I, IV, V)', en: 'Grade 4 · Triads/Chords' },
    prompt: {
      tr: 'Fa♯ Minör (F♯ minor) tonunda «alt çeken» (subdominant / IV) üçlüsünün sesleri nelerdir?',
      en: 'Which notes form the SUBDOMINANT (IV) triad in F♯ minor?',
    },
    visualBadgeSymbol: 'F♯ minor · IV',
    sampleNotes: [59, 62, 66],
    options: [
      { id: 'b-d-fs', label: { tr: 'Si – Re – Fa♯ (B – D – F♯)', en: 'B – D – F♯' } },
      { id: 'fs-a-cs', label: { tr: 'Fa♯ – La – Do♯ (F♯ – A – C♯)', en: 'F♯ – A – C♯' } },
      { id: 'cs-es-gs', label: { tr: 'Do♯ – Mi♯ – Sol♯ (C♯ – E♯ – G♯)', en: 'C♯ – E♯ – G♯' } },
      { id: 'b-ds-fs', label: { tr: 'Si – Re♯ – Fa♯ (B – D♯ – F♯)', en: 'B – D♯ – F♯' } },
    ],
    correctOptionId: 'b-d-fs',
    answerTitle: { tr: 'Si – Re – Fa♯ (B – D – F♯)', en: 'B – D – F♯' },
    theoryDetail: {
      tr: 'Fa♯ Minör (3♯: Fa♯, Do♯, Sol♯) · 4. derece = Si → IV = Si – Re – Fa♯ (minör üçlü)',
      en: 'F♯ minor (3♯: F♯, C♯, G♯) · 4th degree = B → IV = B – D – F♯',
    },
    explanation: {
      tr: 'Subdominant (IV) gamın 4. derecesi üzerine kurulur. Fa♯ Minörün 4. derecesi Si’dir; donanıma göre üçlüsü Si–Re–Fa♯ olur.',
      en: 'The subdominant triad (IV) is built on the 4th degree (B in F♯ minor). Using F♯ minor’s key signature (3 sharps) gives B–D–F♯.',
    },
  },
  {
    id: 'g4-terms-rubato-giocoso',
    grade: 4,
    levelIds: [15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 4 · Terimler & İşaretler', en: 'Grade 4 · Terms & Signs' },
    prompt: {
      tr: '«tempo rubato» ve «giocoso» terimleri ne anlama gelir?',
      en: 'What do “tempo rubato” and “giocoso” mean?',
    },
    visualBadgeSymbol: 'tempo rubato · giocoso',
    options: [
      { id: 'free-playful', label: { tr: 'Esnek tempoyla (zaman özgürlüğü) · Şakacı, neşeli', en: 'With some freedom of time · Playful, merry' } },
      { id: 'in-time-sweet', label: { tr: 'Asıl tempoda · Tatlı', en: 'In time · Sweet' } },
      { id: 'comfy-stately', label: { tr: 'Rahat hızda · Ağırbaşlı', en: 'At a comfortable speed · Slow, stately' } },
      { id: 'before-quick', label: { tr: 'Önceki gibi · Hızlı', en: 'As before · Lively, quick' } },
    ],
    correctOptionId: 'free-playful',
    answerTitle: { tr: 'Zaman özgürlüğüyle · Şakacı, neşeli', en: 'With some freedom of time · Playful, merry' },
    theoryDetail: {
      tr: 'tempo rubato = with some freedom of time · giocoso = playful, merry · amabile = pleasant · sf = forced, accented',
      en: 'tempo rubato = with some freedom of time · giocoso = playful, merry · amabile = pleasant · sf = forced, accented',
    },
    explanation: {
      tr: 'Tempo rubato ifadeyi güçlendirmek için tempoyu hafifçe esnetmeyi; giocoso ise şakacı, neşeli bir karakteri anlatır.',
      en: 'Tempo rubato means “robbed time” (expressive freedom of tempo), and giocoso means playful, merry.',
    },
  },
  {
    id: 'g4-instruments-tf-1',
    grade: 4,
    levelIds: [15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 4 · Orkestra Çalgıları', en: 'Grade 4 · Instruments' },
    prompt: {
      tr: 'Aşağıdaki orkestra çalgısı ifadelerinden hangisi DOĞRUDUR?',
      en: 'Which of the following statements about orchestral instruments is TRUE?',
    },
    visualBadgeSymbol: 'Orchestra · Grade 4',
    options: [
      { id: 'cymbals-indef', label: { tr: 'Ziller (cymbals) belirli perde üretmeyen vurmalı çalgılardır', en: 'Cymbals produce sounds of indefinite pitch' } },
      { id: 'cello-lowest', label: { tr: 'Çello en pes sesli yaylı çalgıdır', en: 'The cello is the lowest-sounding string instrument' } },
      { id: 'bassoon-brass', label: { tr: 'Fagot (bassoon) bir bakır üflemeli çalgıdır', en: 'The bassoon is a brass instrument' } },
      { id: 'arco-bridge', label: { tr: '«arco» köprüye yakın çalmak demektir', en: '“arco” means to play near the bridge' } },
    ],
    correctOptionId: 'cymbals-indef',
    answerTitle: { tr: 'Ziller belirli perde üretmez (indefinite pitch)', en: 'Cymbals produce sounds of indefinite pitch' },
    theoryDetail: {
      tr: 'En pes yaylı = Kontrbas · Fagot = Tahta üflemeli · arco = yayla çal (sul ponticello = köprüye yakın)',
      en: 'Lowest string = Double bass · Bassoon = Woodwind · arco = with the bow (sul ponticello = near the bridge)',
    },
    explanation: {
      tr: 'Ziller belirli nota perdesi üretmez (timpani ve ksilofon belirli perdelidir). En pes yaylı kontrbas, fagot tahta üflemeli, arco ise “yayla” demektir.',
      en: 'Cymbals are unpitched percussion (indefinite pitch). The double bass is lower than the cello, the bassoon is a woodwind, and arco means with the bow.',
    },
  },

  // =========================================================================
  // ABRSM GRADE 5 (Sample Paper 2020 Grade 5)
  // =========================================================================
  {
    id: 'g5-rhythm-breve-crotchets',
    grade: 5,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 5 · Ritim & Breve', en: 'Grade 5 · Rhythm' },
    prompt: {
      tr: 'Bir «breve» (çift birlik nota, 𝅜) kaç dörtlük notaya (♩) eşittir?',
      en: 'A breve (double whole note, 𝅜) is equal to how many crotchets (♩)?',
    },
    visualBadgeSymbol: '𝅜  =  ? × ♩',
    options: [
      { id: '4', label: { tr: '4', en: '4' } },
      { id: '6', label: { tr: '6', en: '6' } },
      { id: '8', label: { tr: '8', en: '8' } },
      { id: '16', label: { tr: '16', en: '16' } },
    ],
    correctOptionId: '8',
    answerTitle: { tr: '8 dörtlük nota', en: '8 crotchets' },
    theoryDetail: {
      tr: '1 breve = 2 birlik (semibreve) = 4 ikilik (minim) = 8 dörtlük (crotchet)',
      en: '1 breve = 2 semibreves = 4 minims = 8 crotchets',
    },
    explanation: {
      tr: 'Breve iki birlik nota değerindedir. Bir birlik 4 dörtlük olduğuna göre bir breve 2 × 4 = 8 dörtlük vuruş sürer.',
      en: 'A breve lasts as long as two semibreves: 2 × 4 = 8 crotchets.',
    },
  },
  {
    id: 'g5-rhythm-6-16',
    grade: 5,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 5 · Bileşik & Aksak Ölçüler', en: 'Grade 5 · Rhythm' },
    prompt: {
      tr: '6/16 ölçüsünde bir ölçüde kaç «noktalı sekizlik» (♪.) vuruş vardır?',
      en: 'In 6/16, how many dotted-quaver (♪.) beats are there in a bar?',
    },
    visualBadgeSymbol: '6 / 16',
    options: [
      { id: '2', label: { tr: '2', en: '2' } },
      { id: '3', label: { tr: '3', en: '3' } },
      { id: '4', label: { tr: '4', en: '4' } },
      { id: '6', label: { tr: '6', en: '6' } },
    ],
    correctOptionId: '2',
    answerTitle: { tr: '2 noktalı sekizlik vuruş', en: '2 dotted-quaver beats' },
    theoryDetail: {
      tr: '6/16 = bileşik iki zamanlı (compound duple) · 6 ÷ 3 = 2 noktalı sekizlik',
      en: '6/16 is compound duple · 6 semiquavers ÷ 3 = 2 dotted-quaver beats',
    },
    explanation: {
      tr: '6/16 bileşik iki zamanlıdır; 6 onaltılık üçer üçer gruplanır ve 2 adet noktalı sekizlik (♪.) vuruş oluşturur.',
      en: '6/16 is compound duple: 6 semiquavers split into 2 groups of 3, giving 2 dotted-quaver beats per bar.',
    },
  },
  {
    id: 'g5-rhythm-irregular',
    grade: 5,
    levelIds: [2, 9],
    category: 'rhythm',
    section: { tr: 'Grade 5 · Aksak (Düzensiz) Ölçüler', en: 'Grade 5 · Rhythm' },
    prompt: {
      tr: 'Hangi ölçü sayısı «aksak / düzensiz» (irregular) zaman olarak sınıflandırılır?',
      en: 'Which of the following time signatures is classified as IRREGULAR time?',
    },
    visualBadgeSymbol: 'Irregular Time',
    options: [
      { id: '7/8', label: { tr: '7/8 (2+2+3 veya 3+2+2)', en: '7/8 (irregular septuple)' } },
      { id: '6/8', label: { tr: '6/8 (Bileşik iki zamanlı)', en: '6/8 (Compound duple)' } },
      { id: '9/4', label: { tr: '9/4 (Bileşik üç zamanlı)', en: '9/4 (Compound triple)' } },
      { id: '12/8', label: { tr: '12/8 (Bileşik dört zamanlı)', en: '12/8 (Compound quadruple)' } },
    ],
    correctOptionId: '7/8',
    answerTitle: { tr: '7/8 (Aksak / Irregular)', en: '7/8 (Irregular time)' },
    theoryDetail: {
      tr: 'Grade 5 aksak ölçüler: 5/4, 5/8, 7/4, 7/8 (2, 3 veya 4 eşit vuruşa bölünemez)',
      en: 'Grade 5 irregular times: 5/4, 5/8, 7/4, 7/8 (cannot divide into equal duple/triple/quadruple beats)',
    },
    explanation: {
      tr: '5 ve 7 vuruşlu ölçüler (5/4, 5/8, 7/8) eşit ikili veya üçlü ana vuruşlara bölünemediği için aksak (irregular) zaman sayılır.',
      en: 'Time signatures with 5 or 7 on top (5/4, 5/8, 7/8) are irregular because they combine unequal groups of 2 and 3.',
    },
  },
  {
    id: 'g5-pitch-transposing-clarinet-a',
    grade: 5,
    levelIds: [12],
    category: 'multi_clef_reading',
    section: { tr: 'Grade 5 · Transpoze Çalgılar', en: 'Grade 5 · Pitch & Transposition' },
    prompt: {
      tr: 'La Klarnet (Clarinet in A) için yazılmış bir parti, konser perdesinde (concert pitch) nasıl tınlar?',
      en: 'How does a part written for the Clarinet in A sound at concert pitch?',
    },
    visualBadgeSymbol: 'Clarinet in A',
    options: [
      { id: 'down-m3', label: { tr: 'Küçük 3’lü daha PES (down a minor 3rd)', en: 'A minor 3rd lower' } },
      { id: 'down-M2', label: { tr: 'Büyük 2’li daha PES (Si♭ Klarnet)', en: 'A major 2nd lower' } },
      { id: 'down-P5', label: { tr: 'Tam 5’li daha PES (Fa Korno)', en: 'A perfect 5th lower' } },
      { id: 'up-m3', label: { tr: 'Küçük 3’lü daha TİZ', en: 'A minor 3rd higher' } },
    ],
    correctOptionId: 'down-m3',
    answerTitle: { tr: 'Küçük 3’lü daha pes (down a minor 3rd)', en: 'Down a minor 3rd' },
    theoryDetail: {
      tr: 'La Klarnet = −m3 · Si♭ Klarnet/Trompet = −B2 · Fa Korno = −T5 (Yazılan Do, çalgının adını tınlatır)',
      en: 'Clarinet in A = down m3 · Clarinet/Trumpet in B♭ = down M2 · Horn in F = down P5',
    },
    explanation: {
      tr: 'Transpoze çalgılarda yazılan Do, çalgının adındaki sesi verir. La Klarnet’te yazılan C, 3 yarım ses (küçük 3’lü) aşağıdaki A olarak tınlar.',
      en: 'When a Clarinet in A plays written C, it sounds concert A—a minor 3rd lower than written.',
    },
  },
  {
    id: 'g5-keys-eb-minor',
    grade: 5,
    levelIds: [7],
    category: 'key_signatures',
    section: { tr: 'Grade 5 · 6 Diyez / 6 Bemol', en: 'Grade 5 · Keys & Scales' },
    prompt: {
      tr: 'Mi♭ Minör (E♭ minor) tonunun donanımında kaç bemol vardır?',
      en: 'How many flats are in the key signature of E♭ minor?',
    },
    keySignature: { clef: 'treble', accidentals: 'flat', count: 6, mode: 'minor' },
    options: [
      { id: '4f', label: { tr: '4 bemol', en: '4 flats' } },
      { id: '5f', label: { tr: '5 bemol', en: '5 flats' } },
      { id: '6f', label: { tr: '6 bemol (Si♭–Mi♭–La♭–Re♭–Sol♭–Do♭)', en: '6 flats (B♭–E♭–A♭–D♭–G♭–C♭)' } },
      { id: '3f', label: { tr: '3 bemol', en: '3 flats' } },
    ],
    correctOptionId: '6f',
    answerTitle: { tr: '6 bemol (Sol♭ Majör’ün ilgili minörü)', en: '6 flats (relative minor of G♭ major)' },
    theoryDetail: {
      tr: '6 diyez = Fa♯ Majör / Re♯ Minör · 6 bemol = Sol♭ Majör / Mi♭ Minör',
      en: '6 sharps = F♯ major / D♯ minor · 6 flats = G♭ major / E♭ minor',
    },
    explanation: {
      tr: 'Mi♭ Minör’den küçük 3’lü yukarı çıktığımızda Sol♭ Majör’ü buluruz; her ikisinin donanımında 6 bemol bulunur.',
      en: 'E♭ minor is the relative minor of G♭ major, so its key signature has 6 flats: B♭, E♭, A♭, D♭, G♭, and C♭.',
    },
  },
  {
    id: 'g5-intervals-compound-m10',
    grade: 5,
    levelIds: [6],
    category: 'wide_intervals',
    section: { tr: 'Grade 5 · Bileşik Aralıklar', en: 'Grade 5 · Compound Intervals' },
    prompt: {
      tr: '«Bileşik Tam 5’li» (Compound Perfect 5th) aralığının sayısal karşılığı nedir?',
      en: 'What is the interval number of a “Compound Perfect 5th”?',
    },
    visualBadgeSymbol: 'Octave + P5 = ?',
    sampleNotes: [60, 79],
    options: [
      { id: '11th', label: { tr: 'Tam 11’li (Perfect 11th)', en: 'Perfect 11th' } },
      { id: '12th', label: { tr: 'Tam 12’li (Perfect 12th)', en: 'Perfect 12th' } },
      { id: '13th', label: { tr: 'Tam 13’lü (13th)', en: '13th' } },
      { id: '10th', label: { tr: '10’lu (10th)', en: '10th' } },
    ],
    correctOptionId: '12th',
    answerTitle: { tr: 'Tam 12’li (Perfect 12th)', en: 'Perfect 12th' },
    theoryDetail: {
      tr: 'Bileşik aralık numarası = basit aralık + 7 · 5 + 7 = 12 (2’li→9’lu, 3’lü→10’lu, 4’lü→11’li, 5’li→12’li)',
      en: 'Compound number = simple number + 7 · 5 + 7 = 12 (2nd→9th, 3rd→10th, 4th→11th, 5th→12th)',
    },
    explanation: {
      tr: 'Bir oktav üstüne çıkıldığında harf adları 7 artar (8 değil, çünkü birleşim notası ortak sayılır): 5 + 7 = Tam 12’li.',
      en: 'Adding an octave adds 7 to the interval number (not 8): 5 + 7 = 12, so a compound perfect 5th is a perfect 12th.',
    },
  },
  {
    id: 'g5-chords-inversions-abc',
    grade: 5,
    levelIds: [13, 18],
    category: 'chords',
    section: { tr: 'Grade 5 · Akor Çevrimleri (a / b / c)', en: 'Grade 5 · Chords' },
    prompt: {
      tr: 'Do Minör (C minor) tonunda bas partisinde «Sol (G)» sesi bulunan Do–Mi♭–Sol akoru harfli çevrim simgesiyle nasıl yazılır?',
      en: 'In C minor, how is the tonic triad (C–E♭–G) written in letter inversion notation when G is the lowest (bass) note?',
    },
    visualBadgeSymbol: 'C minor · Bass = G',
    sampleNotes: [55, 60, 63],
    options: [
      { id: 'Ia', label: { tr: 'Ia (Kök durum)', en: 'Ia (Root position)' } },
      { id: 'Ib', label: { tr: 'Ib (1. çevrim)', en: 'Ib (1st inversion)' } },
      { id: 'Ic', label: { tr: 'Ic (2. çevrim)', en: 'Ic (2nd inversion)' } },
      { id: 'Va', label: { tr: 'Va (Dominant kök)', en: 'Va (Dominant root)' } },
    ],
    correctOptionId: 'Ic',
    answerTitle: { tr: 'Ic (Tonik 2. çevrim / 6/4)', en: 'Ic (Tonic 2nd inversion)' },
    theoryDetail: {
      tr: 'a = kök basta (Do) · b = 3’lü basta (Mi♭) · c = 5’li basta (Sol)',
      en: 'a = root in bass (C) · b = 3rd in bass (E♭) · c = 5th in bass (G)',
    },
    explanation: {
      tr: 'Klasik armoni gösteriminde a = kök durum, b = 1. çevrim (3’lü basta), c = 2. çevrim (5’li basta) demektir. Sol 5’li olduğu için Ic yazılır.',
      en: 'In classical chord inversion notation, a = root in bass, b = 3rd in bass, and c = 5th in bass. With G (the 5th of C–E♭–G) in the bass, the chord is Ic.',
    },
  },
  {
    id: 'g5-cadences-identification',
    grade: 5,
    levelIds: [14, 18],
    category: 'cadences',
    section: { tr: 'Grade 5 · Kadanslar', en: 'Grade 5 · Cadences' },
    prompt: {
      tr: 'Bir cümle «IV → I» (Alt Çeken → Tonik) akor yürüyüşüyle bitiyorsa bu kadansın adı nedir?',
      en: 'What is the name of a cadence formed by the chord progression IV → I?',
    },
    visualBadgeSymbol: 'IV  →  I',
    options: [
      { id: 'perfect', label: { tr: 'Tam Kadans (Perfect: V → I)', en: 'Perfect cadence' } },
      { id: 'plagal', label: { tr: 'Plagal Kadans (Plagal: IV → I)', en: 'Plagal cadence' } },
      { id: 'imperfect', label: { tr: 'Yarım Kadans (Imperfect: x → V)', en: 'Imperfect cadence' } },
      { id: 'interrupted', label: { tr: 'Kırık Kadans (Interrupted: V → VI)', en: 'Interrupted cadence' } },
    ],
    correctOptionId: 'plagal',
    answerTitle: { tr: 'Plagal Kadans (IV → I)', en: 'Plagal cadence (IV → I)' },
    theoryDetail: {
      tr: 'Tam = V→I · Plagal (“Amin”) = IV→I · Yarım = I/II/IV→V · Kırık = V→VI',
      en: 'Perfect = V→I · Plagal (“Amen”) = IV→I · Imperfect = I/II/IV→V · Interrupted = V→VI',
    },
    explanation: {
      tr: 'IV → I yürüyüşü yumuşak, dingin bitişli «Plagal Kadans» (Amin kadansı) olarak adlandırılır.',
      en: 'IV → I is the plagal cadence (often called the “Amen” cadence), resolving gently from subdominant to tonic.',
    },
  },
  {
    id: 'g5-terms-morendo-mesto',
    grade: 5,
    levelIds: [15],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 5 · Terimler & İfade', en: 'Grade 5 · Terms & Signs' },
    prompt: {
      tr: '«morendo», «largamente» ve «mesto» terimleri sırasıyla ne anlama gelir?',
      en: 'What do “morendo”, “largamente”, and “mesto” mean respectively?',
    },
    visualBadgeSymbol: 'morendo · largamente · mesto',
    options: [
      { id: 'die-broad-sad', label: { tr: 'Sönerek · Geniş/ağırbaşlı · Hüzünlü', en: 'Dying away · Broadly · Sad' } },
      { id: 'louder-maj-calm', label: { tr: 'Güçlenerek · Görkemli · Sakin', en: 'Getting louder · Majestic · Calm' } },
      { id: 'playful-exp-less', label: { tr: 'Şakacı · İfadeli · Daha az', en: 'Playful · Expressive · Less' } },
      { id: 'agit-solemn-slow', label: { tr: 'Telaşlı · Vakur · Oldukça yavaş', en: 'Agitated · Solemn · Rather slow' } },
    ],
    correctOptionId: 'die-broad-sad',
    answerTitle: { tr: 'Sönerek · Geniş · Hüzünlü', en: 'Dying away · Broadly · Sad' },
    theoryDetail: {
      tr: 'morendo = dying away · largamente = broadly · mesto = sad · leggiero = lightly',
      en: 'morendo = dying away · largamente = broadly · mesto = sad · leggiero = lightly',
    },
    explanation: {
      tr: 'Morendo sesin ve hızın sönerek kaybolmasını, largamente geniş ve görkemli icrayı, mesto ise hüzünlü ifadeyi belirtir.',
      en: 'Morendo means dying away, largamente means broadly, and mesto means sad.',
    },
  },
  {
    id: 'g5-voices-instruments',
    grade: 5,
    levelIds: [15, 18],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 5 · İnsan Sesleri & Çalgılar', en: 'Grade 5 · Voices & Instruments' },
    prompt: {
      tr: 'İnsan seslerinin EN TİZDEN EN PESE doğru standart sıralaması hangisidir?',
      en: 'Which option lists the six standard voice types in order from HIGHEST to LOWEST?',
    },
    visualBadgeSymbol: 'Voice Ranges ↓',
    options: [
      {
        id: 'correct-order',
        label: { tr: 'Soprano → Mezzo-soprano → Alto → Tenor → Bariton → Bas', en: 'Soprano → Mezzo-soprano → Alto → Tenor → Baritone → Bass' },
      },
      {
        id: 'w1',
        label: { tr: 'Mezzo-soprano → Soprano → Alto → Tenor → Bariton → Bas', en: 'Mezzo-soprano → Soprano → Alto → Tenor → Baritone → Bass' },
      },
      {
        id: 'w2',
        label: { tr: 'Soprano → Alto → Mezzo-soprano → Bariton → Tenor → Bas', en: 'Soprano → Alto → Mezzo-soprano → Baritone → Tenor → Bass' },
      },
      {
        id: 'w3',
        label: { tr: 'Soprano → Mezzo-soprano → Tenor → Alto → Bariton → Bas', en: 'Soprano → Mezzo-soprano → Tenor → Alto → Baritone → Bass' },
      },
    ],
    correctOptionId: 'correct-order',
    answerTitle: {
      tr: 'Soprano → Mezzo-soprano → Alto → Tenor → Bariton → Bas',
      en: 'Soprano → Mezzo-soprano → Alto → Tenor → Baritone → Bass',
    },
    theoryDetail: {
      tr: 'Kadın sesleri: Soprano > Mezzo-soprano > Alto · Erkek sesleri: Tenor > Bariton > Bas',
      en: 'Female voices: Soprano > Mezzo-soprano > Alto · Male voices: Tenor > Baritone > Bass',
    },
    explanation: {
      tr: 'Mezzo-soprano, soprano ile alto arasında yer alır; bariton ise tenor ile bas arasındadır.',
      en: 'Mezzo-soprano sits between soprano and alto; baritone sits between tenor and bass.',
    },
  },
  {
    id: 'g5-context-leggiero-ornament',
    grade: 5,
    levelIds: [15, 18],
    category: 'dynamics_articulation',
    section: { tr: 'Grade 5 · Süslemeler & Bağlam', en: 'Grade 5 · Ornaments & Context' },
    prompt: {
      tr: 'Üstünde eğik çizgi bulunan ve asıl notadan hemen önce olabildiğince hızlı çalınan süsleme notasına ne ad verilir?',
      en: 'What is the name of the grace note written with a slash through its stem, played as quickly as possible before the main note?',
    },
    visualBadgeSymbol: 'Acciaccatura vs Appoggiatura',
    options: [
      { id: 'acciaccatura', label: { tr: 'Acciaccatura (Çarpma / Crushed note)', en: 'Acciaccatura' } },
      { id: 'appoggiatura', label: { tr: 'Appoggiatura (Dayanma notası)', en: 'Appoggiatura' } },
      { id: 'trill', label: { tr: 'Tril (Trill)', en: 'Trill' } },
      { id: 'turn', label: { tr: 'Grup (Upper turn)', en: 'Upper turn' } },
    ],
    correctOptionId: 'acciaccatura',
    answerTitle: { tr: 'Acciaccatura (Çarpma)', en: 'Acciaccatura' },
    theoryDetail: {
      tr: 'Acciaccatura = çizgili küçük nota (çok hızlı) · Appoggiatura = çizgisiz, vuruş üstünde asıl notanın yarısını alır',
      en: 'Acciaccatura = slashed grace note (crushed, very quick) · Appoggiatura = unslashed, played on the beat taking half the main note',
    },
    explanation: {
      tr: 'Acciaccatura (çarpma), sapında eğik çizgi taşır ve olabildiğince çabuk çalınır. Çizgisiz olan appoggiatura ise vuruş üstünde belirgin süre alır.',
      en: 'An acciaccatura has a diagonal stroke through its stem and is played as quickly as possible; an appoggiatura has no stroke and leans on the beat.',
    },
  },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const lastUsedByLevel = new Map<LevelId, string>();

/**
 * Generates an authentic bilingual ABRSM Grade 1–5 theory question mapped to the given level.
 * Returns null if the level has no theory templates registered.
 */
export function generateAbrsmTheoryQuestion(
  levelId: LevelId,
  lang: Language = getLanguage()
): EarQuestion | null {
  const pool = ABRSM_THEORY_BANK.filter((item) => item.levelIds.includes(levelId));
  if (pool.length === 0) return null;

  const prevId = lastUsedByLevel.get(levelId);
  const filtered = prevId && pool.length > 1 ? pool.filter((item) => item.id !== prevId) : pool;
  const template = filtered[Math.floor(Math.random() * filtered.length)];
  lastUsedByLevel.set(levelId, template.id);

  const en = lang === 'en';
  const isTrueFalse = template.options.length === 2 && template.options[0].id === 'true';
  const orderedSeeds = isTrueFalse ? template.options : shuffle(template.options);

  const options: AnswerOption[] = orderedSeeds.map((opt, idx) => ({
    id: opt.id,
    label: en ? opt.label.en : opt.label.tr,
    sublabel: opt.sublabel ? (en ? opt.sublabel.en : opt.sublabel.tr) : undefined,
    letter: isTrueFalse ? undefined : LETTERS[idx],
  }));

  let spelledNote: SpelledStaffNote | undefined;
  let clef: ClefType | undefined;
  let hideClefLabel: boolean | undefined;

  if (template.staffNote) {
    clef = template.staffNote.clef;
    hideClefLabel = template.staffNote.hideClefLabel;
    spelledNote = buildSpelledStaffNote(
      template.staffNote.clef,
      template.staffNote.diatonicStep,
      template.staffNote.accidental ?? null,
      lang
    );
  } else if (template.keySignature) {
    clef = template.keySignature.clef;
  }

  return {
    id: `q-abrsm-${template.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    levelId,
    kind: 'abrsm_theory',
    category: template.category,
    abrsmGrade: template.grade,
    abrsmSection: en ? template.section.en : template.section.tr,
    prompt: en ? template.prompt.en : template.prompt.tr,
    statementText: template.statement ? (en ? template.statement.en : template.statement.tr) : undefined,
    visualBadgeSymbol: template.visualBadgeSymbol,
    clef,
    hideClefLabel,
    spelledNote,
    keySignature: template.keySignature
      ? {
          accidentals: template.keySignature.accidentals,
          count: template.keySignature.count,
          mode: template.keySignature.mode,
        }
      : undefined,
    notes: template.sampleNotes ?? (spelledNote ? [spelledNote.midi] : []),
    defaultPlayback: template.sampleNotes && template.sampleNotes.length > 2 ? 'harmonic' : 'melodic',
    options,
    correctOptionId: template.correctOptionId,
    answerTitle: en ? template.answerTitle.en : template.answerTitle.tr,
    theoryDetail: en ? template.theoryDetail.en : template.theoryDetail.tr,
    miyoHintText: en ? template.explanation.en : template.explanation.tr,
    rootLabel: en ? `Grade ${template.grade}` : `${template.grade}. Kademe`,
    presentationBadge: en ? template.section.en : template.section.tr,
  };
}
