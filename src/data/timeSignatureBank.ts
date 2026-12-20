import { getLanguage, Language } from '../i18n';
import { RhythmMeasureGroup, TimeSignatureQuestionData } from '../types/music';

// Compact, mathematically exact group builders (all values in quarter-note beats)
const gWhole = (): RhythmMeasureGroup => ({
  items: [{ value: 'whole', beats: 4 }],
  totalBeats: 4,
  breakdownLabel: '4',
});

const gHalf = (): RhythmMeasureGroup => ({
  items: [{ value: 'half', beats: 2 }],
  totalBeats: 2,
  breakdownLabel: '2',
});

const gDottedHalf = (): RhythmMeasureGroup => ({
  items: [{ value: 'dotted_half', beats: 3 }],
  totalBeats: 3,
  breakdownLabel: '3',
});

const gQuarter = (): RhythmMeasureGroup => ({
  items: [{ value: 'quarter', beats: 1 }],
  totalBeats: 1,
  breakdownLabel: '1',
});

const gDottedQuarter = (): RhythmMeasureGroup => ({
  items: [{ value: 'dotted_quarter', beats: 1.5 }],
  totalBeats: 1.5,
  breakdownLabel: '1.5',
});

const gEighthSingle = (): RhythmMeasureGroup => ({
  items: [{ value: 'eighth', beats: 0.5 }],
  totalBeats: 0.5,
  breakdownLabel: '0.5',
});

const gTwoEighths = (): RhythmMeasureGroup => ({
  items: [
    { value: 'eighth', beats: 0.5 },
    { value: 'eighth', beats: 0.5 },
  ],
  totalBeats: 1,
  breakdownLabel: '1',
});

const gFourSixteenths = (): RhythmMeasureGroup => ({
  items: [
    { value: 'sixteenth', beats: 0.25 },
    { value: 'sixteenth', beats: 0.25 },
    { value: 'sixteenth', beats: 0.25 },
    { value: 'sixteenth', beats: 0.25 },
  ],
  totalBeats: 1,
  breakdownLabel: '1',
});

const gAnkara = (): RhythmMeasureGroup => ({
  items: [
    { value: 'eighth', beats: 0.5 },
    { value: 'sixteenth', beats: 0.25 },
    { value: 'sixteenth', beats: 0.25 },
  ],
  totalBeats: 1,
  breakdownLabel: '1',
});

const gKaraman = (): RhythmMeasureGroup => ({
  items: [
    { value: 'sixteenth', beats: 0.25 },
    { value: 'sixteenth', beats: 0.25 },
    { value: 'eighth', beats: 0.5 },
  ],
  totalBeats: 1,
  breakdownLabel: '1',
});

const gDottedEighthSixteenth = (): RhythmMeasureGroup => ({
  items: [
    { value: 'dotted_eighth', beats: 0.75 },
    { value: 'sixteenth', beats: 0.25 },
  ],
  totalBeats: 1,
  breakdownLabel: '1',
});

const gEighthTriplet = (lang: Language = 'tr'): RhythmMeasureGroup => ({
  items: [
    { value: 'eighth', beats: 1 / 3 },
    { value: 'eighth', beats: 1 / 3 },
    { value: 'eighth', beats: 1 / 3 },
  ],
  totalBeats: 1,
  triplet: true,
  breakdownLabel: lang === 'en' ? '1 (Triplet)' : '1 (3’leme)',
});

const gQuarterTriplet = (lang: Language = 'tr'): RhythmMeasureGroup => ({
  items: [
    { value: 'quarter', beats: 2 / 3 },
    { value: 'quarter', beats: 2 / 3 },
    { value: 'quarter', beats: 2 / 3 },
  ],
  totalBeats: 2,
  triplet: true,
  breakdownLabel: lang === 'en' ? '2 (Triplet)' : '2 (3’leme)',
});

interface TimeSignatureCopy {
  formulaText: string;
  mathProof: string;
  tip: string;
}

const EN_TIME_SIGNATURE_COPY: Record<string, TimeSignatureCopy> = {
  ts_e_44_whole: {
    formulaText: 'Semibreve = 4 crotchet beats',
    mathProof: '4 = 4 beats → 4/4',
    tip: 'An open stemless semibreve fills 4 crotchet beats on its own.',
  },
  ts_e_44_half_half: {
    formulaText: 'Minim (2) + Minim (2)',
    mathProof: '2 + 2 = 4 beats → 4/4',
    tip: 'Each minim lasts 2 beats; two minims add up to 4 crotchet beats (4/4).',
  },
  ts_e_44_half_q_q: {
    formulaText: 'Minim (2) + Crotchet (1) + Crotchet (1)',
    mathProof: '2 + 1 + 1 = 4 beats → 4/4',
    tip: 'A minim gives 2 beats and two crotchets add 1 beat each: 4/4.',
  },
  ts_e_44_four_q: {
    formulaText: '4 Crotchets (1 + 1 + 1 + 1)',
    mathProof: '1 + 1 + 1 + 1 = 4 beats → 4/4',
    tip: 'Each filled crotchet equals 1 beat; 4 crotchets complete a 4/4 bar.',
  },
  ts_e_34_half_q: {
    formulaText: 'Minim (2) + Crotchet (1)',
    mathProof: '2 + 1 = 3 beats → 3/4',
    tip: 'A minim (2 beats) plus a crotchet (1 beat) creates a 3/4 waltz bar.',
  },
  ts_e_34_three_q: {
    formulaText: '3 Crotchets (1 + 1 + 1)',
    mathProof: '1 + 1 + 1 = 3 beats → 3/4',
    tip: 'Three crotchets add up to 3 crotchet beats: 3/4 time.',
  },
  ts_e_34_q_half: {
    formulaText: 'Crotchet (1) + Minim (2)',
    mathProof: '1 + 2 = 3 beats → 3/4',
    tip: 'A crotchet (1 beat) followed by a minim (2 beats) equals 3/4.',
  },
  ts_e_24_half: {
    formulaText: 'Minim = 2 crotchet beats',
    mathProof: '2 = 2 beats → 2/4',
    tip: 'A single hollow stemmed minim lasts 2 beats, filling a 2/4 bar.',
  },
  ts_e_24_two_q: {
    formulaText: 'Crotchet (1) + Crotchet (1)',
    mathProof: '1 + 1 = 2 beats → 2/4',
    tip: 'Two crotchets form a steady 2-beat march bar in 2/4.',
  },
  ts_m_34_dotted_half: {
    formulaText: 'Dotted Minim (2 + 1 = 3 beats)',
    mathProof: '3 = 3 beats → 3/4',
    tip: 'A dot adds half the note’s value: minim (2) + half of it (1) = 3 beats (3/4).',
  },
  ts_m_44_dotted_half_q: {
    formulaText: 'Dotted Minim (3) + Crotchet (1)',
    mathProof: '3 + 1 = 4 beats → 4/4',
    tip: 'A dotted minim (3 beats) plus a crotchet (1 beat) equals 4/4.',
  },
  ts_m_24_dotted_q_eighth: {
    formulaText: 'Dotted Crotchet (1.5) + Quaver (0.5)',
    mathProof: '1.5 + 0.5 = 2 beats → 2/4',
    tip: 'A dotted crotchet (1.5 beats) paired with a single quaver (0.5) makes 2/4.',
  },
  ts_m_34_dotted_q_eighth_q: {
    formulaText: 'Dotted Crotchet (1.5) + Quaver (0.5) + Crotchet (1)',
    mathProof: '1.5 + 0.5 + 1 = 3 beats → 3/4',
    tip: 'Dotted crotchet + quaver (2 beats) plus a crotchet (1 beat) equals 3/4.',
  },
  ts_m_44_dotted_q_eighth_half: {
    formulaText: 'Dotted Crotchet (1.5) + Quaver (0.5) + Minim (2)',
    mathProof: '1.5 + 0.5 + 2 = 4 beats → 4/4',
    tip: 'The first two notes (1.5 + 0.5 = 2) plus the minim (2) give 4/4.',
  },
  ts_m_24_eighths_sixteenths: {
    formulaText: '2 Quavers (1) + 4 Semiquavers (1)',
    mathProof: '1 + 1 = 2 beats → 2/4',
    tip: 'Two beamed quavers equal 1 beat and four semiquavers equal 1 beat: 2/4.',
  },
  ts_m_34_q_eighths_sixteenths: {
    formulaText: 'Crotchet (1) + 2 Quavers (1) + 4 Semiquavers (1)',
    mathProof: '1 + 1 + 1 = 3 beats → 3/4',
    tip: 'Each group fills 1 full crotchet beat; 3 groups complete a 3/4 bar.',
  },
  ts_m_44_half_eighths_ankara: {
    formulaText: 'Minim (2) + 2 Quavers (1) + Quaver + 2 Semiquavers (1)',
    mathProof: '2 + 1 + 1 = 4 beats → 4/4',
    tip: 'Minim (2), two quavers (1), and one quaver + two semiquavers (1) total 4/4.',
  },
  ts_m_34_karaman_q_eighths: {
    formulaText: '2 Semiquavers + Quaver (1) + Crotchet (1) + 2 Quavers (1)',
    mathProof: '1 + 1 + 1 = 3 beats → 3/4',
    tip: 'Two semiquavers + one quaver equal 1 beat; with a crotchet and two quavers that’s 3/4.',
  },
  ts_h_24_triplet_q: {
    formulaText: 'Quaver Triplet (1) + Crotchet (1)',
    mathProof: '1 (Triplet) + 1 = 2 beats → 2/4',
    tip: 'A quaver triplet (3 quavers marked with “3”) takes 1 crotchet beat: 1 + 1 = 2/4.',
  },
  ts_h_24_dotted8_16_triplet: {
    formulaText: 'Dotted Quaver + Semiquaver (1) + Quaver Triplet (1)',
    mathProof: '1 + 1 (Triplet) = 2 beats → 2/4',
    tip: 'Dotted quaver (0.75) + semiquaver (0.25) = 1 beat; a quaver triplet is 1 beat: 2/4.',
  },
  ts_h_24_quarter_triplet: {
    formulaText: 'Crotchet Triplet (3 crotchets in 2 beats)',
    mathProof: '2 (Crotchet Triplet) = 2 beats → 2/4',
    tip: 'A crotchet triplet fits 3 crotchets into the time of 2 beats, filling a 2/4 bar.',
  },
  ts_h_34_half_triplet: {
    formulaText: 'Minim (2) + Quaver Triplet (1)',
    mathProof: '2 + 1 (Triplet) = 3 beats → 3/4',
    tip: 'A minim lasts 2 beats and a quaver triplet lasts 1 beat: 2 + 1 = 3/4.',
  },
  ts_h_34_dotted_q_8_triplet: {
    formulaText: 'Dotted Crotchet (1.5) + Quaver (0.5) + Quaver Triplet (1)',
    mathProof: '1.5 + 0.5 + 1 (Triplet) = 3 beats → 3/4',
    tip: 'Dotted crotchet + quaver (2 beats) plus a quaver triplet (1 beat) total 3/4.',
  },
  ts_h_34_quarter_triplet_q: {
    formulaText: 'Crotchet Triplet (2) + Crotchet (1)',
    mathProof: '2 (Crotchet Triplet) + 1 = 3 beats → 3/4',
    tip: 'A crotchet triplet spans 2 beats and the final crotchet adds 1 beat: 3/4.',
  },
  ts_h_44_dotted_q_8_triplet_16s: {
    formulaText: 'Dotted Crotchet (1.5) + Quaver (0.5) + Quaver Triplet (1) + 4 Semiquavers (1)',
    mathProof: '1.5 + 0.5 + 1 + 1 = 4 beats → 4/4',
    tip: '1.5 + 0.5 = 2 beats; adding a quaver triplet (1) and four semiquavers (1) makes 4/4.',
  },
  ts_h_44_half_dotted8_16_triplet: {
    formulaText: 'Minim (2) + Dotted Quaver + Semiquaver (1) + Quaver Triplet (1)',
    mathProof: '2 + 1 + 1 (Triplet) = 4 beats → 4/4',
    tip: 'Minim (2), dotted quaver + semiquaver (1), and a quaver triplet (1) total 4/4.',
  },
  ts_h_44_quarter_triplet_ankara_q: {
    formulaText: 'Crotchet Triplet (2) + Quaver + 2 Semiquavers (1) + Crotchet (1)',
    mathProof: '2 (Triplet) + 1 + 1 = 4 beats → 4/4',
    tip: 'Crotchet triplet (2), quaver + two semiquavers (1), and crotchet (1) add up to 4/4.',
  },
  ts_h_44_dotted_half_triplet: {
    formulaText: 'Dotted Minim (3) + Quaver Triplet (1)',
    mathProof: '3 + 1 (Triplet) = 4 beats → 4/4',
    tip: 'A dotted minim (3 beats) plus a quaver triplet (1 beat) equals 4/4.',
  },
};

/**
 * Progressive conservatory bank of 28 measures spanning Easy → Medium → Hard:
 * - Easy:   1'lik (whole), 2'lik (half), 4'lük (quarter)
 * - Medium: 8'lik (eighth), 16'lık (sixteenth), noktalı 2'lik, noktalı 4'lük
 * - Hard:   8'lik üçleme, 4'lük üçleme, noktalı 8'lik + 16'lık & mixed compound bars
 */
export const TIME_SIGNATURE_LIBRARY: TimeSignatureQuestionData[] = [
  // ── TIER 1: KOLAY (1'lik, 2'lik, 4'lük) ───────────────────────────────
  {
    id: 'ts_e_44_whole',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 84,
    groups: [gWhole()],
    formulaText: "Birlik nota (1'lik) = 4 dörtlük vuruş",
    mathProof: '4 = 4 vuruş → 4/4',
    tip: "İçi boş ve sapsız birlik nota (1'lik) tek başına 4 dörtlük vuruş değerindedir.",
  },
  {
    id: 'ts_e_44_half_half',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 84,
    groups: [gHalf(), gHalf()],
    formulaText: "İkilik (2) + İkilik (2)",
    mathProof: '2 + 2 = 4 vuruş → 4/4',
    tip: "Her ikilik nota (2'lik) 2 vuruş sürer; iki ikilik toplam 4 vuruş eder.",
  },
  {
    id: 'ts_e_44_half_q_q',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 84,
    groups: [gHalf(), gQuarter(), gQuarter()],
    formulaText: "İkilik (2) + Dörtlük (1) + Dörtlük (1)",
    mathProof: '2 + 1 + 1 = 4 vuruş → 4/4',
    tip: "İkilik nota 2 vuruş, yanındaki iki dörtlük 1'er vuruş ekler: toplam 4/4.",
  },
  {
    id: 'ts_e_44_four_q',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 86,
    groups: [gQuarter(), gQuarter(), gQuarter(), gQuarter()],
    formulaText: "4 adet Dörtlük (1 + 1 + 1 + 1)",
    mathProof: '1 + 1 + 1 + 1 = 4 vuruş → 4/4',
    tip: "Her dolu başlı dörtlük nota 1 vuruştur; ölçüde 4 dörtlük bulunduğu için 4/4.",
  },
  {
    id: 'ts_e_34_half_q',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 86,
    groups: [gHalf(), gQuarter()],
    formulaText: "İkilik (2) + Dörtlük (1)",
    mathProof: '2 + 1 = 3 vuruş → 3/4',
    tip: "İkilik (2 vuruş) ile dörtlüğün (1 vuruş) toplamı 3 vuruşluk 3/4 vals ölçüsü verir.",
  },
  {
    id: 'ts_e_34_three_q',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 88,
    groups: [gQuarter(), gQuarter(), gQuarter()],
    formulaText: "3 adet Dörtlük (1 + 1 + 1)",
    mathProof: '1 + 1 + 1 = 3 vuruş → 3/4',
    tip: "Üç tane dörtlük nota toplam 3 dörtlük vuruş eder: ölçü sayısı 3/4.",
  },
  {
    id: 'ts_e_34_q_half',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 86,
    groups: [gQuarter(), gHalf()],
    formulaText: "Dörtlük (1) + İkilik (2)",
    mathProof: '1 + 2 = 3 vuruş → 3/4',
    tip: "Baştaki dörtlük 1 vuruş, ardından gelen ikilik 2 vuruş sürer: toplam 3/4.",
  },
  {
    id: 'ts_e_24_half',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 84,
    groups: [gHalf()],
    formulaText: "İkilik nota (2'lik) = 2 dörtlük vuruş",
    mathProof: '2 = 2 vuruş → 2/4',
    tip: "Tek bir ikilik nota (içi boş, saplı) 2 vuruş doldurur; bu nedenle ölçü 2/4.",
  },
  {
    id: 'ts_e_24_two_q',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    difficulty: 'easy',
    difficultyLabel: 'Kolay',
    bpm: 86,
    groups: [gQuarter(), gQuarter()],
    formulaText: "Dörtlük (1) + Dörtlük (1)",
    mathProof: '1 + 1 = 2 vuruş → 2/4',
    tip: "İki adet dörtlük nota yürüyüş adımı gibi 2 vuruşluk 2/4 ölçü oluşturur.",
  },

  // ── TIER 2: ORTA (8'lik, 16'lık, Noktalı 2'lik, Noktalı 4'lük) ─────────
  {
    id: 'ts_m_34_dotted_half',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 84,
    groups: [gDottedHalf()],
    formulaText: "Noktalı İkilik (2 + 1 = 3 vuruş)",
    mathProof: '3 = 3 vuruş → 3/4',
    tip: "Notanın sağındaki nokta, kendi süresinin yarısını ekler: ikilik (2) + yarısı (1) = 3 vuruş (3/4).",
  },
  {
    id: 'ts_m_44_dotted_half_q',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 84,
    groups: [gDottedHalf(), gQuarter()],
    formulaText: "Noktalı İkilik (3) + Dörtlük (1)",
    mathProof: '3 + 1 = 4 vuruş → 4/4',
    tip: "Noktalı ikilik 3 vuruş, yanındaki dörtlük 1 vuruş eder: 3 + 1 = 4/4.",
  },
  {
    id: 'ts_m_24_dotted_q_eighth',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 82,
    groups: [gDottedQuarter(), gEighthSingle()],
    formulaText: "Noktalı Dörtlük (1.5) + Sekizlik (0.5)",
    mathProof: '1.5 + 0.5 = 2 vuruş → 2/4',
    tip: "Noktalı dörtlük 1.5 vuruştur; tek çengelli sekizlik (0.5) ile birleşince tam 2 vuruş (2/4) olur.",
  },
  {
    id: 'ts_m_34_dotted_q_eighth_q',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 82,
    groups: [gDottedQuarter(), gEighthSingle(), gQuarter()],
    formulaText: "Noktalı Dörtlük (1.5) + Sekizlik (0.5) + Dörtlük (1)",
    mathProof: '1.5 + 0.5 + 1 = 3 vuruş → 3/4',
    tip: "Noktalı dörtlük + sekizlik (2 vuruş) ve son dörtlük (1 vuruş) toplam 3/4 eder.",
  },
  {
    id: 'ts_m_44_dotted_q_eighth_half',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 82,
    groups: [gDottedQuarter(), gEighthSingle(), gHalf()],
    formulaText: "Noktalı Dörtlük (1.5) + Sekizlik (0.5) + İkilik (2)",
    mathProof: '1.5 + 0.5 + 2 = 4 vuruş → 4/4',
    tip: "İlk iki nota (1.5 + 0.5 = 2) ve sondaki ikilik (2) toplam 4 vuruşluk 4/4 ölçü yapar.",
  },
  {
    id: 'ts_m_24_eighths_sixteenths',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 78,
    groups: [gTwoEighths(), gFourSixteenths()],
    formulaText: "2 Sekizlik (1) + 4 Onaltılık (1)",
    mathProof: '1 + 1 = 2 vuruş → 2/4',
    tip: "İki sekizlik 1 vuruş, çift çizgili dört onaltılık da 1 vuruş sürer: toplam 2/4.",
  },
  {
    id: 'ts_m_34_q_eighths_sixteenths',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 78,
    groups: [gQuarter(), gTwoEighths(), gFourSixteenths()],
    formulaText: "Dörtlük (1) + 2 Sekizlik (1) + 4 Onaltılık (1)",
    mathProof: '1 + 1 + 1 = 3 vuruş → 3/4',
    tip: "Her grup tam 1 dörtlük vuruş değerindedir; 3 grup toplam 3/4 ölçüyü tamamlar.",
  },
  {
    id: 'ts_m_44_half_eighths_ankara',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 78,
    groups: [gHalf(), gTwoEighths(), gAnkara()],
    formulaText: "İkilik (2) + 2 Sekizlik (1) + Ankara 8'lik+2×16'lık (1)",
    mathProof: '2 + 1 + 1 = 4 vuruş → 4/4',
    tip: "İkilik (2), iki sekizlik (1) ve 1 sekizlik + 2 onaltılık (1) toplam 4 vuruş (4/4) eder.",
  },
  {
    id: 'ts_m_34_karaman_q_eighths',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'medium',
    difficultyLabel: 'Orta',
    bpm: 78,
    groups: [gKaraman(), gQuarter(), gTwoEighths()],
    formulaText: "Karaman 2×16'lık+8'lik (1) + Dörtlük (1) + 2 Sekizlik (1)",
    mathProof: '1 + 1 + 1 = 3 vuruş → 3/4',
    tip: "İki onaltılık + bir sekizlik toplam 1 vuruştur; dörtlük ve iki sekizlikle 3/4 tamamlanır.",
  },

  // ── TIER 3: İLERİ (Üçlemeler, Noktalı 8'lik + 16'lık, Karmaşık Ölçüler) ──
  {
    id: 'ts_h_24_triplet_q',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 80,
    groups: [gEighthTriplet(), gQuarter()],
    formulaText: "Sekizlik Üçleme (1) + Dörtlük (1)",
    mathProof: '1 (3’leme) + 1 = 2 vuruş → 2/4',
    tip: "Sekizlik üçleme (üzerinde '3' yazan 3 sekizlik) toplam 1 dörtlük vuruş sürer: 1 + 1 = 2/4.",
  },
  {
    id: 'ts_h_24_dotted8_16_triplet',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 76,
    groups: [gDottedEighthSixteenth(), gEighthTriplet()],
    formulaText: "Noktalı 8'lik + 16'lık (1) + Sekizlik Üçleme (1)",
    mathProof: '1 + 1 (3’leme) = 2 vuruş → 2/4',
    tip: "Noktalı sekizlik (0.75) + onaltılık (0.25) = 1 vuruş; sekizlik üçleme de 1 vuruş: toplam 2/4.",
  },
  {
    id: 'ts_h_24_quarter_triplet',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 80,
    groups: [gQuarterTriplet()],
    formulaText: "Dörtlük Üçleme (3 dörtlük, 2 vuruş süresinde)",
    mathProof: '2 (4’lük 3’leme) = 2 vuruş → 2/4',
    tip: "Dörtlük üçleme, 3 dörtlüğü 2 dörtlük süresine sığdırır; bu yüzden tek başına 2/4 ölçüyü doldurur.",
  },
  {
    id: 'ts_h_34_half_triplet',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 80,
    groups: [gHalf(), gEighthTriplet()],
    formulaText: "İkilik (2) + Sekizlik Üçleme (1)",
    mathProof: '2 + 1 (3’leme) = 3 vuruş → 3/4',
    tip: "İkilik 2 vuruş, sekizlik üçleme ise 1 vuruş değerindedir: 2 + 1 = 3/4.",
  },
  {
    id: 'ts_h_34_dotted_q_8_triplet',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 78,
    groups: [gDottedQuarter(), gEighthSingle(), gEighthTriplet()],
    formulaText: "Noktalı Dörtlük (1.5) + Sekizlik (0.5) + Sekizlik Üçleme (1)",
    mathProof: '1.5 + 0.5 + 1 (3’leme) = 3 vuruş → 3/4',
    tip: "Noktalı dörtlük + sekizlik (2 vuruş) ve sekizlik üçleme (1 vuruş) toplam 3/4 eder.",
  },
  {
    id: 'ts_h_34_quarter_triplet_q',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 80,
    groups: [gQuarterTriplet(), gQuarter()],
    formulaText: "Dörtlük Üçleme (2) + Dörtlük (1)",
    mathProof: '2 (4’lük 3’leme) + 1 = 3 vuruş → 3/4',
    tip: "Dörtlük üçleme toplam 2 vuruş, sondaki dörtlük 1 vuruş sürer: 2 + 1 = 3/4.",
  },
  {
    id: 'ts_h_44_dotted_q_8_triplet_16s',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 76,
    groups: [gDottedQuarter(), gEighthSingle(), gEighthTriplet(), gFourSixteenths()],
    formulaText: "Noktalı 4'lük (1.5) + 8'lik (0.5) + 8'lik Üçleme (1) + 4×16'lık (1)",
    mathProof: '1.5 + 0.5 + 1 + 1 = 4 vuruş → 4/4',
    tip: "1.5 + 0.5 = 2 vuruş; sekizlik üçleme (1) ve dört onaltılık (1) ile toplam 4/4 elde edilir.",
  },
  {
    id: 'ts_h_44_half_dotted8_16_triplet',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 76,
    groups: [gHalf(), gDottedEighthSixteenth(), gEighthTriplet()],
    formulaText: "İkilik (2) + Noktalı 8'lik+16'lık (1) + 8'lik Üçleme (1)",
    mathProof: '2 + 1 + 1 (3’leme) = 4 vuruş → 4/4',
    tip: "İkilik (2), noktalı sekizlik + onaltılık (1) ve sekizlik üçleme (1) toplam 4 vuruştur (4/4).",
  },
  {
    id: 'ts_h_44_quarter_triplet_ankara_q',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 78,
    groups: [gQuarterTriplet(), gAnkara(), gQuarter()],
    formulaText: "Dörtlük Üçleme (2) + Ankara 8'lik+2×16'lık (1) + Dörtlük (1)",
    mathProof: '2 (3’leme) + 1 + 1 = 4 vuruş → 4/4',
    tip: "Dörtlük üçleme 2 vuruş, Ankara kalıbı 1 vuruş ve dörtlük 1 vuruş: 2 + 1 + 1 = 4/4.",
  },
  {
    id: 'ts_h_44_dotted_half_triplet',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    difficulty: 'hard',
    difficultyLabel: 'İleri',
    bpm: 80,
    groups: [gDottedHalf(), gEighthTriplet()],
    formulaText: "Noktalı İkilik (3) + Sekizlik Üçleme (1)",
    mathProof: '3 + 1 (3’leme) = 4 vuruş → 4/4',
    tip: "Noktalı ikilik 3 vuruş, sekizlik üçleme 1 vuruş sürer: 3 + 1 = 4/4.",
  },
];

export function getTimeSignatureLibrary(lang: Language = getLanguage()): TimeSignatureQuestionData[] {
  if (lang === 'tr') return TIME_SIGNATURE_LIBRARY;
  return TIME_SIGNATURE_LIBRARY.map((item) => {
    const enCopy = EN_TIME_SIGNATURE_COPY[item.id];
    const diffLabel =
      item.difficulty === 'easy' ? 'Easy' : item.difficulty === 'medium' ? 'Medium' : 'Advanced';
    return {
      ...item,
      difficultyLabel: diffLabel,
      groups: item.groups.map((grp) =>
        grp.triplet
          ? grp.totalBeats === 2
            ? gQuarterTriplet('en')
            : gEighthTriplet('en')
          : grp
      ),
      formulaText: enCopy?.formulaText ?? item.formulaText,
      mathProof: enCopy?.mathProof ?? item.mathProof,
      tip: enCopy?.tip ?? item.tip,
    };
  });
}

/**
 * Flattens a TimeSignatureQuestionData's groups into exact playback events (startBeat, durationBeats).
 */
export function buildMeasurePlaybackEvents(
  measure: TimeSignatureQuestionData
): Array<{ startBeat: number; durationBeats: number }> {
  const events: Array<{ startBeat: number; durationBeats: number }> = [];
  let cursor = 0;
  for (const grp of measure.groups) {
    for (const item of grp.items) {
      events.push({ startBeat: cursor, durationBeats: item.beats });
      cursor += item.beats;
    }
  }
  return events;
}
