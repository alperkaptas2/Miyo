import { useSyncExternalStore } from 'react';
import { Language, getLanguage } from '../i18n';
import { AbrsmGrade, LevelId } from '../types/music';

const STORAGE_KEY = 'miyo_show_theory_guides_v1';

function readInitialGuidesPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'false' || raw === '0') return false;
    return true;
  } catch {
    return true;
  }
}

let showTheoryGuidesState: boolean = readInitialGuidesPreference();
const listeners = new Set<() => void>();

export function getShowTheoryGuides(): boolean {
  return showTheoryGuidesState;
}

export function setShowTheoryGuides(enabled: boolean): void {
  if (showTheoryGuidesState === enabled) return;
  showTheoryGuidesState = enabled;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
  listeners.forEach((cb) => cb());
}

export function toggleShowTheoryGuides(): void {
  setShowTheoryGuides(!showTheoryGuidesState);
}

function subscribeGuides(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useShowTheoryGuides(): boolean {
  return useSyncExternalStore(subscribeGuides, getShowTheoryGuides, () => true);
}

export interface AbrsmGradeMeta {
  grade: AbrsmGrade;
  badge: string;
  title: string;
  summary: string;
  accent: string;
}

export function getAbrsmGradeMetas(lang: Language = getLanguage()): AbrsmGradeMeta[] {
  const en = lang === 'en';
  return [
    {
      grade: 1,
      badge: en ? 'Grade 1' : '1. Kademe',
      title: en ? 'Foundations of Music Theory' : 'Temel Müzik Teorisi',
      summary: en
        ? 'Stave, Treble & Bass clefs, note values, 2/4–4/4, C/G/D/F major & basic intervals'
        : 'Dizek, Sol & Fa anahtarı, nota değerleri, 2/4–4/4, temel tonlar ve aralık sayıları',
      accent: '#E2C07D',
    },
    {
      grade: 2,
      badge: en ? 'Grade 2' : '2. Kademe',
      title: en ? 'Intervals, Ledger Lines & Minor Keys' : 'Aralıklar, Ek Çizgiler ve İlk Minörler',
      summary: en
        ? '2nds to 8ves, triplets, 2/2 & 3/8, A/B♭/E♭ major, A/E/D minor & Grade 2 terms'
        : '2’li–8’li aralıklar, üçlemeler, 2/2 & 3/8, 3 diyez/bemole kadar tonlar',
      accent: '#60A5FA',
    },
    {
      grade: 3,
      badge: en ? 'Grade 3' : '3. Kademe',
      title: en ? 'Keys, Scales, Compound Time & Dictation' : 'Donanım, Gamlar, Bileşik Ölçü ve Dikte',
      summary: en
        ? 'Up to 4♯/4♭, harmonic & melodic minors, 6/8–12/8, modes, multi-note & treble dictation'
        : '4♯/4♭’e kadar tonlar, armonik/melodik minör, 6/8–12/8, modlar ve ezgi diktesi',
      accent: '#34D399',
    },
    {
      grade: 4,
      badge: en ? 'Grade 4' : '4. Kademe',
      title: en ? 'C-Clefs, Triads, Ornaments & Orchestra' : 'Do Anahtarları, Akorlar, Süslemeler ve Orkestra',
      summary: en
        ? 'Alto & Tenor clefs, double accidentals, I–IV–V triads, Grade 1–5 terms & instruments'
        : 'Alto & Tenor anahtarları, çift değiştiriciler, I–IV–V üçlüleri, terimler ve çalgılar',
      accent: '#A78BFA',
    },
    {
      grade: 5,
      badge: en ? 'Grade 5' : '5. Kademe',
      title: en ? 'Cadences, Inversions, Bass Dictation & Harmony' : 'Kadanslar, Çevrimler, Bas Dikte ve Armoni',
      summary: en
        ? 'Cadences (V–I, IV–I, x–V, V–vi), a/b/c inversions, 4-note chords, progressions & transposing'
        : 'Kadanslar, a/b/c çevrimler, 4 sesli akorlar, akor yürüyüşleri ve transpozisyon',
      accent: '#F472B6',
    },
  ];
}

export interface TheoryGuideCard {
  heading: string;
  symbol?: string;
  bullets: string[];
}

export interface LevelTheoryGuide {
  levelId: LevelId;
  abrsmGrade: AbrsmGrade;
  title: string;
  subtitle: string;
  cards: TheoryGuideCard[];
  quickRule: string;
}

export function getLevelTheoryGuide(
  levelId: LevelId,
  lang: Language = getLanguage()
): LevelTheoryGuide {
  const en = lang === 'en';

  const guides: Record<LevelId, LevelTheoryGuide> = {
    1: {
      levelId: 1,
      abrsmGrade: 1,
      title: en ? 'What Are the Stave, Notes & Clefs?' : 'Dizek, Nota ve Anahtarlar Nedir?',
      subtitle: en
        ? 'Grade 1 Starter Guide · Read in 30 seconds before practising'
        : '1. Kademe Başlangıç Özeti · Pratiğe başlamadan 30 saniyede göz at',
      cards: [
        {
          heading: en ? '1. The Stave & Ledger Lines' : '1. Dizek (Porte) ve Ek Çizgiler',
          symbol: '≡ 5 / 4',
          bullets: en
            ? [
                'A stave (staff) has 5 horizontal lines and 4 spaces, always counted from bottom to top.',
                'Higher pitches sit higher on the stave; lower pitches sit lower.',
                'Short extra lines above or below the stave are called ledger lines (e.g. Middle C sits on 1 ledger line below the treble stave).',
              ]
            : [
                'Dizek (porte), aşağıdan yukarıya doğru sayılan 5 paralel çizgi ve 4 aralıktan oluşur.',
                'Notalar dizekte yukarı çıktıkça ses tizleşir (incelir), aşağı indikçe pesleşir (kalınlaşır).',
                'Dizeğin dışına taşan sesler için eklenen kısa çizgilere ek çizgi denir (ör. Orta Do, Sol anahtarının altındaki 1. ek çizgidedir).',
              ],
        },
        {
          heading: en ? '2. Treble & Bass Clefs' : '2. Sol ve Fa Anahtarları',
          symbol: '𝄞  ·  𝄢',
          bullets: en
            ? [
                'Treble Clef (G clef): curls around line 2 → G4. Lines: E–G–B–D–F; Spaces: F–A–C–E.',
                'Bass Clef (F clef): two dots frame line 4 → F3. Lines: G–B–D–F–A; Spaces: A–C–E–G.',
                'Middle C (C4) links both staves: 1 ledger line below treble = 1 ledger line above bass.',
              ]
            : [
                'Sol Anahtarı (𝄞): 2. çizgiyi Sol4 olarak sabitler. Çizgiler: Mi–Sol–Si–Re–Fa; Aralıklar: Fa–La–Do–Mi.',
                'Fa Anahtarı (𝄢): İki noktası 4. çizgiyi Fa3 olarak sabitler. Çizgiler: Sol–Si–Re–Fa–La; Aralıklar: La–Do–Mi–Sol.',
                'Orta Do (Do4) iki anahtarı bağlar: Sol anahtarında altta 1. ek çizgi, Fa anahtarında üstte 1. ek çizgidir.',
              ],
        },
        {
          heading: en ? '3. Accidentals (♯, ♭, ♮)' : '3. Değiştirici İşaretler (♯, ♭, ♮)',
          symbol: '♯  ♭  ♮',
          bullets: en
            ? [
                'Sharp (♯) raises a note by one semitone; Flat (♭) lowers a note by one semitone.',
                'Natural (♮) cancels an earlier sharp or flat and returns the note to its natural pitch.',
                'An accidental applies to the same pitch for the rest of that bar only.',
              ]
            : [
                'Diyez (♯) notayı yarım ses tizleştirir; Bemol (♭) yarım ses pesleştirir.',
                'Natürel / Bekar (♮) önceki diyez veya bemolü iptal ederek notayı doğal haline döndürür.',
                'Ölçü içinde yazılan değiştirici, yalnızca o ölçü sonuna kadar geçerlidir.',
              ],
        },
      ],
      quickRule: en
        ? 'Theory Tip: Always check the clef FIRST before naming any note!'
        : 'Teori İpucu: Bir notayı adlandırmadan önce her zaman İLK olarak anahtara bak!',
    },
    2: {
      levelId: 2,
      abrsmGrade: 1,
      title: en ? 'Note Values, Rests & Time Signatures' : 'Nota Değerleri, Suslar ve Ölçü Sayıları',
      subtitle: en
        ? 'Grade 1–5 Rhythm Essentials'
        : '1–5. Kademe Ritim Temelleri',
      cards: [
        {
          heading: en ? '1. Note Values (British / Standard Names)' : '1. Nota Değerleri ve Süreleri',
          symbol: '𝅝 · 𝅗𝅥 · ♩ · ♪ · 𝅘𝅥𝅯',
          bullets: en
            ? [
                'Breve (𝅜) = 8 beats · Semibreve (𝅝) = 4 · Minim (𝅗𝅥) = 2 · Crotchet (♩) = 1.',
                'Quaver (♪) = ½ · Semiquaver (𝅘𝅥𝅯) = ¼ · Demisemiquaver (𝅘𝅥𝅰) = ⅛ beat.',
                'A dot after a note adds HALF its value (e.g. dotted minim 𝅗𝅥. = 3 crotchets = 6 quavers; double dot adds ½ + ¼).',
              ]
            : [
                'Breve (𝅜) = 8 vuruş · Birlik (𝅝) = 4 · İkilik (𝅗𝅥) = 2 · Dörtlük (♩) = 1 vuruş.',
                'Sekizlik (♪) = ½ · Onaltılık (𝅘𝅥𝅯) = ¼ · Otuzikilik (𝅘𝅥𝅰) = ⅛ vuruş.',
                'Noktalı nota kendi süresinin yarısı kadar uzar (ör. noktalı ikilik = 3 dörtlük = 6 sekizlik; çift nokta ½ + ¼ ekler).',
              ],
        },
        {
          heading: en ? '2. Simple, Compound & Irregular Time' : '2. Basit, Bileşik ve Aksak Ölçüler',
          symbol: '2/4 · 6/8 · 5/4',
          bullets: en
            ? [
                'Simple time (top 2, 3, 4): 2/4, 3/4, 4/4 (C), 2/2 (¢), 3/8 — beats divide into 2.',
                'Compound time (top 6, 9, 12): 6/8 (2 dotted crotchets), 9/8 (3), 12/8 (4), 6/16 (2 dotted quavers) — divide top by 3.',
                'Irregular time (Grade 5): 5/4, 5/8, 7/8 combine unequal groups of 2 and 3.',
              ]
            : [
                'Basit ölçüler (üst 2, 3, 4): 2/4, 3/4, 4/4 (C), 2/2 (¢), 3/8 — her vuruş ikiye bölünür.',
                'Bileşik ölçüler (üst 6, 9, 12): 6/8, 9/8, 12/8, 6/16, 9/16 — ana vuruş sayısı için üst rakamı 3’e böl!',
                'Aksak ölçüler (Grade 5): 5/4, 5/8, 7/8 gibi 2’li ve 3’lü grupların birleşimidir.',
              ],
        },
      ],
      quickRule: en
        ? 'Theory Tip: Top number = how many units; bottom number = which note value (2=minim, 4=crotchet, 8=quaver, 16=semiquaver).'
        : 'Teori İpucu: Üst sayı vuruş adedini, alt sayı birim notayı gösterir (2=ikilik, 4=dörtlük, 8=sekizlik, 16=onaltılık).',
    },
    3: {
      levelId: 3,
      abrsmGrade: 1,
      title: en ? 'Consonance, Dissonance & Interval Numbers' : 'Konsonans, Disonans ve Aralık Sayıları',
      subtitle: en ? 'Grade 1 Intervals & Harmony Intro' : '1. Kademe Aralık ve Uyum Temelleri',
      cards: [
        {
          heading: en ? '1. How to Count an Interval Number' : '1. Aralık Numarası Nasıl Sayılır?',
          symbol: '1st → 8ve',
          bullets: en
            ? [
                'Always count both the lower note and the upper note: C(1)–D(2)–E(3)–F(4) = 4th.',
                'Same pitch = 1st (unison); 8 letter names apart (C to C) = 8th / 8ve (octave).',
              ]
            : [
                'Başlangıç ve bitiş notalarının ikisi de sayılır: Do(1)–Re(2)–Mi(3)–Fa(4) = 4’lü.',
                'Aynı ses = 1’li (ünison); aynı ada dönen 8 seslik mesafe = 8’li (oktav).',
              ],
        },
        {
          heading: en ? '2. Consonance vs Dissonance' : '2. Konsonans ve Disonans Ayrımı',
          symbol: '3·5·6·8 vs 2·7',
          bullets: en
            ? [
                'Consonant intervals (3rds, 5ths, 6ths, 8ves) sound stable, open, and resolved.',
                'Dissonant intervals (2nds, 7ths, tritones) create acoustic tension that wants to resolve.',
              ]
            : [
                'Konsonant aralıklar (3’lü, 5’li, 6’lı, 8’li) dingin, uyumlu ve kararlı tınlar.',
                'Disonant aralıklar (2’li, 7’li, triton) çözülme isteği doğuran gerilimli tını verir.',
              ],
        },
      ],
      quickRule: en
        ? 'Theory Tip: Grade 1 asks for interval numbers; Grade 3 adds qualities (major/minor/perfect).'
        : 'Teori İpucu: 1–2. kademede aralık numarası, 3. kademeden itibaren nitelik (büyük/küçük/tam) sorulur.',
    },
    4: {
      levelId: 4,
      abrsmGrade: 2,
      title: en ? '2nds & 3rds — Major vs Minor Colour' : '2’li ve 3’lü Aralıklar — Büyük ve Küçük Tını',
      subtitle: en ? 'Grade 2–3 Interval Quality Guide' : '2–3. Kademe Temel Aralık Rehberi',
      cards: [
        {
          heading: en ? 'Semitone Distance Table' : 'Yarım Ses (Semitone) Tablosu',
          symbol: 'm2 · M2 · m3 · M3',
          bullets: en
            ? [
                'Minor 2nd = 1 semitone (tense, Jaws motif) · Major 2nd = 2 semitones (1 whole tone, scale step).',
                'Minor 3rd = 3 semitones (warm/sad minor triad start) · Major 3rd = 4 semitones (bright major triad start).',
              ]
            : [
                'Küçük 2’li (m2) = 1 yarım ton (gerilimli) · Büyük 2’li (B2) = 2 yarım ton (1 tam ses, gam adımı).',
                'Küçük 3’lü (m3) = 3 yarım ton (hüzünlü minör başlangıcı) · Büyük 3’lü (B3) = 4 yarım ton (parlak majör başlangıcı).',
              ],
        },
      ],
      quickRule: en
        ? 'Listen to the emotional brightness: Major 3rd opens brightly, Minor 3rd leans inward.'
        : 'Tını rengine odaklan: Büyük 3’lü parlak ve açık, Küçük 3’lü içe dönük ve hüzünlüdür.',
    },
    5: {
      levelId: 5,
      abrsmGrade: 2,
      title: en ? '4ths, 5ths, Tritone & Diminished/Augmented' : '4’lü, 5’li, Triton ve Eksik/Artık Aralıklar',
      subtitle: en ? 'Grade 2–4 Perfect, Augmented & Diminished Intervals' : '2–4. Kademe Tam, Artık ve Eksik Aralıklar',
      cards: [
        {
          heading: en ? 'Perfect vs Diminished / Augmented' : 'Tam Aralıkların Değişimi',
          symbol: 'P4 · TT · P5',
          bullets: en
            ? [
                'Perfect 4th = 5 semitones · Tritone (Aug 4th / Dim 5th) = 6 semitones · Perfect 5th = 7 semitones.',
                'Perfect intervals (1, 4, 5, 8) are NEVER major or minor: 1 semitone smaller = Diminished; 1 semitone larger = Augmented.',
              ]
            : [
                'Tam 4’lü = 5 yarım ton · Triton (Artık 4’lü / Eksik 5’li) = 6 yarım ton · Tam 5’li = 7 yarım ton.',
                'Tam aralıklar (1, 4, 5, 8) büyük/küçük olmaz: yarım ses daralınca Eksik, genişleyince Artık olur.',
              ],
        },
      ],
      quickRule: en
        ? 'Compare the upper note against the major scale of the lower note to verify quality in seconds.'
        : 'Alt notanın majör gamını düşün: 4. ve 5. dereceler doğal olarak Tam 4’lü ve Tam 5’lidir.',
    },
    6: {
      levelId: 6,
      abrsmGrade: 2,
      title: en ? 'Wide Intervals & Compound Intervals' : 'Geniş Aralıklar ve Bileşik Aralıklar',
      subtitle: en ? 'Grade 3–5 Simple & Compound Intervals' : '3–5. Kademe 6’lı, 7’li, 8’li ve Bileşik Aralıklar',
      cards: [
        {
          heading: en ? '6ths, 7ths & Octave' : '6’lı, 7’li ve Oktav',
          symbol: 'm6 · M6 · m7 · M7 · P8',
          bullets: en
            ? [
                'Minor 6th = 8 semitones · Major 6th = 9 · Minor 7th = 10 · Major 7th = 11 · Octave = 12.',
                'Compound intervals (Grade 5) exceed an octave: add 7 to the simple number (e.g. compound 2nd = 9th, compound 5th = 12th).',
              ]
            : [
                'Küçük 6’lı = 8 yarım ton · Büyük 6’lı = 9 · Küçük 7’li = 10 · Büyük 7’li = 11 · Tam 8’li = 12.',
                'Bileşik aralıklar (Grade 5) oktavı aşar: basit numaraya +7 ekle (ör. bileşik 2’li = 9’lu, bileşik 5’li = 12’li).',
              ],
        },
      ],
      quickRule: en
        ? 'Sing down from the octave: 1 semitone below octave = Major 7th; 2 semitones below = Minor 7th.'
        : 'Oktavdan geriye düşün: oktavdan 1 yarım ton aşağısı Büyük 7’li, 2 yarım ton aşağısı Küçük 7’lidir.',
    },
    7: {
      levelId: 7,
      abrsmGrade: 3,
      title: en ? 'Key Signatures & Relative Minors (0–7 ♯/♭)' : 'Donanım ve İlgili Minör Bulma (0–7 ♯/♭)',
      subtitle: en ? 'Grade 1–5 Circle of Fifths Cheat Sheet' : '1–5. Kademe Beşliler Çemberi Özeti',
      cards: [
        {
          heading: en ? 'Order of Sharps & Flats' : 'Diyez ve Bemol Sırası',
          symbol: 'F C G D A E B',
          bullets: en
            ? [
                'Sharps order: F♯ – C♯ – G♯ – D♯ – A♯ – E♯ – B♯. Last sharp + 1 semitone = Major tonic!',
                'Flats order: B♭ – E♭ – A♭ – D♭ – G♭ – C♭ – F♭. Second-to-last flat = Major tonic (1♭ = F major).',
                'Relative minor sits 3 semitones (a minor 3rd) BELOW its major key (e.g. C major ↔ A minor, G major ↔ E minor).',
              ]
            : [
                'Diyez sırası: Fa – Do – Sol – Re – La – Mi – Si. Son diyezin yarım ses üstü = Majör ton!',
                'Bemol sırası: Si – Mi – La – Re – Sol – Do – Fa. Sondan bir önceki bemol = Majör ton (1♭ = Fa Majör).',
                'İlgili minör, majör tonun 3 yarım ton (küçük 3’lü) AŞAĞISINDADIR (Do Majör ↔ La Minör, Sol Majör ↔ Mi Minör).',
              ],
        },
      ],
      quickRule: en
        ? 'Grade Progression: Grade 1 (0–2♯, 1♭) → Grade 2 (3♯/3♭) → Grade 3 (4♯/4♭) → Grade 4 (5♯/5♭) → Grade 5 (6♯/6♭).'
        : 'Kademe İlerlemesi: 1. Kademe (0–2♯, 1♭) → 2. Kademe (3♯/3♭) → 3. Kademe (4♯/4♭) → 4. Kademe (5♯/5♭) → 5. Kademe (6♯/6♭).',
    },
    8: {
      levelId: 8,
      abrsmGrade: 3,
      title: en ? 'Scales & Technical Degree Names' : 'Gamlar ve Ton Derece Adları',
      subtitle: en ? 'Grade 1–5 Major, Minor & Chromatic Scales' : '1–5. Kademe Majör, Minör ve Kromatik Gamlar',
      cards: [
        {
          heading: en ? '1. The 4 Essential Scale Types' : '1. Dört Temel Gam Türü',
          symbol: 'T–T–S–T–T–T–S',
          bullets: en
            ? [
                'Major: semitones between 3–4 & 7–8. Natural Minor: follows key signature with lowered 7th.',
                'Harmonic Minor: raises 7th degree (creates an augmented 2nd between 6 and 7).',
                'Melodic Minor: raises 6th & 7th ascending, lowers them back descending.',
              ]
            : [
                'Majör: yarım sesler 3–4 ve 7–8 arasında. Doğal Minör: donanıma tam uyar (doğal 7. derece).',
                'Armonik Minör: 7. derece yarım ses tizleşir (6–7 arasında 1,5 ton / artık 2’li oluşur).',
                'Melodik Minör: çıkarken 6 ve 7 tizleşir, inerken doğal minöre döner.',
              ],
        },
        {
          heading: en ? '2. Technical Names (Grade 4–5)' : '2. Derecelerin Teknik Adları (Grade 4–5)',
          symbol: 'I → VII',
          bullets: en
            ? [
                '1st Tonic · 2nd Supertonic · 3rd Mediant · 4th Subdominant',
                '5th Dominant · 6th Submediant · 7th Leading note',
              ]
            : [
                '1. Tonik (Eksen) · 2. Üst Eksen (Supertonic) · 3. Ortan (Mediant) · 4. Alt Çeken (Subdominant)',
                '5. Çeken (Dominant) · 6. Alt Ortan (Submediant) · 7. Yeden (Leading note)',
              ],
        },
      ],
      quickRule: en
        ? 'Focus on the 6th and 7th degrees at the top of a minor scale—they instantly identify Natural, Harmonic, or Melodic!'
        : 'Minör gamın üst yarısındaki 6. ve 7. derecelere kulak ver: Doğal, Armonik ve Melodik farkı tam oradadır!',
    },
    9: {
      levelId: 9,
      abrsmGrade: 3,
      title: en ? 'Church Modes & Compound Rhythm Theory' : 'Kilise Modları ve Bileşik Ritim Teorisi',
      subtitle: en ? '7 Diatonic Modes + Grade 3–5 Rhythm Theory' : '7 Kilise Modu + 3–5. Kademe Ritim Teorisi',
      cards: [
        {
          heading: en ? 'Signature Colour Note of Each Mode' : 'Her Modun Karakteristik Notası',
          symbol: 'I · D · P · L · M · A · Lo',
          bullets: en
            ? [
                'Major-family: Ionian (Major), Lydian (♯4 — bright/dreamy), Mixolydian (♭7 — folk/blues).',
                'Minor-family: Aeolian (Natural Minor), Dorian (♮6 — warm jazz), Phrygian (♭2 — Spanish/Hicaz feel), Locrian (♭2 & ♭5).',
              ]
            : [
                'Majör ailesi: Ionian (Majör), Lydian (♯4 — rüyamsı parlak), Mixolydian (♭7 — halk/blues).',
                'Minör ailesi: Aeolian (Doğal Minör), Dorian (♮6 — sıcak caz), Phrygian (♭2 — İspanyol/Kürdî tını), Locrian (♭2 ve ♭5).',
              ],
        },
      ],
      quickRule: en
        ? 'First decide Major 3rd vs Minor 3rd, then check the single characteristic note (♯4, ♭7, ♮6, or ♭2).'
        : 'Önce 3. derecenin majör mü minör mü olduğunu duy, ardından tek karakteristik notayı (♯4, ♭7, ♮6, ♭2) yakala.',
    },
    10: {
      levelId: 10,
      abrsmGrade: 3,
      title: en ? 'Hearing 2 & 3 Simultaneous Notes' : '2 ve 3 Sesi Aynı Anda İşitme',
      subtitle: en ? 'Conservatory Polyphonic Ear Strategy' : 'Konservatuvar Çoklu Ses Çözümleme Tekniği',
      cards: [
        {
          heading: en ? 'Outer-Voices-First Method' : 'Önce Dış Sesler Yöntemi',
          symbol: 'Bass → Top → Middle',
          bullets: en
            ? [
                'Always anchor the LOWEST (bass) pitch first using Middle C as your reference.',
                'Next pick out the HIGHEST (soprano) pitch, then hear the middle note filling the harmony.',
              ]
            : [
                'Önce referans Orta Do’yu kullanarak EN PES (bas) sesi yakala.',
                'Ardından EN TİZ (üst) sesi bul; 3 sesli sorularda en son aradaki orta sesi yerleştir.',
              ],
        },
      ],
      quickRule: en
        ? 'Use Slow Arpeggio whenever you want to verify the middle note in practice mode.'
        : 'Alıştırma modunda orta sesten emin olmak için Yavaş Arpej düğmesinden yararlanabilirsin.',
    },
    11: {
      levelId: 11,
      abrsmGrade: 3,
      title: en ? 'Melodic Dictation (Treble Clef)' : 'Ezgi Diktesi (Sol Anahtarı)',
      subtitle: en ? 'Step-by-Step Sight & Ear Dictation' : 'Adım Adım Ezgi Diktesi Tekniği',
      cards: [
        {
          heading: en ? 'Contour Before Notes' : 'Notalardan Önce Ezgi Yönü',
          symbol: '↗  →  ↘',
          bullets: en
            ? [
                'The first note is your anchor—listen whether the next note moves up, down, or leaps.',
                'Sing the whole 3–4 note phrase silently in your head before placing notes on the stave.',
              ]
            : [
                'İlk ses senin çıpandır—sonraki sesin çıkıcı mı, inici mi, yoksa atlayarak mı gittiğini izle.',
                'Dizeğe işaretlemeden önce 3–4 notalık ezgiyi içinden mırıldanarak sabitle.',
              ],
        },
      ],
      quickRule: en
        ? 'Play your own notated melody back to compare it directly with the target melody.'
        : 'Kendi yerleştirdiğin notaları çalıp hedef ezgiyle karşılaştırarak hatalı adımı anında yakalayabilirsin.',
    },
    12: {
      levelId: 12,
      abrsmGrade: 4,
      title: en ? 'Alto & Tenor Clefs, Double Accidentals & Transposition' : 'Alto & Tenor Anahtarları, Çift Değiştirici ve Transpozisyon',
      subtitle: en ? 'Grade 4–5 Advanced Pitch Mastery' : '4–5. Kademe İleri Perde Rehberi',
      cards: [
        {
          heading: en ? '1. C-Clefs (Alto & Tenor)' : '1. Do Anahtarları (Alto ve Tenor)',
          symbol: '𝄡  3. / 4.',
          bullets: en
            ? [
                'Alto Clef (Grade 4): centres on line 3 = Middle C (C4). Used for viola.',
                'Tenor Clef (Grade 5): centres on line 4 = Middle C (C4). Used for high cello, bassoon & trombone.',
              ]
            : [
                'Alto Do Anahtarı (Grade 4): ortası 3. çizgiyi = Orta Do (Do4) gösterir (Viyola).',
                'Tenor Do Anahtarı (Grade 5): ortası 4. çizgiyi = Orta Do (Do4) gösterir (Çello, fagot, trombon tiz bölgesi).',
              ],
        },
        {
          heading: en ? '2. Enharmonics & Transposing Instruments' : '2. Anarmonik Eşitlik ve Transpoze Çalgılar',
          symbol: '𝄪 · 𝄫 · B♭/A/F',
          bullets: en
            ? [
                'Double sharp (𝄪) = +2 semitones; Double flat (𝄫) = −2 semitones (e.g. B𝄫 = A♮, F♯ = G♭).',
                'Written C sounds as the instrument’s key: Clarinet in B♭ (−M2), Clarinet in A (−m3), Horn in F (−P5).',
              ]
            : [
                'Çift diyez (𝄪) = +2 yarım ton; Çift bemol (𝄫) = −2 yarım ton (ör. Si𝄫 = La♮, Fa♯ = Sol♭).',
                'Transpoze çalgılar: Si♭ Klarnet/Trompet (B2 pes), La Klarnet (m3 pes), Fa Korno (Tam 5’li pes) tınlar.',
              ],
        },
      ],
      quickRule: en
        ? 'Spot the centre notch of the C-clef first: 3rd line = Alto, 4th line = Tenor—both point straight to Middle C!'
        : 'Do anahtarının ortasına bak: 3. çizgideyse Alto, 4. çizgideyse Tenor—her ikisi de Orta Do’yu gösterir!',
    },
    13: {
      levelId: 13,
      abrsmGrade: 4,
      title: en ? 'Triads, Primary Chords (I–IV–V) & a/b/c Inversions' : 'Akorlar, I–IV–V Üçlüleri ve a/b/c Çevrimleri',
      subtitle: en ? 'Grade 4–5 Chord Structure Guide' : '4–5. Kademe Akor ve Çevrim Rehberi',
      cards: [
        {
          heading: en ? '1. Triad Qualities & Primary Chords' : '1. Üçlü Akor Türleri ve Ana Dereceler',
          symbol: 'I · IV · V',
          bullets: en
            ? [
                'Major (4+3 semitones, bright), Minor (3+4, warm/sad), Diminished (3+3, tense), Augmented (4+4, floating).',
                'Primary triads are built on degree 1 (Tonic I), degree 4 (Subdominant IV), and degree 5 (Dominant V).',
              ]
            : [
                'Majör (4+3 yarım ton, parlak), Minör (3+4, hüzünlü), Eksik (3+3, sıkışık), Artık (4+4, gerilimli).',
                'Ana üçlüler: 1. derece Tonik (I), 4. derece Alt Çeken (IV) ve 5. derece Çeken (V) üzerine kurulur.',
              ],
        },
        {
          heading: en ? '2. Inversion Letters (a / b / c)' : '2. Çevrim Harfleri (a / b / c)',
          symbol: 'Ia · Ib · Ic',
          bullets: en
            ? [
                'a = Root position (root in bass) · b = 1st inversion (3rd in bass) · c = 2nd inversion (5th in bass).',
              ]
            : [
                'a = Kök durum (kök basta) · b = 1. çevrim (3’lü basta) · c = 2. çevrim (5’li basta).',
              ],
        },
      ],
      quickRule: en
        ? 'In minor keys, remember the Dominant (V) triad uses the raised 7th (leading note)!'
        : 'Minör tonlarda Çeken (V) akorunun 3’lüsü armonik minörün tizleşmiş yeden sesini alır!',
    },
    14: {
      levelId: 14,
      abrsmGrade: 5,
      title: en ? 'The Four Core Cadences' : 'Dört Temel Kadans',
      subtitle: en ? 'Grade 5 Cadences & Harmonic Punctuation' : '5. Kademe Kadans Rehberi',
      cards: [
        {
          heading: en ? 'Musical Punctuation Marks' : 'Müziğin Noktalama İşaretleri',
          symbol: 'V–I · IV–I · x–V · V–vi',
          bullets: en
            ? [
                'Perfect (V → I): full stop, decisive resolution back home to the tonic.',
                'Plagal (IV → I): soft “Amen” resolution from subdominant to tonic.',
                'Imperfect (I, II, or IV → V): comma/question mark—pauses openly on the dominant.',
                'Interrupted (V → vi): surprise twist—expects I, lands on the relative minor vi.',
              ]
            : [
                'Tam Kadans (V → I): kesin nokta hissi, çekenden toniğe tam çözülme.',
                'Plagal Kadans (IV → I): yumuşak “Amin” bitişi, alt çekenden toniğe.',
                'Yarım Kadans (I, II veya IV → V): virgül/soru işareti gibi çekende (V) havada asılı kalır.',
                'Kırık Kadans (V → vi): sürpriz dönüş—I beklerken ilgili minör vi’ya gider.',
              ],
        },
      ],
      quickRule: en
        ? 'Listen to the FINAL chord: if it feels unfinished it is Imperfect (V); if surprised, Interrupted (vi).'
        : 'SON akora odaklan: havada asılıysa Yarım (V), sürpriz hüzünlü döndüyse Kırık (vi), tam bittiyse Tam (V→I) veya Plagal (IV→I)!',
    },
    15: {
      levelId: 15,
      abrsmGrade: 4,
      title: en ? 'Terms, Signs, Ornaments, Instruments & Voices' : 'Terimler, İşaretler, Süslemeler, Çalgılar ve Sesler',
      subtitle: en ? 'Grade 1–5 Complete Expression & Orchestra Guide' : '1–5. Kademe İfade, Süsleme ve Orkestra Özeti',
      cards: [
        {
          heading: en ? '1. Dynamics, Articulation & Ornaments' : '1. Dinamikler, Artikülasyon ve Süslemeler',
          symbol: 'pp → ff · sf · 𝄋',
          bullets: en
            ? [
                'Dynamics: pp < p < mp < mf < f < ff · cresc. (louder), dim./decresc. (quieter), sf (forced, accented).',
                'Ornaments (Grade 4–5): trill (tr), upper turn (~), mordent, appoggiatura (on the beat), acciaccatura (slashed, crushed).',
              ]
            : [
                'Dinamikler: pp < p < mp < mf < f < ff · cresc. (güçlenerek), dim./decresc. (hafifleyerek), sf (ani güçlü vurgu).',
                'Süslemeler (4–5. Kademe): tril (tr), grup (upper turn), mordent, appoggiatura (vuruşta), acciaccatura (çizgili çarpma).',
              ],
        },
        {
          heading: en ? '2. Orchestra Families & Voice Order' : '2. Orkestra Aileleri ve İnsan Sesleri',
          symbol: 'S · Mz · A · T · Br · B',
          bullets: en
            ? [
                'Strings (high→low): Violin, Viola, Cello, Double bass (arco = bow, pizz. = plucked, con sord. = muted).',
                'Woodwind: Flute, Oboe (double reed), Clarinet (single reed), Bassoon (double reed). Brass: Trumpet, Horn, Trombone, Tuba.',
                'Voices (high→low): Soprano → Mezzo-soprano → Alto → Tenor → Baritone → Bass.',
              ]
            : [
                'Yaylılar (tiz→pes): Keman, Viyola, Çello, Kontrbas (arco = yayla, pizz. = parmakla, con sord. = surdinli).',
                'Tahta Üflemeli: Flüt, Obua (çift kamış), Klarnet (tek kamış), Fagot (çift kamış). Bakır: Trompet, Korno, Trombon, Tuba.',
                'İnsan Sesleri (tiz→pes): Soprano → Mezzo-soprano → Alto → Tenor → Bariton → Bas.',
              ],
        },
      ],
      quickRule: en
        ? 'Theory Tip: Bassoon is WOODWIND (not brass), Cymbals have INDEFINITE pitch, and Double bass is lower than Cello.'
        : 'Teori İpucu: Fagot TAHTA üflemelidir, ziller belirsiz perdelidir ve en pes yaylı Kontrbas’tır.',
    },
    16: {
      levelId: 16,
      abrsmGrade: 5,
      title: en ? 'Bass Clef Melodic Dictation' : 'Fa Anahtarı Ezgi Diktesi',
      subtitle: en ? 'Low-Register Conservatory Dictation (4–5 Notes)' : 'Pes Bölge Uzun Ezgi Diktesi (4–5 Nota)',
      cards: [
        {
          heading: en ? 'Reading & Hearing the Bass Register' : 'Bas Bölgesinde İşitme ve Yazım',
          symbol: '𝄢  F3 (4. çizgi)',
          bullets: en
            ? [
                'Bass clef lines from bottom to top: G2 – B2 – D3 – F3 – A3; spaces: A2 – C3 – E3 – G3.',
                'Lower frequencies blend more closely—hum the bass notes up an octave if helpful while mapping intervals.',
              ]
            : [
                'Fa anahtarı çizgileri (alttan üste): Sol2 – Si2 – Re3 – Fa3 – La3; aralıklar: La2 – Do3 – Mi3 – Sol3.',
                'Pes sesler daha koyu tınlar; gerekirse ezgiyi bir oktav yukarıdan mırıldanıp aralıkları netleştir.',
              ],
        },
      ],
      quickRule: en
        ? 'Anchor on the 4th line (F3) and track step-vs-leap movement across the 4–5 note phrase.'
        : '4. çizgiyi (Fa3) referans al ve 4–5 notalık cümlede yanaşık adım mı atlama mı olduğunu izle.',
    },
    17: {
      levelId: 17,
      abrsmGrade: 5,
      title: en ? 'Four-Note Chords & Seventh Voicings' : 'Dört Sesli Akorlar ve 7’li Yapılar',
      subtitle: en ? 'Dominant 7th, Major 7th, Minor 7th & Diminished 7th' : 'Dominant 7’li, Maj7, Min7 ve Eksik 7’li İşitme',
      cards: [
        {
          heading: en ? '4-Voice Chord Colour Clues' : '4 Sesli Akor Renk İpuçları',
          symbol: 'V7 · Maj7 · m7 · °7',
          bullets: en
            ? [
                'Dominant 7th (V7): bright major triad + tense minor 7th pulling strongly to tonic.',
                'Major 7th (Maj7): lush, dreamy shimmer; Minor 7th (m7): warm jazz softness; Dim 7th (°7): symmetrical suspense.',
              ]
            : [
                'Dominant 7’li (V7): parlak majör üçlü + toniğe çekim kuran gerilimli küçük 7’li.',
                'Maj7: ışıltılı ve rüyamsı; Min7: yumuşak caz rengi; Eksik 7’li (°7): simetrik gerilim.',
              ],
        },
      ],
      quickRule: en
        ? 'Find the bass note and the top note first, then fill the two inner chord tones.'
        : 'Önce en pes ve en tiz iki dış sesi bul, ardından ortadaki iki armonik sesi yerleştir.',
    },
    18: {
      levelId: 18,
      abrsmGrade: 5,
      title: en ? 'Harmonic Progressions & Music in Context' : 'Akor Yürüyüşleri ve Bağlam İçinde Müzik',
      subtitle: en ? 'Grade 5 Finale · Functional Harmony & Analysis' : '5. Kademe Finali · Fonksiyonel Armoni ve Analiz',
      cards: [
        {
          heading: en ? 'Tracking the Bass Line & Functions' : 'Bas Hattı ve Armonik Fonksiyonları İzleme',
          symbol: 'I · ii · IV · V · vi',
          bullets: en
            ? [
                'Uppercase Roman numerals (I, IV, V) = Major chords; lowercase (ii, iii, vi) = Minor chords.',
                'Follow the bass movement: I–IV–V–I (classical), I–V–vi–IV (pop/modern), I–vi–ii–V (turnaround).',
              ]
            : [
                'Büyük Romen rakamları (I, IV, V) = Majör akorlar; küçükler (ii, iii, vi) = Minör akorlardır.',
                'Bas hattını takip et: I–IV–V–I (klasik), I–V–vi–IV (modern), I–vi–ii–V (döngü).',
              ],
        },
      ],
      quickRule: en
        ? 'Every harmonic progression combines your Grade 1–5 skills: bass motion, chord quality, and closing cadence!'
        : 'Akor yürüyüşleri 1’den 5’e tüm teori ve işitme becerilerini birleştirir: bas hattı, akor rengi ve bitiş kadansı!',
    },
  };

  return guides[levelId];
}
