import {
  CADENCE_LIBRARY,
  CHORD_LIBRARY,
  CONSONANCE_DISSONANCE_LIBRARY,
  INTERVAL_LIBRARY,
} from './CurriculumRepository';
import { EarQuestion, midiToSolfege } from '../types/music';

/**
 * Describes a diatonic step on a 5-line staff in plain Turkish
 * (0 = 1. çizgi, 1 = 1. aralık, ..., 8 = 5. çizgi, -2 = 1. alt ek çizgi, 10 = 1. üst ek çizgi).
 */
function describeStaffPosition(step: number): string {
  switch (step) {
    case -4:
      return '2. alt ek çizgide';
    case -3:
      return '1. alt ek çizginin altında';
    case -2:
      return '1. alt ek çizgide';
    case -1:
      return '1. çizginin hemen altında';
    case 0:
      return '1. çizgide';
    case 1:
      return '1. aralıkta';
    case 2:
      return '2. çizgide';
    case 3:
      return '2. aralıkta';
    case 4:
      return '3. çizgide';
    case 5:
      return '3. aralıkta';
    case 6:
      return '4. çizgide';
    case 7:
      return '4. aralıkta';
    case 8:
      return '5. çizgide';
    case 9:
      return '5. çizginin hemen üstünde';
    case 10:
      return '1. üst ek çizgide';
    case 11:
      return '1. üst ek çizginin üstünde';
    case 12:
      return '2. üst ek çizgide';
    default:
      return step < 0 ? 'alt ek çizgilerde' : 'üst ek çizgilerde';
  }
}

const CHORD_SHORT_TRAIT: Record<string, string> = {
  maj: 'parlak ve kararlı',
  min: 'yumuşak ve hüzünlü',
  dim: 'dar ve gergin',
  aug: 'geniş ve askıda',
  maj7: 'sıcak ve zarif 7’li',
  min7: 'yumuşak minör 7’li',
  dom7: 'çözülme isteyen 7’li',
};

const CADENCE_SHORT_TRAIT: Record<string, string> = {
  authentic: 'V’ten I’e kesin kapanış',
  half: 'V akorunda askıda kalış',
  plagal: 'IV’ten I’e yumuşak kapanış',
  deceptive: 'V’ten vi’ye sürpriz yöneliş',
};

/**
 * Generates a concise Turkish Miyo explanation contrasting the user's wrong choice
 * with the correct answer for multiple-choice questions.
 */
export function buildWrongChoiceExplanation(
  question: EarQuestion,
  selectedOptionId: string
): string {
  const chosenOption = question.options?.find((o) => o.id === selectedOptionId);
  const chosenLabel = chosenOption?.label ?? selectedOptionId;

  if (question.kind === 'note_reading') {
    if (question.hideClefLabel || question.correctOptionId?.startsWith('clef-')) {
      const clefAnchorMap: Record<string, string> = {
        'clef-treble': 'Sol Anahtarı’nın kıvrımı 2. çizgiyi (Sol4) sarar',
        'clef-alto': 'Alto Do Anahtarı’nın orta girintisi 3. çizgiyi (Orta Do) gösterir',
        'clef-tenor': 'Tenor Do Anahtarı’nın orta girintisi 4. çizgiyi (Orta Do) gösterir',
        'clef-bass': 'Fa Anahtarı’nın iki noktası 4. çizgiyi (Fa3) ortalar',
      };
      const correctAnchor =
        (question.correctOptionId && clefAnchorMap[question.correctOptionId]) ||
        `${question.answerTitle} kendi referans çizgisine oturur`;
      return `Sen ${chosenLabel} seçtin; oysa dizekteki işaret ${question.answerTitle}. ${correctAnchor}.`;
    }

    if (question.spelledNote) {
      const target = question.spelledNote;
      const clefTitle =
        question.clef === 'bass'
          ? 'Fa Anahtarı'
          : question.clef === 'alto'
            ? 'Alto Do Anahtarı'
            : question.clef === 'tenor'
              ? 'Tenor Do Anahtarı'
              : 'Sol Anahtarı';
      const posText = describeStaffPosition(target.diatonicStep);
      const chosenBase = chosenLabel.replace(/[♯♭♮]/g, '');
      const targetBase = target.solfege.replace(/[♯♭♮]/g, '');

      if (chosenBase === targetBase) {
        const accDetail =
          target.accidental === 'sharp'
            ? 'önündeki diyez (♯) notayı yarım ses tizleştirir'
            : target.accidental === 'flat'
              ? 'önündeki bemol (♭) notayı yarım ses pesleştirir'
              : 'diyez veya bemol olmadığı için doğal halindedir';
        return `Sen ${chosenLabel} seçtin; oysa notanın ${accDetail}, doğrusu ${target.solfege}.`;
      }

      return `Sen ${chosenLabel} seçtin; oysa ${clefTitle}’nda ${posText} duran bu nota ${target.solfege}.`;
    }
  }

  if (question.kind === 'time_signature' && question.timeSignatureData) {
    const ts = question.timeSignatureData;
    const chosenBeats = Number(selectedOptionId.split('/')[0]);
    const chosenDesc = Number.isFinite(chosenBeats)
      ? `${chosenLabel} (${chosenBeats} vuruş)`
      : chosenLabel;
    return `Sen ${chosenDesc} seçtin; oysa bu ölçü toplam ${ts.beatsPerMeasure} vuruş (${ts.mathProof}), bu yüzden doğrusu ${ts.timeSignature}.`;
  }

  if (question.kind === 'consonance_dissonance') {
    const semitones =
      question.notes.length >= 2 ? Math.abs(question.notes[1] - question.notes[0]) : 0;
    const spec = CONSONANCE_DISSONANCE_LIBRARY.find((item) => item.semitones === semitones);
    const notePair =
      question.notes.length >= 2
        ? `${midiToSolfege(question.notes[0], false)}–${midiToSolfege(question.notes[1], false)}`
        : '';
    const chosenShort = selectedOptionId === 'consonant' ? 'Konsonans (Uyumlu)' : 'Disonans (Uyumsuz)';
    const correctShort =
      question.correctOptionId === 'consonant' ? 'Konsonans (Uyumlu)' : 'Disonans (Uyumsuz)';
    const trait =
      question.correctOptionId === 'consonant'
        ? 'dingin ve kaynaşan uyumlu bir tınıdır'
        : 'sürtünmeli, gerilimli ve çözülme isteyen uyumsuz bir tınıdır';
    const intervalDesc = spec ? `${spec.intervalLabel}${notePair ? ` (${notePair})` : ''}` : notePair;
    return `Sen ${chosenShort} seçtin; oysa ${intervalDesc} ${trait}, yani doğrusu ${correctShort}.`;
  }

  if (question.kind === 'interval') {
    const chosenSpec = INTERVAL_LIBRARY.find((i) => i.id === selectedOptionId);
    const correctSpec = INTERVAL_LIBRARY.find((i) => i.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      const diff = correctSpec.semitones - chosenSpec.semitones;
      const compareText =
        diff > 0
          ? `${diff} yarım ton daha geniş olan`
          : `${Math.abs(diff)} yarım ton daha dar olan`;
      const notePair =
        question.notes.length >= 2
          ? ` (${midiToSolfege(question.notes[0], false)}–${midiToSolfege(question.notes[1], false)})`
          : '';
      return `Sen ${chosenSpec.label} (${chosenSpec.semitones} yt) seçtin; oysa bu aralık ${compareText} ${correctSpec.label} (${correctSpec.semitones} yt)${notePair}.`;
    }
  }

  if (question.kind === 'chord') {
    const chosenSpec = CHORD_LIBRARY.find((c) => c.id === selectedOptionId);
    const correctSpec = CHORD_LIBRARY.find((c) => c.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      const chosenTrait = CHORD_SHORT_TRAIT[chosenSpec.id] ?? chosenSpec.label;
      const correctTrait = CHORD_SHORT_TRAIT[correctSpec.id] ?? correctSpec.characterTip;
      return `Sen ${chosenSpec.label} (${chosenTrait}) seçtin; oysa bu ${question.answerTitle} (${correctTrait}).`;
    }
  }

  if (question.kind === 'cadence') {
    const chosenSpec = CADENCE_LIBRARY.find((c) => c.id === selectedOptionId);
    const correctSpec = CADENCE_LIBRARY.find((c) => c.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      const chosenTrait = CADENCE_SHORT_TRAIT[chosenSpec.id] ?? chosenSpec.shortLabel;
      const correctTrait = CADENCE_SHORT_TRAIT[correctSpec.id] ?? correctSpec.shortLabel;
      return `Sen ${chosenSpec.label} (${chosenTrait}) seçtin; oysa doğrusu ${correctSpec.label} (${correctTrait}).`;
    }
  }

  return `Sen ${chosenLabel} seçtin; doğrusu ${question.answerTitle}. ${question.miyoHintText}`;
}

/**
 * Generates a concise Miyo comparison for Multi-Note Piano identification mistakes.
 */
export function buildWrongMultiNoteExplanation(
  userMidis: number[],
  targetMidis: number[],
  includeOctave = true
): string {
  const userSorted = [...userMidis].sort((a, b) => a - b);
  const targetSorted = [...targetMidis].sort((a, b) => a - b);

  const userStr = userSorted.map((m) => midiToSolfege(m, includeOctave)).join(' – ');
  const targetStr = targetSorted.map((m) => midiToSolfege(m, includeOctave)).join(' – ');

  const targetSet = new Set(targetSorted);
  const userSet = new Set(userSorted);
  const wrongPicks = userSorted.filter((m) => !targetSet.has(m));
  const missedNotes = targetSorted.filter((m) => !userSet.has(m));

  if (wrongPicks.length > 0 && missedNotes.length > 0) {
    const wrongStr = wrongPicks.map((m) => midiToSolfege(m, includeOctave)).join(', ');
    const missedStr = missedNotes.map((m) => midiToSolfege(m, includeOctave)).join(', ');
    return `Sen ${userStr} seçtin; doğrusu ${targetStr} (${wrongStr} yerine ${missedStr} olmalıydı).`;
  }

  return `Sen ${userStr} seçtin; doğru sesler ${targetStr}. Sesleri tek tek dinleyip farkı yakalayalım.`;
}

/**
 * Generates a concise Miyo comparison for Melodic Dictation mistakes.
 */
export function buildWrongDictationExplanation(
  userSeq: number[],
  targetSeq: number[],
  includeOctave = false
): string {
  const userStr = userSeq.map((m) => midiToSolfege(m, includeOctave)).join(' – ');
  const targetStr = targetSeq.map((m) => midiToSolfege(m, includeOctave)).join(' – ');

  const diffs: string[] = [];
  const len = Math.min(userSeq.length, targetSeq.length);
  for (let i = 0; i < len; i++) {
    if (userSeq[i] !== targetSeq[i]) {
      diffs.push(
        `${i + 1}. notada ${midiToSolfege(userSeq[i], includeOctave)} yerine ${midiToSolfege(targetSeq[i], includeOctave)}`
      );
    }
  }

  if (diffs.length > 0 && diffs.length <= 2) {
    return `Sen ${userStr} yazdın; doğrusu ${targetStr} (${diffs.join('; ')}).`;
  }

  return `Sen ${userStr} yazdın; doğru ezgi ${targetStr}. İlk sesten adım adım tekrar dinleyelim.`;
}

/**
 * Generates a concise Miyo comparison for Rhythm Repetition timing/count mistakes.
 */
export function buildWrongRhythmExplanation(
  question: EarQuestion,
  userTapCount: number,
  matchedCount: number,
  expectedCount: number,
  accuracyPercent: number
): string {
  const rhythm = question.rhythm;
  const targetDesc = rhythm
    ? `${rhythm.name} (${rhythm.syllableGuide})`
    : question.answerTitle;

  if (userTapCount === 0) {
    return `Hiç vuruş algılanmadı; doğrusu ${expectedCount} vuruşluk ${targetDesc}.`;
  }
  if (userTapCount < expectedCount) {
    return `Sen ${userTapCount} vuruş yaptın (${expectedCount - userTapCount} eksik vuruş); doğrusu ${expectedCount} vuruşluk ${targetDesc}.`;
  }
  if (userTapCount > expectedCount) {
    return `Sen ${userTapCount} vuruş yaptın (${userTapCount - expectedCount} fazla vuruş); doğrusu ${expectedCount} vuruşluk ${targetDesc}.`;
  }
  return `Vuruş sayın (${userTapCount}) doğru ama zamanlama kaydı (%${accuracyPercent} uyum, ${matchedCount}/${expectedCount} tuttu); doğrusu ${targetDesc}.`;
}
