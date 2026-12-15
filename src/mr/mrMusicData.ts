import { diatonicStepToMidi, midiToSolfege, MiyoMood } from '../types/music';

export type MRGameMode = 'interval' | 'dictation' | 'free';

export interface MRNotePaletteItem {
  id: string;
  diatonicStep: number; // E4 = 0, C4 = -2, D4 = -1, F4 = 1, G4 = 2, A4 = 3, B4 = 4, C5 = 5, D5 = 6, E5 = 7
  midi: number;
  shortName: string; // 'Do', 'Re', ...
  fullName: string; // 'Do4', 'Re4', ...
  accentHex: number;
}

/**
 * Natural diatonic steps from Do4 (-2) up to Mi5 (7) that snap onto the 3D Treble Staff.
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

/**
 * Full vertical range supported when dragging notes onto the 3D staff (Do4 to Fa5).
 */
export const MR_MIN_STAFF_STEP = -2; // Do4 (ledger line below)
export const MR_MAX_STAFF_STEP = 8;  // Fa5 (top line)

export interface MRChallenge {
  id: string;
  mode: MRGameMode;
  title: string;
  targetSteps: number[]; // diatonic steps for each slot
  targetMidis: number[];
  lockedFirstSlot: boolean;
  miyoPrompt: string;
  successSpeech: string;
  hintSpeech: string;
}

const INTERVAL_TEMPLATES: Array<{
  name: string;
  rootStep: number;
  offsetStep: number;
  tip: string;
}> = [
  { name: "Büyük 2'li", rootStep: -2, offsetStep: 1, tip: 'İkinci ses sadece bir basamak yukarıda!' },
  { name: "Büyük 3'lü", rootStep: -2, offsetStep: 2, tip: 'Do ile Mi arası parlak bir üçlü; bir çizgi atlayıp üst çizgiye bırak.' },
  { name: "Tam 4'lü", rootStep: -2, offsetStep: 3, tip: 'Marş gibi güçlü tınlayan Tam 4’lü: Do4’ten Fa4’e!' },
  { name: "Tam 5'li", rootStep: -2, offsetStep: 4, tip: 'Çok açık ve güçlü Tam 5’li: Do4’ten Sol4’e!' },
  { name: "Küçük 3'lü", rootStep: -1, offsetStep: 2, tip: 'Re4’ten Fa4’e hüzünlü ve yumuşak bir üçlü.' },
  { name: "Tam 4'lü", rootStep: 0, offsetStep: 3, tip: 'Mi4’ten La4’e net bir dörtlü sıçrama.' },
  { name: "Tam 5'li", rootStep: -1, offsetStep: 4, tip: 'Re4’ten La4’e geniş ve sağlam beşli.' },
  { name: "Büyük 6'lı", rootStep: -2, offsetStep: 5, tip: 'Şarkısal ve sıcak Büyük 6’lı: Do4’ten La4’e!' },
  { name: "Oktav (8'li)", rootStep: -2, offsetStep: 7, tip: 'Aynı notanın bir üst oktavı: Do4’ten Do5’e!' },
];

const MELODY_TEMPLATES: Array<{
  title: string;
  steps: number[];
  tip: string;
}> = [
  {
    title: 'Çıkıcı Do Majör Motif',
    steps: [-2, -1, 0, 2], // Do4 Re4 Mi4 Sol4
    tip: 'İlk üç ses adım adım yükseliyor, son ses bir basamak atlayıp Sol4’e çıkıyor.',
  },
  {
    title: 'Klasik Arpej',
    steps: [-2, 0, 2, 5], // Do4 Mi4 Sol4 Do5
    tip: 'Bu bir Do Majör arpeji: Do4, Mi4, Sol4 ve üst Do5!',
  },
  {
    title: 'Yumuşak Dalga',
    steps: [0, 1, 2, 0], // Mi4 Fa4 Sol4 Mi4
    tip: 'Mi4’ten başlayıp Sol4’e tırmanıyor ve tekrar Mi4’e dönüyor.',
  },
  {
    title: 'İnici Ezgi',
    steps: [2, 1, 0, -2], // Sol4 Fa4 Mi4 Do4
    tip: 'Sol4’ten aşağı doğru inip kök ses Do4’te karar kılıyor.',
  },
  {
    title: 'Beşli Sıçrama',
    steps: [-2, 2, 1, 0], // Do4 Sol4 Fa4 Mi4
    tip: 'Önce Do4’ten Sol4’e güçlü bir beşli atlıyor, sonra adım adım iniyor.',
  },
  {
    title: 'Lirik Motif',
    steps: [-1, 0, 1, 3], // Re4 Mi4 Fa4 La4
    tip: 'Re4’ten başlayıp Fa4’e yükseliyor ve La4 ile parlıyor.',
  },
];

let challengeSeq = 0;

export function generateMRChallenge(mode: MRGameMode): MRChallenge {
  challengeSeq += 1;

  if (mode === 'free') {
    return {
      id: `mr-free-${challengeSeq}`,
      mode: 'free',
      title: 'Serbest 3D Dizek',
      targetSteps: [],
      targetMidis: [],
      lockedFirstSlot: false,
      miyoPrompt: 'Tepsiden istediğin notayı elinle tutup dizeğe bırak! Çal tuşuyla kendi ezgini dinle.',
      successSpeech: 'Harika bir ezgi oldu! Mırıldanmaya başladım bile.',
      hintSpeech: 'Notaları dizekte yukarı veya aşağı sürükleyerek istediğin çizgiye yerleştirebilirsin.',
    };
  }

  if (mode === 'interval') {
    const tpl = INTERVAL_TEMPLATES[Math.floor(Math.random() * INTERVAL_TEMPLATES.length)];
    const steps = [tpl.rootStep, tpl.rootStep + tpl.offsetStep];
    const midis = steps.map((s) => diatonicStepToMidi(s));
    const rootName = midiToSolfege(midis[0], true);
    const secondName = midiToSolfege(midis[1], true);

    return {
      id: `mr-int-${challengeSeq}`,
      mode: 'interval',
      title: `Aralık: ${tpl.name}`,
      targetSteps: steps,
      targetMidis: midis,
      lockedFirstSlot: true,
      miyoPrompt: `İlk ses ${rootName} dizekte hazır! Dinle ve ikinci sesi tepsiden tutup dizeğe bırak.`,
      successSpeech: `Süpersin! ${rootName} – ${secondName} (${tpl.name}) aralığını tam yerine koydun!`,
      hintSpeech: tpl.tip,
    };
  }

  const tpl = MELODY_TEMPLATES[Math.floor(Math.random() * MELODY_TEMPLATES.length)];
  const midis = tpl.steps.map((s) => diatonicStepToMidi(s));
  const firstName = midiToSolfege(midis[0], true);
  const fullNames = midis.map((m) => midiToSolfege(m, true)).join(' – ');

  return {
    id: `mr-dic-${challengeSeq}`,
    mode: 'dictation',
    title: tpl.title,
    targetSteps: [...tpl.steps],
    targetMidis: midis,
    lockedFirstSlot: true,
    miyoPrompt: `İlk nota ${firstName} yerleştirildi. Ezgiyi dinle ve kalan 3 notayı sırayla dizeğe bırak!`,
    successSpeech: `Bravo! ${fullNames} ezgisini hatasız yerleştirdin!`,
    hintSpeech: tpl.tip,
  };
}

export interface MRSceneStateSnapshot {
  mode: MRGameMode;
  challenge: MRChallenge;
  placedSteps: Array<number | null>; // 4 slots (2 active for interval, 4 for dictation/free)
  miyoMood: MiyoMood;
  miyoSpeech: string;
  isAnchoredOnTable: boolean;
  isPlacementMode: boolean;
  isXRSessionActive: boolean;
  isXRSupported: boolean;
  solvedCount: number;
}
