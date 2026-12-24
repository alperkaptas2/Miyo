import { getLanguage, Language } from '../i18n';
import {
  getCadenceLibrary,
  getChordLibrary,
  getConsonanceDissonanceLibrary,
  getIntervalLibrary,
} from './CurriculumRepository';
import {
  getDynamicsLibrary,
  getProgressionLibrary,
  getScaleLibrary,
  KEY_SIGNATURE_LIBRARY,
} from './advancedCurriculum';
import { EarQuestion, getClefDisplayName, midiToSolfege } from '../types/music';

/**
 * Describes a diatonic step on a 5-line staff in TR or EN
 * (0 = 1st line, 1 = 1st space, ..., 8 = 5th line, -2 = 1st ledger line below, 10 = 1st ledger line above).
 */
function describeStaffPosition(step: number, lang: Language): string {
  if (lang === 'en') {
    switch (step) {
      case -4:
        return 'on the 2nd ledger line below';
      case -3:
        return 'below the 1st ledger line';
      case -2:
        return 'on the 1st ledger line below';
      case -1:
        return 'just below the 1st line';
      case 0:
        return 'on the 1st line';
      case 1:
        return 'in the 1st space';
      case 2:
        return 'on the 2nd line';
      case 3:
        return 'in the 2nd space';
      case 4:
        return 'on the 3rd line';
      case 5:
        return 'in the 3rd space';
      case 6:
        return 'on the 4th line';
      case 7:
        return 'in the 4th space';
      case 8:
        return 'on the 5th line';
      case 9:
        return 'just above the 5th line';
      case 10:
        return 'on the 1st ledger line above';
      case 11:
        return 'above the 1st ledger line';
      case 12:
        return 'on the 2nd ledger line above';
      default:
        return step < 0 ? 'on the lower ledger lines' : 'on the upper ledger lines';
    }
  }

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

const CHORD_SHORT_TRAIT_TR: Record<string, string> = {
  maj: 'parlak ve kararlı',
  min: 'yumuşak ve hüzünlü',
  dim: 'dar ve gergin',
  aug: 'geniş ve askıda',
  maj7: 'sıcak ve zarif 7’li',
  min7: 'yumuşak minör 7’li',
  dom7: 'çözülme isteyen 7’li',
};

const CHORD_SHORT_TRAIT_EN: Record<string, string> = {
  maj: 'bright and stable',
  min: 'warm and melancholic',
  dim: 'tight and tense',
  aug: 'wide and suspended',
  maj7: 'lush, glowing 7th',
  min7: 'smooth minor 7th',
  dom7: 'pulling to resolve',
};

const CADENCE_SHORT_TRAIT_TR: Record<string, string> = {
  authentic: 'V’ten I’e kesin kapanış',
  half: 'V akorunda askıda kalış',
  plagal: 'IV’ten I’e yumuşak kapanış',
  deceptive: 'V’ten vi’ye sürpriz yöneliş',
};

const CADENCE_SHORT_TRAIT_EN: Record<string, string> = {
  authentic: 'conclusive V–I resolution',
  half: 'open pause on V',
  plagal: 'gentle IV–I Amen close',
  deceptive: 'surprise V–vi turn',
};

/**
 * Generates a concise Miyo explanation contrasting the user's wrong choice
 * with the correct answer for multiple-choice questions.
 */
export function buildWrongChoiceExplanation(
  question: EarQuestion,
  selectedOptionId: string,
  lang: Language = getLanguage()
): string {
  const en = lang === 'en';
  const chosenOption = question.options?.find((o) => o.id === selectedOptionId);
  const chosenLabel = chosenOption?.label ?? selectedOptionId;

  if (question.kind === 'note_reading') {
    if (question.hideClefLabel || question.correctOptionId?.startsWith('clef-')) {
      const clefAnchorMap: Record<string, string> = en
        ? {
            'clef-treble': 'The Treble Clef curls around the 2nd line (G4)',
            'clef-alto': 'The Alto Clef centres on the 3rd line (Middle C)',
            'clef-tenor': 'The Tenor Clef centres on the 4th line (Middle C)',
            'clef-bass': 'The Bass Clef’s two dots frame the 4th line (F3)',
          }
        : {
            'clef-treble': 'Sol Anahtarı’nın kıvrımı 2. çizgiyi (Sol4) sarar',
            'clef-alto': 'Alto Do Anahtarı’nın orta girintisi 3. çizgiyi (Orta Do) gösterir',
            'clef-tenor': 'Tenor Do Anahtarı’nın orta girintisi 4. çizgiyi (Orta Do) gösterir',
            'clef-bass': 'Fa Anahtarı’nın iki noktası 4. çizgiyi (Fa3) ortalar',
          };
      const correctAnchor =
        (question.correctOptionId && clefAnchorMap[question.correctOptionId]) ||
        (en
          ? `${question.answerTitle} anchors to its own reference line`
          : `${question.answerTitle} kendi referans çizgisine oturur`);
      return en
        ? `You picked ${chosenLabel}, but this symbol is the ${question.answerTitle}. ${correctAnchor}.`
        : `Sen ${chosenLabel} seçtin; oysa dizekteki işaret ${question.answerTitle}. ${correctAnchor}.`;
    }

    if (question.spelledNote) {
      const target = question.spelledNote;
      const clefTitle = getClefDisplayName(question.clef ?? 'treble', lang);
      const posText = describeStaffPosition(target.diatonicStep, lang);
      const chosenBase = chosenLabel.replace(/[♯♭♮]/g, '');
      const targetBase = target.solfege.replace(/[♯♭♮]/g, '');

      if (chosenBase === targetBase) {
        const accDetail = en
          ? target.accidental === 'sharp'
            ? 'the sharp (♯) raises it by a semitone'
            : target.accidental === 'flat'
              ? 'the flat (♭) lowers it by a semitone'
              : 'there is no sharp or flat, so it stays natural'
          : target.accidental === 'sharp'
            ? 'önündeki diyez (♯) notayı yarım ses tizleştirir'
            : target.accidental === 'flat'
              ? 'önündeki bemol (♭) notayı yarım ses pesleştirir'
              : 'diyez veya bemol olmadığı için doğal halindedir';
        return en
          ? `You chose ${chosenLabel}, but ${accDetail} — the answer is ${target.solfege}.`
          : `Sen ${chosenLabel} seçtin; oysa notanın ${accDetail}, doğrusu ${target.solfege}.`;
      }

      return en
        ? `You picked ${chosenLabel}, but in ${clefTitle}, the note ${posText} is ${target.solfege}.`
        : `Sen ${chosenLabel} seçtin; oysa ${clefTitle}’nda ${posText} duran bu nota ${target.solfege}.`;
    }
  }

  if (question.kind === 'time_signature' && question.timeSignatureData) {
    const ts = question.timeSignatureData;
    const chosenBeats = Number(selectedOptionId.split('/')[0]);
    const chosenDesc = Number.isFinite(chosenBeats)
      ? `${chosenLabel} (${chosenBeats} ${en ? 'beats' : 'vuruş'})`
      : chosenLabel;
    return en
      ? `You picked ${chosenDesc}, but this bar adds up to ${ts.beatsPerMeasure} beats (${ts.mathProof}), so it’s ${ts.timeSignature}.`
      : `Sen ${chosenDesc} seçtin; oysa bu ölçü toplam ${ts.beatsPerMeasure} vuruş (${ts.mathProof}), bu yüzden doğrusu ${ts.timeSignature}.`;
  }

  if (question.kind === 'consonance_dissonance') {
    const semitones =
      question.notes.length >= 2 ? Math.abs(question.notes[1] - question.notes[0]) : 0;
    const spec = getConsonanceDissonanceLibrary(lang).find((item) => item.semitones === semitones);
    const notePair =
      question.notes.length >= 2
        ? `${midiToSolfege(question.notes[0], false, lang)}–${midiToSolfege(question.notes[1], false, lang)}`
        : '';
    const chosenShort =
      selectedOptionId === 'consonant'
        ? en
          ? 'Consonance'
          : 'Konsonans (Uyumlu)'
        : en
          ? 'Dissonance'
          : 'Disonans (Uyumsuz)';
    const correctShort =
      question.correctOptionId === 'consonant'
        ? en
          ? 'Consonance'
          : 'Konsonans (Uyumlu)'
        : en
          ? 'Dissonance'
          : 'Disonans (Uyumsuz)';
    const trait = en
      ? question.correctOptionId === 'consonant'
        ? 'blends smoothly with a calm, stable ring'
        : 'creates tension and friction that wants to resolve'
      : question.correctOptionId === 'consonant'
        ? 'dingin ve kaynaşan uyumlu bir tınıdır'
        : 'sürtünmeli, gerilimli ve çözülme isteyen uyumsuz bir tınıdır';
    const intervalDesc = spec ? `${spec.intervalLabel}${notePair ? ` (${notePair})` : ''}` : notePair;
    return en
      ? `You picked ${chosenShort}, but ${intervalDesc} ${trait} — so it’s ${correctShort}.`
      : `Sen ${chosenShort} seçtin; oysa ${intervalDesc} ${trait}, yani doğrusu ${correctShort}.`;
  }

  if (question.kind === 'interval') {
    const intervals = getIntervalLibrary(lang);
    const chosenSpec = intervals.find((i) => i.id === selectedOptionId);
    const correctSpec = intervals.find((i) => i.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      const diff = correctSpec.semitones - chosenSpec.semitones;
      const notePair =
        question.spelledNotes && question.spelledNotes.length >= 2
          ? ` (${question.spelledNotes[0].solfege}–${question.spelledNotes[1].solfege})`
          : question.notes.length >= 2
            ? ` (${midiToSolfege(question.notes[0], false, lang)}–${midiToSolfege(question.notes[1], false, lang)})`
            : '';
      if (en) {
        const stepWord = Math.abs(diff) === 1 ? 'semitone' : 'semitones';
        const compareText =
          diff > 0
            ? `${diff} ${stepWord} wider`
            : `${Math.abs(diff)} ${stepWord} narrower`;
        return `You picked ${chosenSpec.label} (${chosenSpec.semitones} st), but this interval is ${compareText}: ${correctSpec.label} (${correctSpec.semitones} st)${notePair}.`;
      }
      const compareText =
        diff > 0
          ? `${diff} yarım ton daha geniş olan`
          : `${Math.abs(diff)} yarım ton daha dar olan`;
      return `Sen ${chosenSpec.label} (${chosenSpec.semitones} yt) seçtin; oysa bu aralık ${compareText} ${correctSpec.label} (${correctSpec.semitones} yt)${notePair}.`;
    }
  }

  if (question.kind === 'chord') {
    const chords = getChordLibrary(lang);
    const chosenSpec = chords.find((c) => c.id === selectedOptionId);
    const correctSpec = chords.find((c) => c.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      const traitMap = en ? CHORD_SHORT_TRAIT_EN : CHORD_SHORT_TRAIT_TR;
      const chosenTrait = traitMap[chosenSpec.id] ?? chosenSpec.label;
      const correctTrait = traitMap[correctSpec.id] ?? correctSpec.characterTip;
      return en
        ? `You picked ${chosenSpec.label} (${chosenTrait}), but this is ${question.answerTitle} (${correctTrait}).`
        : `Sen ${chosenSpec.label} (${chosenTrait}) seçtin; oysa bu ${question.answerTitle} (${correctTrait}).`;
    }
  }

  if (question.kind === 'cadence') {
    const cadences = getCadenceLibrary(lang);
    const chosenSpec = cadences.find((c) => c.id === selectedOptionId);
    const correctSpec = cadences.find((c) => c.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      const traitMap = en ? CADENCE_SHORT_TRAIT_EN : CADENCE_SHORT_TRAIT_TR;
      const chosenTrait = traitMap[chosenSpec.id] ?? chosenSpec.shortLabel;
      const correctTrait = traitMap[correctSpec.id] ?? correctSpec.shortLabel;
      const article = /^[aeiou]/i.test(correctSpec.label) ? 'an' : 'a';
      return en
        ? `You chose ${chosenSpec.label} (${chosenTrait}), but this ending is ${article} ${correctSpec.label} (${correctTrait}).`
        : `Sen ${chosenSpec.label} (${chosenTrait}) seçtin; oysa doğrusu ${correctSpec.label} (${correctTrait}).`;
    }
  }

  if (question.kind === 'key_signature' && question.keySignature) {
    const ksSpec = KEY_SIGNATURE_LIBRARY.find(
      (k) => `${k.id}-${question.keySignature!.mode}` === question.correctOptionId
    );
    if (ksSpec) {
      const accInfo = en ? ksSpec.accidentalListEn : ksSpec.accidentalListTr;
      return en
        ? `You picked ${chosenLabel}, but ${accInfo} gives ${question.answerTitle} (${ksSpec.majorEn} / ${ksSpec.minorEn}).`
        : `Sen ${chosenLabel} seçtin; oysa ${accInfo} donanımı ${question.answerTitle} tonunu verir (${ksSpec.majorTr} / ${ksSpec.minorTr}).`;
    }
  }

  if (question.kind === 'scale') {
    const scales = getScaleLibrary(lang);
    const chosenSpec = scales.find((s) => s.id === selectedOptionId);
    const correctSpec = scales.find((s) => s.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      return en
        ? `You picked ${chosenSpec.label} (${chosenSpec.formula}), but this was ${correctSpec.label} (${correctSpec.formula}). ${correctSpec.tip}`
        : `Sen ${chosenSpec.label} (${chosenSpec.formula}) seçtin; oysa bu dizi ${correctSpec.label} (${correctSpec.formula}) idi. ${correctSpec.tip}`;
    }
  }

  if (question.kind === 'dynamics_articulation') {
    const dynamics = getDynamicsLibrary(lang);
    const chosenSpec = dynamics.find((d) => d.id === selectedOptionId);
    const correctSpec = dynamics.find((d) => d.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      return en
        ? `You chose ${chosenSpec.label} (${chosenSpec.sublabel}), but this was ${correctSpec.label} (${correctSpec.sublabel}). ${correctSpec.tip}`
        : `Sen ${chosenSpec.label} (${chosenSpec.sublabel}) seçtin; oysa doğrusu ${correctSpec.label} (${correctSpec.sublabel}). ${correctSpec.tip}`;
    }
  }

  if (question.kind === 'progression') {
    const progs = getProgressionLibrary(lang);
    const chosenSpec = progs.find((p) => p.id === selectedOptionId);
    const correctSpec = progs.find((p) => p.id === question.correctOptionId);
    if (chosenSpec && correctSpec) {
      return en
        ? `You picked ${chosenSpec.romanDisplay}, but the chords moved ${correctSpec.romanDisplay} (${correctSpec.sublabel}). ${correctSpec.tip}`
        : `Sen ${chosenSpec.romanDisplay} seçtin; oysa yürüyüş ${correctSpec.romanDisplay} (${correctSpec.sublabel}) idi. ${correctSpec.tip}`;
    }
  }

  if (question.kind === 'abrsm_theory') {
    return en
      ? `You chose “${chosenLabel}”, but the correct answer is ${question.answerTitle}. ${question.miyoHintText}`
      : `Sen “${chosenLabel}” seçtin; doğru cevap ${question.answerTitle}. ${question.miyoHintText}`;
  }

  return en
    ? `You chose ${chosenLabel}; the answer is ${question.answerTitle}. ${question.miyoHintText}`
    : `Sen ${chosenLabel} seçtin; doğrusu ${question.answerTitle}. ${question.miyoHintText}`;
}

/**
 * Generates a concise Miyo comparison for Multi-Note Piano identification mistakes.
 */
export function buildWrongMultiNoteExplanation(
  userMidis: number[],
  targetMidis: number[],
  includeOctave = true,
  lang: Language = getLanguage()
): string {
  const en = lang === 'en';
  const userSorted = [...userMidis].sort((a, b) => a - b);
  const targetSorted = [...targetMidis].sort((a, b) => a - b);

  const userStr = userSorted.map((m) => midiToSolfege(m, includeOctave, lang)).join(' – ');
  const targetStr = targetSorted.map((m) => midiToSolfege(m, includeOctave, lang)).join(' – ');

  const targetSet = new Set(targetSorted);
  const userSet = new Set(userSorted);
  const wrongPicks = userSorted.filter((m) => !targetSet.has(m));
  const missedNotes = targetSorted.filter((m) => !userSet.has(m));

  if (wrongPicks.length > 0 && missedNotes.length > 0) {
    const wrongStr = wrongPicks.map((m) => midiToSolfege(m, includeOctave, lang)).join(', ');
    const missedStr = missedNotes.map((m) => midiToSolfege(m, includeOctave, lang)).join(', ');
    return en
      ? `You played ${userStr}; the chord was ${targetStr} (${missedStr} instead of ${wrongStr}).`
      : `Sen ${userStr} seçtin; doğrusu ${targetStr} (${wrongStr} yerine ${missedStr} olmalıydı).`;
  }

  return en
    ? `You played ${userStr}; the target notes were ${targetStr}. Let’s listen to each tone slowly.`
    : `Sen ${userStr} seçtin; doğru sesler ${targetStr}. Sesleri tek tek dinleyip farkı yakalayalım.`;
}

/**
 * Generates a concise Miyo comparison for Melodic Dictation mistakes.
 */
export function buildWrongDictationExplanation(
  userSeq: number[],
  targetSeq: number[],
  includeOctave = false,
  lang: Language = getLanguage()
): string {
  const en = lang === 'en';
  const userStr = userSeq.map((m) => midiToSolfege(m, includeOctave, lang)).join(' – ');
  const targetStr = targetSeq.map((m) => midiToSolfege(m, includeOctave, lang)).join(' – ');

  const diffs: string[] = [];
  const len = Math.min(userSeq.length, targetSeq.length);
  for (let i = 0; i < len; i++) {
    if (userSeq[i] !== targetSeq[i]) {
      diffs.push(
        en
          ? `note #${i + 1} was ${midiToSolfege(targetSeq[i], includeOctave, lang)} instead of ${midiToSolfege(userSeq[i], includeOctave, lang)}`
          : `${i + 1}. notada ${midiToSolfege(userSeq[i], includeOctave, lang)} yerine ${midiToSolfege(targetSeq[i], includeOctave, lang)}`
      );
    }
  }

  if (diffs.length > 0 && diffs.length <= 2) {
    return en
      ? `You wrote ${userStr}; the melody was ${targetStr} (${diffs.join('; ')}).`
      : `Sen ${userStr} yazdın; doğrusu ${targetStr} (${diffs.join('; ')}).`;
  }

  return en
    ? `You wrote ${userStr}; the melody was ${targetStr}. Let’s hear it slowly from the first note.`
    : `Sen ${userStr} yazdın; doğru ezgi ${targetStr}. İlk sesten adım adım tekrar dinleyelim.`;
}

/**
 * Generates a concise Miyo comparison for Rhythm Repetition timing/count mistakes.
 */
export function buildWrongRhythmExplanation(
  question: EarQuestion,
  userTapCount: number,
  matchedCount: number,
  expectedCount: number,
  accuracyPercent: number,
  lang: Language = getLanguage()
): string {
  const en = lang === 'en';
  const rhythm = question.rhythm;
  const targetDesc = rhythm
    ? `${rhythm.name} (${rhythm.syllableGuide})`
    : question.answerTitle;

  if (userTapCount === 0) {
    return en
      ? `No taps detected — the pattern has ${expectedCount} beats: ${targetDesc}.`
      : `Hiç vuruş algılanmadı; doğrusu ${expectedCount} vuruşluk ${targetDesc}.`;
  }
  if (userTapCount < expectedCount) {
    const missing = expectedCount - userTapCount;
    return en
      ? `You tapped ${userTapCount} times (${missing} ${missing === 1 ? 'hit' : 'hits'} short); the pattern needs ${expectedCount}: ${targetDesc}.`
      : `Sen ${userTapCount} vuruş yaptın (${missing} eksik vuruş); doğrusu ${expectedCount} vuruşluk ${targetDesc}.`;
  }
  if (userTapCount > expectedCount) {
    const extra = userTapCount - expectedCount;
    return en
      ? `You tapped ${userTapCount} times (${extra} extra ${extra === 1 ? 'hit' : 'hits'}); the pattern has ${expectedCount}: ${targetDesc}.`
      : `Sen ${userTapCount} vuruş yaptın (${extra} fazla vuruş); doğrusu ${expectedCount} vuruşluk ${targetDesc}.`;
  }
  return en
    ? `Right number of taps (${userTapCount}), but the timing drifted (${accuracyPercent}% match, ${matchedCount}/${expectedCount} locked in): ${targetDesc}.`
    : `Vuruş sayın (${userTapCount}) doğru ama zamanlama kaydı (%${accuracyPercent} uyum, ${matchedCount}/${expectedCount} tuttu); doğrusu ${targetDesc}.`;
}
