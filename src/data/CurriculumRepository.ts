import {
  AnswerOption,
  buildSpelledStaffNote,
  ClefType,
  EarQuestion,
  getClefDisplayName,
  LevelDefinition,
  LevelId,
  midiToSolfege,
  PlaybackStyle,
  RhythmPatternData,
  SpelledStaffNote,
  StaffAccidental,
} from '../types/music';
import { TIME_SIGNATURE_LIBRARY } from './timeSignatureBank';

export interface IntervalSpec {
  id: string;
  semitones: number;
  label: string;
  shortLabel: string;
  characterTip: string;
  level: 1 | 2 | 3;
}

export interface ChordSpec {
  id: string;
  label: string;
  shortLabel: string;
  intervals: number[]; // semitones from root in root position
  characterTip: string;
}

export interface CadenceSpec {
  id: string;
  label: string;
  shortLabel: string;
  romanLabels: string[];
  /** Scale degree offsets from tonic (in semitones) and chord quality */
  steps: Array<{ degreeOffset: number; quality: 'maj' | 'min' | 'dom7' }>;
  characterTip: string;
}

export const LEVEL_DEFINITIONS: LevelDefinition[] = [
  {
    id: 1,
    numberLabel: 'Seviye 01',
    title: 'Nota Okuma ve Tanıma',
    subtitle: 'Sol ve Fa anahtarında farklı oktavlarda, diyez, bemol, natürel ve ek çizgili notalar',
    category: 'note_reading',
    questionKind: 'note_reading',
    alwaysUnlocked: true,
    quickWorkshop: true,
    topics: ['Sol & Fa Anahtarı', 'Farklı Oktavlar', 'Diyez · Bemol · Natürel', 'Ek Çizgiler', 'A–D Seçenekleri'],
    miyoIntroTitle: 'Miyo ile Nota Okuma: Sol ve Fa Anahtarı',
    miyoIntroLines: [
      'Merhaba! Ben Miyo. Müzik okuryazarlığının temeli olan dizek üzerinde nota tanıma ile başlıyoruz!',
      'Bu bölümde hem Sol Anahtarı hem de Fa Anahtarı üzerinde farklı oktavlardaki notaları tanıyacaksın.',
      'Diyez (♯), Bemol (♭), Natürel (♮) değiştirici işaretleri ve alt/üst ek çizgilerdeki notalar da karşına çıkacak; A, B, C, D seçeneklerinden doğru notayı seç.'
    ],
    miyoFocusTip: 'Sol Anahtarı’nda 2. çizgi Sol, Fa Anahtarı’nda iki noktanın arasındaki 4. çizgi Fa’dır. Ek çizgileri bu referanslardan sayarak kolayca bulabilirsin.',
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 2,
    numberLabel: 'Seviye 02',
    title: 'Ritim Tekrarı ve Ölçü Sayısı',
    subtitle: '2/4, 3/4, 4/4 ölçü sayısı bulma (1’likten 16’lığa, noktalı notalar, üçlemeler) ve canlı tartım tekrarı',
    category: 'rhythm',
    questionKind: 'rhythm',
    alwaysUnlocked: true,
    quickWorkshop: true,
    topics: ['Ölçü Sayısı (2/4 · 3/4 · 4/4)', '1’lik – 16’lık & Noktalı Notalar', 'Üçlemeler', 'Canlı Vuruş Pedi'],
    miyoIntroTitle: 'Ritim Temeli: Ölçü Sayısı ve Tartım',
    miyoIntroLines: [
      "Müzikte nota okuma kadar temel olan ikinci basamaktayız: ölçü sayısı okuma ve canlı tartım tekrarı!",
      "Ölçü sayısı soruları kolaydan karmaşığa ilerler: önce 1’lik, 2’lik ve 4’lükler; ardından 8’lik, 16’lık ve noktalı notalar; ileri aşamada ise üçlemeler seni bekler.",
      "Noktalı nota kendi süresinin yarısı kadar uzar; sekizlik üçleme 1 vuruş, dörtlük üçleme ise 2 vuruş değerindedir."
    ],
    miyoFocusTip: "Ölçü sayısını hesaplarken her grubu dörtlük vuruş cinsinden topla (1’lik=4, 2’lik=2, 4’lük=1, 8’lik=0.5, 16’lık=0.25); tartım tekrarında ise iç nabzını sabit tut.",
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 3,
    numberLabel: 'Seviye 03',
    title: 'Konsonans ve Disonans',
    subtitle: 'Dizekteki iki notayı görerek ve dinleyerek uyumlu (konsonans) veya uyumsuz (disonans) tınıyı ayırt etme',
    category: 'consonance_dissonance',
    questionKind: 'consonance_dissonance',
    alwaysUnlocked: true,
    quickWorkshop: true,
    topics: ['Konsonans (Uyumlu)', 'Disonans (Uyumsuz)', "3'lü · 5'li · 6'lı · 8'li", "2'li · Triton · 7'li", 'Canlı Dizek Gösterimi'],
    miyoIntroTitle: 'Miyo ile Tını Dengesi: Konsonans ve Disonans',
    miyoIntroLines: [
      'Şimdi kulak eğitimine çok keyifli bir adımla başlıyoruz: iki ses bir araya geldiğinde uyumlu mu (Konsonans) yoksa gerilimli mi (Disonans) tınlıyor?',
      'Her soruda çalınan iki notayı aynı anda Sol Anahtarlı dizek üzerinde de göreceksin; böylece hem kulağın hem gözün aralık mesafesini birlikte öğrenecek.',
      "3'lü, Tam 5'li, 6'lı ve Oktav sesleri dingin ve kaynaşmış (Konsonans); 2'li, Triton ve 7'li sesler ise sürtünmeli ve çözülme isteyen (Disonans) bir his verir."
    ],
    miyoFocusTip: 'İki ses pürüzsüzce tek bir dingin renk gibi kaynaşıyorsa Konsonans; kulakta titreşimli bir gerilim ve hareket isteği yaratıyorsa Disonans seç.',
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 4,
    numberLabel: 'Seviye 04',
    title: 'Temel Aralıklar',
    subtitle: "12 tonda Büyük/Küçük 2'li ve 3'lü aralıkları melodik ve armonik tanıma",
    category: 'basic_intervals',
    questionKind: 'interval',
    alwaysUnlocked: true,
    quickWorkshop: true,
    topics: ["Küçük 2'li", "Büyük 2'li", "Küçük 3'lü", "Büyük 3'lü", '12 Kromatik Kök'],
    miyoIntroTitle: 'Miyo ile İşitme: İkililer ve Üçlüler',
    miyoIntroLines: [
      "Şimdi aralıkları tam adlarıyla tanımaya geçiyoruz! 12 kromatik sesin tamamı üzerinden Küçük/Büyük 2'li ve Küçük/Büyük 3'lü aralıkları çalışacağız.",
      "Küçük 2'li gergin ve çok yakın, Büyük 3'lü parlak ve neşeli, Küçük 3'lü ise daha hüzünlü tınlar.",
      "İstediğin zaman Yavaş/Melodik ya da Armonik düğmeleriyle aralığı tekrar dinleyebilirsin."
    ],
    miyoFocusTip: "Armonik (aynı anda) duyduğunda iki sesin sürtünmesine dikkat et; 2'liler birbirine yaslanır, 3'lüler daha sıcak kaynaşır.",
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 5,
    numberLabel: 'Seviye 05',
    title: "4'lü ve 5'li Aralıklar",
    subtitle: "2'li ve 3'lülere ek olarak Tam 4'lü, Triton (Aug4/Dim5) ve Tam 5'li aralıkları",
    category: 'perfect_intervals',
    questionKind: 'interval',
    topics: ["Tam 4'lü", "Artık 4'lü (Triton)", "Tam 5'li", "2'li & 3'lü Ayrımı"],
    miyoIntroTitle: "Güçlü Temeller: 4'lü ve 5'li Aralıklar",
    miyoIntroLines: [
      "Harika ilerliyorsun! Şimdi 2'li ve 3'lülere ek olarak 4'lü, Triton ve 5'li aralıkları kulağımıza yerleştiriyoruz.",
      "Tam 4'lü marş gibi kararlı, Tam 5'li boş ve güçlü, Artık 4'lü (Triton) ise gizemli bir gerilim taşır.",
      "Önceki 2'li ve 3'lü aralıklar da karşılaştırma için arada karşına çıkacak; özellikle Büyük 3'lü ile Tam 4'lü farkına dikkat et."
    ],
    miyoFocusTip: "Tam 4'lü ile Tam 5'liyi ayırırken 'Yavaş/Melodik Çal' tuşuyla ilk sesten ikinci sese zihninde yürüyerek mesafeyi ölçebilirsin.",
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 6,
    numberLabel: 'Seviye 06',
    title: "Geniş Aralıklar (6'lı, 7'li, 8'li)",
    subtitle: "12 tonda Küçük/Büyük 6'lı, Küçük/Büyük 7'li ve Oktav (8'li) aralıkları",
    category: 'wide_intervals',
    questionKind: 'interval',
    topics: ["Küçük 6'lı", "Büyük 6'lı", "Küçük 7'li", "Büyük 7'li", "Oktav (8'li)"],
    miyoIntroTitle: "Geniş Ufuklar: 6'lı, 7'li ve Oktav",
    miyoIntroLines: [
      "Şimdi aralık mesafelerini iyice genişletiyoruz! Bu bölümde 6'lılar, 7'liler ve Oktav (8'li) üzerine odaklanacağız.",
      "6'lı aralıklar sıcak ve şarkısal tınlarken, 7'liler oktava çözülmek isteyen güçlü bir çekim yaratır.",
      "Oktav (8'li) ise aynı notanın bir üst perdede kusursuz ve pürüzsüz biçimde kaynaşmasıdır."
    ],
    miyoFocusTip: "Büyük 7'li oktava sadece yarım ton uzaktadır; tiz sesin oktava ne kadar yakın gerilim taşıdığını dinle.",
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 7,
    numberLabel: 'Seviye 07',
    title: 'Çoklu Ses İşitme',
    subtitle: 'Konservatuvar hazırlık: Aynı anda çalınan 2 ve 3 sesi piyano ve dizekte bulma',
    category: 'multi_note',
    questionKind: 'multi_note',
    topics: ['Çift Ses Çözümleme', 'Üç Ses Çözümleme', 'Sol Anahtarlı Dizek', 'Referans La 440 Hz'],
    miyoIntroTitle: 'Konservatuvar Sahnesi: Çoklu Ses Çözümleme',
    miyoIntroLines: [
      "Artık gerçek bir konservatuvar kulak sınavı provasına hazırsın! Aynı anda basılan 2 veya 3 sesi tek tek ayıracağız.",
      "Önce en üstteki (en tiz) ve en alttaki (en pes) sesi duymaya çalış; üç sesli sorularda ortadaki ses aradaki rengi belirler.",
      "Referans Do4 veya La4 sesini dinleyip duyduğun notaları piyano tuşlarından seç; dizekte anında yerleşecekler."
    ],
    miyoFocusTip: "Zorlandığında 'Yavaş/Melodik Çal' düğmesiyle sesleri tek tek dinleyip bas ve tiz sesleri ayrı ayrı yakala.",
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 8,
    numberLabel: 'Seviye 08',
    title: 'Ezgi Diktesi (Dizeğe Yazma)',
    subtitle: 'Duyduğun melodik cümleyi etkileşimli Sol Anahtarlı Dizek üzerine tek tek işaretle',
    category: 'dictation',
    questionKind: 'dictation',
    topics: ['Etkileşimli Dizek', '3–4 Notalık Ezgi', 'Diyez & Bemol Yazımı', 'Yazdığını Dinle'],
    miyoIntroTitle: 'Yazma Atölyesi: Duyduğunu Dizeğe İşaretle',
    miyoIntroLines: [
      "MİYO’nun ‘Yazma’ kalbine hoş geldin! Bu bölümde duyduğun kısa melodik cümleleri doğrudan Sol Anahtarlı Dizek üzerine yerleştireceksin.",
      "Önce ilk referans sesi dinle, ardından seslerin yukarı mı yoksa aşağı mı hareket ettiğini takip ederek çizgi ve aralıklara dokun.",
      "Kontrol etmeden önce ‘Yazdığımı Dinle’ düğmesine basıp kendi notalarını orijinal ezgiyle karşılaştırabilirsin."
    ],
    miyoFocusTip: "Notaları yerleştirirken her adımda bir önceki sesle arasındaki mesafeyi (yanaşık adım mı, atlama mı) dinle.",
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 9,
    numberLabel: 'Seviye 09',
    title: 'Akor Tanıma ve Çevrimler',
    subtitle: 'Kök durum ve çevrimlerde Majör, Minör, Eksik, Artık ve Yedili akorlar',
    category: 'chords',
    questionKind: 'chord',
    topics: ['Majör & Minör', 'Eksik & Artık', 'Maj7 · Min7 · Dom7', 'Kök ve Çevrimler'],
    miyoIntroTitle: 'Armonik Renkler: Akorlar ve Çevrimler',
    miyoIntroLines: [
      "Şimdi seslerin bir araya gelerek oluşturduğu armonik duyguları, yani akorları renklerinden tanıyacağız.",
      "Kök durumda olduğu kadar 1. ve 2. çevrimlerde de akorun karakterini koruduğunu fark edeceksin.",
      "Eksik akor dar ve gerilimli, Artık akor rüyamsı ve askıda, Dominant 7'li ise güçlü bir çözülme arzusu taşır."
    ],
    miyoFocusTip: "Akoru önce bütün (Armonik) dinle, rengini hisset; emin olamazsan 'Yavaş/Melodik Çal' ile arpej seslerini incele.",
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 10,
    numberLabel: 'Seviye 10',
    title: 'Kadanslar ve İleri İşitme',
    subtitle: 'I–IV–V–I yürüyüşleriyle Tam, Yarım, Plagal ve Kırık Kadans çözümleme',
    category: 'cadences',
    questionKind: 'cadence',
    topics: ['Tam Kadans (V–I)', 'Yarım Kadans (x–V)', 'Plagal Kadans (IV–I)', 'Kırık Kadans (V–vi)'],
    miyoIntroTitle: 'Büyük Final: Armonik Kadanslar',
    miyoIntroLines: [
      "İşitme yolunun son kademesine hoş geldin! Kadanslar, müziğin cümle sonlarındaki noktalama işaretleridir.",
      "Tam Kadans kesin bir nokta koyar, Yarım Kadans virgül gibi havada kalır, Plagal Kadans yumuşak bir kapanış sunar.",
      "Kırık Kadans ise tam eve dönecekken bizi şaşırtıp ilgili minöre (vi) sürpriz bir dönüş yapar."
    ],
    miyoFocusTip: "Yürüyüşün özellikle son iki akoruna ve bas sesinin hareketine odaklan; bitiş duygusu sana cevabı fısıldayacaktır.",
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
  {
    id: 11,
    numberLabel: 'Seviye 11',
    title: 'Dört Anahtar: Okuma ve Tanıma',
    subtitle: 'Sol, Alto Do (3. çizgi), Tenor Do (4. çizgi) ve Fa anahtarlarını tanıma ve farklı anahtarlarda nota okuma',
    category: 'multi_clef_reading',
    questionKind: 'note_reading',
    topics: ['Sol Anahtarı', 'Alto Do (3. Çizgi)', 'Tenor Do (4. Çizgi)', 'Fa Anahtarı', 'Anahtar Tanıma & Okuma'],
    miyoIntroTitle: 'Ustalık Sahnesi: Dört Anahtarda Nota Okuma',
    miyoIntroLines: [
      'Konservatuvar orkestra partisyonlarının kapısını açıyoruz! Bu ileri kademede Sol, Alto Do, Tenor Do ve Fa anahtarlarını birlikte çalışacağız.',
      'Bazı sorularda dizekteki anahtarın adını (Sol, Alto Do, Tenor Do veya Fa) tanıyacak, bazı sorularda ise bu dört anahtardan herhangi birinde yazılmış notaları okuyacaksın.',
      'Do anahtarının ortasındaki girinti her zaman Orta Do’yu (Do4) gösterir: Alto’da 3. çizgi, Tenor’da ise 4. çizgi Orta Do’dur!'
    ],
    miyoFocusTip: 'Alto Do Anahtarı’nda 3. çizgi Do4, Tenor Do Anahtarı’nda 4. çizgi Do4, Sol Anahtarı’nda 2. çizgi Sol4, Fa Anahtarı’nda ise 4. çizgi Fa3’tür.',
    examQuestionCount: 10,
    examPassThreshold: 0.8,
  },
];

export const INTERVAL_LIBRARY: IntervalSpec[] = [
  // Level 1: Basic Intervals
  {
    id: 'm2',
    semitones: 1,
    label: "Küçük 2'li",
    shortLabel: 'k2 (1 yt)',
    characterTip: 'Çok yakın, gerilimli ve yarım tonluk sürtünmeli bir aralık.',
    level: 1,
  },
  {
    id: 'M2',
    semitones: 2,
    label: "Büyük 2'li",
    shortLabel: 'B2 (2 yt)',
    characterTip: 'Doğal bir tam ses adımı; gam yürüyüşünün ilk basamağı gibi.',
    level: 1,
  },
  {
    id: 'm3',
    semitones: 3,
    label: "Küçük 3'lü",
    shortLabel: 'k3 (3 yt)',
    characterTip: 'İçli, yumuşak ve minör karaktere sahip hüzünlü aralık.',
    level: 1,
  },
  {
    id: 'M3',
    semitones: 4,
    label: "Büyük 3'lü",
    shortLabel: 'B3 (4 yt)',
    characterTip: 'Parlak, açık ve majör akorun neşeli kalbini oluşturan aralık.',
    level: 1,
  },
  // Level 2: 4ths, Triton & 5ths
  {
    id: 'P4',
    semitones: 5,
    label: "Tam 4'lü",
    shortLabel: 'T4 (5 yt)',
    characterTip: 'Kararlı, dik ve marş açılışlarını andıran berrak tını.',
    level: 2,
  },
  {
    id: 'TT',
    semitones: 6,
    label: "Artık 4'lü (Triton)",
    shortLabel: 'Aug4 / Dim5 (6 yt)',
    characterTip: 'Oktavı tam ortadan bölen gizemli ve yüksek gerilimli aralık.',
    level: 2,
  },
  {
    id: 'P5',
    semitones: 7,
    label: "Tam 5'li",
    shortLabel: 'T5 (7 yt)',
    characterTip: 'Son derece dengeli, açık ve güçlü rezonanslı aralık.',
    level: 2,
  },
  // Level 3: Wide Intervals (6ths, 7ths & Octave)
  {
    id: 'm6',
    semitones: 8,
    label: "Küçük 6'lı",
    shortLabel: 'k6 (8 yt)',
    characterTip: 'Romantik, hafif dramatik ve geniş bir minör yükseliş hissi.',
    level: 3,
  },
  {
    id: 'M6',
    semitones: 9,
    label: "Büyük 6'lı",
    shortLabel: 'B6 (9 yt)',
    characterTip: 'Sıcak, aydınlık ve şarkısal bir genişlik taşır.',
    level: 3,
  },
  {
    id: 'm7',
    semitones: 10,
    label: "Küçük 7'li",
    shortLabel: 'k7 (10 yt)',
    characterTip: 'Caz ve dominant tınısını anımsatan yumuşak çekimli geniş aralık.',
    level: 3,
  },
  {
    id: 'M7',
    semitones: 11,
    label: "Büyük 7'li",
    shortLabel: 'B7 (11 yt)',
    characterTip: 'Oktava yarım ses kala bekleyen parlak, kristal gerilim.',
    level: 3,
  },
  {
    id: 'P8',
    semitones: 12,
    label: "Oktav (8'li)",
    shortLabel: 'T8 (12 yt)',
    characterTip: 'Aynı notanın bir üst perdede kusursuz kaynaşması.',
    level: 3,
  },
];

export const CHORD_LIBRARY: ChordSpec[] = [
  {
    id: 'maj',
    label: 'Majör',
    shortLabel: 'Maj',
    intervals: [0, 4, 7],
    characterTip: 'Aydınlık, dengeli ve kararlı (Büyük 3’lü + Küçük 3’lü).',
  },
  {
    id: 'min',
    label: 'Minör',
    shortLabel: 'Min',
    intervals: [0, 3, 7],
    characterTip: 'Duygusal, dingin ve derin (Küçük 3’lü + Büyük 3’lü).',
  },
  {
    id: 'dim',
    label: 'Eksik (Dim)',
    shortLabel: 'Dim',
    intervals: [0, 3, 6],
    characterTip: 'Daralmış, gergin ve triton içeren dramatik yapı.',
  },
  {
    id: 'aug',
    label: 'Artık (Aug)',
    shortLabel: 'Aug',
    intervals: [0, 4, 8],
    characterTip: 'Genişlemiş, simetrik ve rüyamsı/askıda kalan renk.',
  },
  {
    id: 'maj7',
    label: "Majör 7'li",
    shortLabel: 'Maj7',
    intervals: [0, 4, 7, 11],
    characterTip: 'Sıcak, zarif ve nostaljik bir akşam tınısı.',
  },
  {
    id: 'min7',
    label: "Minör 7'li",
    shortLabel: 'Min7',
    intervals: [0, 3, 7, 10],
    characterTip: 'Yumuşak, kadifemsi ve akıcı minör dörtlü ses.',
  },
  {
    id: 'dom7',
    label: "Dominant 7'li",
    shortLabel: 'Dom7',
    intervals: [0, 4, 7, 10],
    characterTip: 'Majör üçlü ile küçük yedili arasındaki güçlü çözülme çekimi.',
  },
];

export const CADENCE_LIBRARY: CadenceSpec[] = [
  {
    id: 'authentic',
    label: 'Tam Kadans',
    shortLabel: 'I – IV – V – I',
    romanLabels: ['I', 'IV', 'V', 'I'],
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 5, quality: 'maj' },
      { degreeOffset: 7, quality: 'dom7' },
      { degreeOffset: 0, quality: 'maj' },
    ],
    characterTip: 'Çeken (V) akorunun karar (I) akoruna kesin ve tatmin edici çözülümü.',
  },
  {
    id: 'half',
    label: 'Yarım Kadans',
    shortLabel: 'I – IV – I – V',
    romanLabels: ['I', 'IV', 'I', 'V'],
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 5, quality: 'maj' },
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 7, quality: 'maj' },
    ],
    characterTip: 'Cümle çeken (V) akorunda durur; devamı gelecekmiş gibi askıda kalır.',
  },
  {
    id: 'plagal',
    label: 'Plagal Kadans',
    shortLabel: 'I – V – IV – I',
    romanLabels: ['I', 'V', 'IV', 'I'],
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 7, quality: 'maj' },
      { degreeOffset: 5, quality: 'maj' },
      { degreeOffset: 0, quality: 'maj' },
    ],
    characterTip: 'Alt çeken (IV) akorundan karara (I) yumuşak ve dingin dönüş.',
  },
  {
    id: 'deceptive',
    label: 'Kırık Kadans',
    shortLabel: 'I – IV – V – vi',
    romanLabels: ['I', 'IV', 'V', 'vi'],
    steps: [
      { degreeOffset: 0, quality: 'maj' },
      { degreeOffset: 5, quality: 'maj' },
      { degreeOffset: 7, quality: 'dom7' },
      { degreeOffset: 9, quality: 'min' },
    ],
    characterTip: 'Çeken (V) sonrası beklenen karar (I) yerine ilgili minöre (vi) sürpriz yöneliş.',
  },
];

export const RHYTHM_LIBRARY: RhythmPatternData[] = [
  {
    id: 'r_basic_44',
    name: 'Temel Dörtlük ve İkilik',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    bpm: 84,
    hitBeats: [0, 1, 2],
    notationSymbols: ['♩', '♩', '𝅗𝅥'],
    syllableGuide: 'Van – Van – Vaaan',
    characterTip: 'İlk iki vuruş eşit dörtlük, üçüncü vuruş iki zaman süren uzun ikilik.',
    notationGroups: [
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van (1)' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van (1)' },
      { items: [{ value: 'half', beats: 2 }], totalBeats: 2, breakdownLabel: 'Vaaan (2)' },
    ],
  },
  {
    id: 'r_izmir_24',
    name: 'İzmir – Van Tartımı',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    bpm: 80,
    hitBeats: [0, 0.5, 1],
    notationSymbols: ['♪', '♪', '♩'],
    syllableGuide: 'İz-mir – Van',
    characterTip: 'İlk vuruşta iki eşit sekizlik, ikinci vuruşta tek dörtlük.',
    notationGroups: [
      {
        items: [
          { value: 'eighth', beats: 0.5 },
          { value: 'eighth', beats: 0.5 },
        ],
        totalBeats: 1,
        breakdownLabel: 'İz-mir (1)',
      },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van (1)' },
    ],
  },
  {
    id: 'r_van_izmir_44',
    name: 'Dörtlük ve Sekizlik Dengesi',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    bpm: 84,
    hitBeats: [0, 1, 1.5, 2, 3],
    notationSymbols: ['♩', '♪', '♪', '♩', '♩'],
    syllableGuide: 'Van – İz-mir – Van – Van',
    characterTip: 'İkinci vuruş iki sekizliğe bölünür, diğer vuruşlar kararlı dörtlüktür.',
    notationGroups: [
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
      {
        items: [
          { value: 'eighth', beats: 0.5 },
          { value: 'eighth', beats: 0.5 },
        ],
        totalBeats: 1,
        breakdownLabel: 'İz-mir',
      },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
    ],
  },
  {
    id: 'r_ankara_24',
    name: 'Ankara Tartımı',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    bpm: 76,
    hitBeats: [0, 0.5, 0.75, 1],
    notationSymbols: ['♪', '♬', '♩'],
    syllableGuide: 'An – ka-ra – Van',
    characterTip: 'İlk vuruşta bir sekizlik ve ardından hızlanan iki onaltılık (An-ka-ra).',
    notationGroups: [
      {
        items: [
          { value: 'eighth', beats: 0.5 },
          { value: 'sixteenth', beats: 0.25 },
          { value: 'sixteenth', beats: 0.25 },
        ],
        totalBeats: 1,
        breakdownLabel: 'An-ka-ra (1)',
      },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van (1)' },
    ],
  },
  {
    id: 'r_karaman_24',
    name: 'Karaman Tartımı',
    timeSignature: '2/4',
    beatsPerMeasure: 2,
    bpm: 76,
    hitBeats: [0, 0.25, 0.5, 1],
    notationSymbols: ['♬', '♪', '♩'],
    syllableGuide: 'Ka-ra – man – Van',
    characterTip: 'İki hızlı onaltılıkla başlar, yarım vuruşta sekizliğe oturur.',
    notationGroups: [
      {
        items: [
          { value: 'sixteenth', beats: 0.25 },
          { value: 'sixteenth', beats: 0.25 },
          { value: 'eighth', beats: 0.5 },
        ],
        totalBeats: 1,
        breakdownLabel: 'Ka-ra-man (1)',
      },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van (1)' },
    ],
  },
  {
    id: 'r_gelibolu_44',
    name: 'Gelibolu Tartımı',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    bpm: 74,
    hitBeats: [0, 1, 1.25, 1.5, 1.75, 2, 3],
    notationSymbols: ['♩', '♬♬', '♩', '♩'],
    syllableGuide: 'Van – Ge-li-bo-lu – Van – Van',
    characterTip: 'İkinci vuruş dört eşit onaltılığa bölünerek akıcı bir koşu yaratır.',
    notationGroups: [
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
      {
        items: [
          { value: 'sixteenth', beats: 0.25 },
          { value: 'sixteenth', beats: 0.25 },
          { value: 'sixteenth', beats: 0.25 },
          { value: 'sixteenth', beats: 0.25 },
        ],
        totalBeats: 1,
        breakdownLabel: 'Ge-li-bo-lu',
      },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
    ],
  },
  {
    id: 'r_dotted_44',
    name: 'Noktalı Dörtlük Tartımı',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    bpm: 82,
    hitBeats: [0, 1.5, 2, 3],
    notationSymbols: ['♩.', '♪', '♩', '♩'],
    syllableGuide: 'Vaa-an – da – Van – Van',
    characterTip: 'İlk ses 1.5 vuruş uzar, ikinci ses 2. vuruşun yarısında (1.5) gelir.',
    notationGroups: [
      { items: [{ value: 'dotted_quarter', beats: 1.5 }], totalBeats: 1.5, breakdownLabel: 'Vaa-an (1.5)' },
      { items: [{ value: 'eighth', beats: 0.5 }], totalBeats: 0.5, breakdownLabel: 'da (0.5)' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
    ],
  },
  {
    id: 'r_syncopation_44',
    name: 'Senkop (Terazili Tartım)',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    bpm: 80,
    hitBeats: [0, 0.5, 1.5, 2, 3],
    notationSymbols: ['♪', '♩', '♪', '♩', '♩'],
    syllableGuide: 'Te – raa – zi – Van – Van',
    characterTip: 'İkinci ses zayıf yarımda başlayıp güçlü vuruşu aşarak senkop oluşturur.',
    notationGroups: [
      { items: [{ value: 'eighth', beats: 0.5 }], totalBeats: 0.5, breakdownLabel: 'Te' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'raa' },
      { items: [{ value: 'eighth', beats: 0.5 }], totalBeats: 0.5, breakdownLabel: 'zi' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
    ],
  },
  {
    id: 'r_waltz_34',
    name: '3/4 Vals Tartımı',
    timeSignature: '3/4',
    beatsPerMeasure: 3,
    bpm: 86,
    hitBeats: [0, 1, 2, 2.5],
    notationSymbols: ['♩', '♩', '♪', '♪'],
    syllableGuide: 'Bir – İki – Üç-ve',
    characterTip: 'Üç zamanlı ölçüde son vuruş iki sekizlikle bir sonraki ölçüye bağlanır.',
    notationGroups: [
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Bir' },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'İki' },
      {
        items: [
          { value: 'eighth', beats: 0.5 },
          { value: 'eighth', beats: 0.5 },
        ],
        totalBeats: 1,
        breakdownLabel: 'Üç-ve',
      },
    ],
  },
  {
    id: 'r_rest_44',
    name: 'Esli Tartım (2. Vuruşta Es)',
    timeSignature: '4/4',
    beatsPerMeasure: 4,
    bpm: 82,
    hitBeats: [0, 2, 2.5, 3],
    notationSymbols: ['♩', '𝄽', '♪', '♪', '♩'],
    syllableGuide: 'Van – (Es) – İz-mir – Van',
    characterTip: 'İkinci vuruşta sessiz kal (dörtlük es), üçüncü vuruşta sekizliklerle gir.',
    notationGroups: [
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
      { items: [{ value: 'quarter_rest', beats: 1 }], totalBeats: 1, breakdownLabel: '(Es)' },
      {
        items: [
          { value: 'eighth', beats: 0.5 },
          { value: 'eighth', beats: 0.5 },
        ],
        totalBeats: 1,
        breakdownLabel: 'İz-mir',
      },
      { items: [{ value: 'quarter', beats: 1 }], totalBeats: 1, breakdownLabel: 'Van' },
    ],
  },
];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Builds smooth 4-part voice-led chords for a cadence in any of the 12 chromatic keys.
 */
export function buildCadenceProgression(tonicMidi: number, spec: CadenceSpec): number[][] {
  return spec.steps.map((step) => {
    const bass = tonicMidi - 12 + step.degreeOffset;
    const adjustedBass = bass < 45 ? bass + 12 : bass > 57 ? bass - 12 : bass;
    const rootUpper = tonicMidi + step.degreeOffset;

    const qualityIntervals =
      step.quality === 'maj'
        ? [0, 4, 7]
        : step.quality === 'min'
          ? [0, 3, 7]
          : [0, 4, 7, 10];

    // Keep upper voices compact around middle register (C4–G5 / MIDI 60–79)
    const upperNotes = qualityIntervals.map((iv) => {
      let n = rootUpper + iv;
      while (n > 77) n -= 12;
      while (n < 60) n += 12;
      return n;
    });

    // Deduplicate and sort ascending with bass underneath
    const uniqueUpper = Array.from(new Set(upperNotes)).sort((a, b) => a - b);
    return [adjustedBass, ...uniqueUpper];
  });
}

/**
 * CurriculumRepository
 * Generates conservatory-calibrated ear training questions across all 5 levels
 * covering all 12 chromatic pitch classes.
 */
export interface ConsonanceDissonanceSpec {
  id: string;
  semitones: number;
  intervalLabel: string;
  quality: 'consonant' | 'dissonant';
  subclassLabel: string;
  tip: string;
}

/**
 * Unambiguous conservatory consonant & dissonant intervals (excludes P4 to avoid counterpoint debate).
 */
export const CONSONANCE_DISSONANCE_LIBRARY: ConsonanceDissonanceSpec[] = [
  // Consonances (Uyumlu)
  {
    id: 'cd-m3',
    semitones: 3,
    intervalLabel: "Küçük 3'lü",
    quality: 'consonant',
    subclassLabel: 'Eksik Konsonans',
    tip: "Küçük 3'lü yumuşak, sıcak ve kulakta dingin biçimde kaynaşan uyumlu bir aralıktır.",
  },
  {
    id: 'cd-M3',
    semitones: 4,
    intervalLabel: "Büyük 3'lü",
    quality: 'consonant',
    subclassLabel: 'Eksik Konsonans',
    tip: "Büyük 3'lü parlak, açık ve huzurlu bir denge sunan uyumlu bir aralıktır.",
  },
  {
    id: 'cd-P5',
    semitones: 7,
    intervalLabel: "Tam 5'li",
    quality: 'consonant',
    subclassLabel: 'Tam Konsonans',
    tip: "Tam 5'li akustik olarak çok güçlü, berrak ve pürüzsüz kaynaşan tam bir konsonanstır.",
  },
  {
    id: 'cd-m6',
    semitones: 8,
    intervalLabel: "Küçük 6'lı",
    quality: 'consonant',
    subclassLabel: 'Eksik Konsonans',
    tip: "Küçük 6'lı şarkısal, geniş ve gerilimsiz biçimde kaynaşan uyumlu bir aralıktır.",
  },
  {
    id: 'cd-M6',
    semitones: 9,
    intervalLabel: "Büyük 6'lı",
    quality: 'consonant',
    subclassLabel: 'Eksik Konsonans',
    tip: "Büyük 6'lı aydınlık, rahat ve kulağı dinlendiren uyumlu bir aralıktır.",
  },
  {
    id: 'cd-P8',
    semitones: 12,
    intervalLabel: "Oktav (Tam 8'li)",
    quality: 'consonant',
    subclassLabel: 'Tam Konsonans',
    tip: "Oktav aynı notanın bir üst perdede kusursuzca birleştiği en saf konsonanstır.",
  },
  // Dissonances (Uyumsuz)
  {
    id: 'cd-m2',
    semitones: 1,
    intervalLabel: "Küçük 2'li",
    quality: 'dissonant',
    subclassLabel: 'Keskin Disonans',
    tip: "Küçük 2'li yarım tonluk çok yakın mesafesiyle belirgin sürtünme ve gerilim yaratan bir disonanstır.",
  },
  {
    id: 'cd-M2',
    semitones: 2,
    intervalLabel: "Büyük 2'li",
    quality: 'dissonant',
    subclassLabel: 'Yumuşak Disonans',
    tip: "Büyük 2'li iki komşu sesin birbirine sürtünerek çözülme istediği uyumsuz bir aralıktır.",
  },
  {
    id: 'cd-TT',
    semitones: 6,
    intervalLabel: "Triton (Artık 4'lü / Eksik 5'li)",
    quality: 'dissonant',
    subclassLabel: 'Gerilimli Disonans',
    tip: 'Triton oktavı tam ortadan bölen, huzursuz ve güçlü biçimde çözülmek isteyen bir disonanstır.',
  },
  {
    id: 'cd-m7',
    semitones: 10,
    intervalLabel: "Küçük 7'li",
    quality: 'dissonant',
    subclassLabel: 'Yumuşak Disonans',
    tip: "Küçük 7'li belirgin bir gerilim taşır ve doğal olarak başka bir aralığa çözülmek ister.",
  },
  {
    id: 'cd-M7',
    semitones: 11,
    intervalLabel: "Büyük 7'li",
    quality: 'dissonant',
    subclassLabel: 'Keskin Disonans',
    tip: "Büyük 7'li oktava yalnızca yarım ton uzakta olduğu için keskin ve gerilimli bir disonans yaratır.",
  },
];

/**
 * Builds a naturally shuffled 10-question deck (5 consonant, 5 dissonant)
 * that includes realistic pairs (2 in a row) and avoids predictable strict alternation (K-D-K-D...)
 * as well as overly long runs (>3 identical in a row).
 */
function buildMixedConsonanceDeck(): Array<'consonant' | 'dissonant'> {
  const base: Array<'consonant' | 'dissonant'> = [
    'consonant',
    'consonant',
    'consonant',
    'consonant',
    'consonant',
    'dissonant',
    'dissonant',
    'dissonant',
    'dissonant',
    'dissonant',
  ];

  for (let attempt = 0; attempt < 24; attempt++) {
    const deck = [...base];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    let maxRun = 1;
    let curRun = 1;
    let adjacentPairs = 0;
    for (let i = 1; i < deck.length; i++) {
      if (deck[i] === deck[i - 1]) {
        curRun += 1;
        adjacentPairs += 1;
        if (curRun > maxRun) maxRun = curRun;
      } else {
        curRun = 1;
      }
    }

    // Require at least 2 back-to-back pairs (e.g. K-K and/or D-D) and cap runs at 3
    if (adjacentPairs >= 2 && maxRun <= 3) {
      return deck;
    }
  }

  // Guaranteed well-mixed fallback with natural doubles
  return [
    'consonant',
    'consonant',
    'dissonant',
    'consonant',
    'dissonant',
    'dissonant',
    'consonant',
    'dissonant',
    'dissonant',
    'consonant',
  ];
}

export class CurriculumRepository {
  private lastTimeSignatureId: string | null = null;
  private lastRhythmPatternId: string | null = null;
  private lastConsonanceSpecId: string | null = null;
  private consonanceDeck: Array<'consonant' | 'dissonant'> = [];

  public getLevels(): LevelDefinition[] {
    return LEVEL_DEFINITIONS;
  }

  public getLevel(levelId: LevelId): LevelDefinition {
    return LEVEL_DEFINITIONS.find((l) => l.id === levelId) ?? LEVEL_DEFINITIONS[0];
  }

  public generateQuestion(levelId: LevelId, questionIndex = 0, previousAnswerId?: string): EarQuestion {
    switch (levelId) {
      case 1:
        return this.generateNoteReadingQuestion(previousAnswerId);
      case 2:
        // Interleave easy-to-complex Time Signature reading (2/4, 3/4, 4/4) with live Rhythm Repetition
        return questionIndex % 2 === 0
          ? this.generateTimeSignatureQuestion(questionIndex)
          : this.generateRhythmQuestion(previousAnswerId);
      case 3:
        return this.generateConsonanceDissonanceQuestion(questionIndex);
      case 4:
        return this.generateIntervalQuestion(4, 1, previousAnswerId);
      case 5:
        return this.generateIntervalQuestion(5, 2, previousAnswerId);
      case 6:
        return this.generateIntervalQuestion(6, 3, previousAnswerId);
      case 7:
        return this.generateMultiNoteQuestion(questionIndex);
      case 8:
        return this.generateDictationQuestion(questionIndex);
      case 9:
        return this.generateChordQuestion(previousAnswerId);
      case 10:
        return this.generateCadenceQuestion(previousAnswerId);
      case 11:
        return this.generateMultiClefQuestion(questionIndex, previousAnswerId);
    }
  }

  private generateNoteReadingQuestion(previousAnswerId?: string): EarQuestion {
    const clef: ClefType = Math.random() < 0.5 ? 'treble' : 'bass';

    // Wide multi-octave range covering staff lines + up to 2 ledger lines below & above:
    // Treble (Sol): step -4 (La3) through step 12 (Do6)
    // Bass   (Fa):  step -4 (Do2) through step 12 (Mi4)
    const buildCandidate = (): SpelledStaffNote => {
      const step = randomInt(-4, 12);
      const plain = buildSpelledStaffNote(clef, step, null);
      const letter = plain.solfege; // 'Do' | 'Re' | 'Mi' | 'Fa' | 'Sol' | 'La' | 'Si'

      // Choose realistic conservatory accidentals: mostly plain, ♯, ♭, and rare explicit ♮ (~7%)
      const roll = Math.random();
      let accidental: StaffAccidental = null;
      if (roll < 0.25) {
        // Avoid rare enharmonics Mi♯ / Si♯ — keep plain note as-is
        accidental = letter !== 'Mi' && letter !== 'Si' ? 'sharp' : null;
      } else if (roll < 0.5) {
        // Avoid rare enharmonics Do♭ / Fa♭ — keep plain note as-is
        accidental = letter !== 'Do' && letter !== 'Fa' ? 'flat' : null;
      } else if (roll < 0.57) {
        accidental = 'natural';
      }

      return buildSpelledStaffNote(clef, step, accidental);
    };

    // Normalize pitch key so plain "Fa" and explicit "Fa♮" never collide as duplicate choices
    const pitchChoiceKey = (note: SpelledStaffNote): string => {
      const base = note.solfege.replace(/[♯♭♮]/g, '');
      const effAcc = note.accidental === 'natural' ? 'nat' : (note.accidental ?? 'nat');
      return `${base}-${effAcc}`;
    };

    let target = buildCandidate();
    for (let tries = 0; tries < 10; tries++) {
      if (pitchChoiceKey(target) !== previousAnswerId) break;
      target = buildCandidate();
    }

    const formatSublabel = (note: SpelledStaffNote): string => {
      if (note.accidental === 'sharp') return 'Diyez';
      if (note.accidental === 'flat') return 'Bemol';
      return 'Doğal';
    };

    const targetKey = pitchChoiceKey(target);

    // Build 3 smart conservatory distractors (wrong accidental, opposite clef trap, neighboring step)
    const distractorMap = new Map<string, SpelledStaffNote>();
    const addDistractor = (cand: SpelledStaffNote) => {
      const key = pitchChoiceKey(cand);
      if (key === targetKey) return;
      if (!distractorMap.has(key)) {
        distractorMap.set(key, cand);
      }
    };

    // Keep distractors clean: never spam ♮ on distractors; use null when not ♯ or ♭
    const distractorAcc: StaffAccidental =
      target.accidental === 'sharp' || target.accidental === 'flat' ? target.accidental : null;

    // 1. Wrong accidental on the same note (e.g. Fa♯ vs Fa or Fa♭)
    const altAccidentals: StaffAccidental[] =
      target.accidental === 'sharp'
        ? Math.random() < 0.5
          ? [null, 'flat']
          : ['flat', null]
        : target.accidental === 'flat'
          ? Math.random() < 0.5
            ? [null, 'sharp']
            : ['sharp', null]
          : Math.random() < 0.5
            ? ['sharp', 'flat']
            : ['flat', 'sharp'];
    for (const altAcc of altAccidentals) {
      const baseLetter = target.solfege.replace(/[♯♭♮]/g, '');
      if (altAcc === 'sharp' && (baseLetter === 'Mi' || baseLetter === 'Si')) continue;
      if (altAcc === 'flat' && (baseLetter === 'Do' || baseLetter === 'Fa')) continue;
      addDistractor(buildSpelledStaffNote(clef, target.diatonicStep, altAcc));
      if (distractorMap.size >= 1) break;
    }

    // 2. Opposite-clef reading trap (classic Sol vs Fa clef confusion!)
    const oppositeClef: ClefType = clef === 'treble' ? 'bass' : 'treble';
    const oppPlain = buildSpelledStaffNote(oppositeClef, target.diatonicStep, null);
    const oppAcc =
      distractorAcc === 'sharp' && (oppPlain.solfege === 'Mi' || oppPlain.solfege === 'Si')
        ? null
        : distractorAcc === 'flat' && (oppPlain.solfege === 'Do' || oppPlain.solfege === 'Fa')
          ? null
          : distractorAcc;
    addDistractor(buildSpelledStaffNote(oppositeClef, target.diatonicStep, oppAcc));

    // 3. Neighboring diatonic steps (±1, ±2, ±3)
    const stepOffsets = [-2, -1, 1, 2, 3, -3].sort(() => Math.random() - 0.5);
    for (const off of stepOffsets) {
      if (distractorMap.size >= 3) break;
      const nextStep = Math.max(-4, Math.min(12, target.diatonicStep + off));
      const baseNote = buildSpelledStaffNote(clef, nextStep, null);
      const validAcc =
        distractorAcc === 'sharp' && (baseNote.solfege === 'Mi' || baseNote.solfege === 'Si')
          ? null
          : distractorAcc === 'flat' && (baseNote.solfege === 'Do' || baseNote.solfege === 'Fa')
            ? null
            : distractorAcc;
      addDistractor(buildSpelledStaffNote(clef, nextStep, validAcc));
    }

    // Fill any remaining slot if needed
    while (distractorMap.size < 3) {
      const fallbackStep = randomInt(-4, 12);
      addDistractor(buildSpelledStaffNote(clef, fallbackStep, null));
    }

    const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
    const allChoices = [target, ...Array.from(distractorMap.values()).slice(0, 3)].sort(
      () => Math.random() - 0.5
    );

    const options: AnswerOption[] = allChoices.map((note, idx) => ({
      id: pitchChoiceKey(note),
      label: note.solfege,
      sublabel: formatSublabel(note),
      letter: letters[idx],
    }));

    const clefTitle = clef === 'treble' ? 'Sol Anahtarı' : 'Fa Anahtarı';
    const ledgerNote =
      target.diatonicStep <= -2
        ? 'Alt Ek Çizgi'
        : target.diatonicStep >= 10
          ? 'Üst Ek Çizgi'
          : 'Dizek İçi';
    const accLabel =
      target.accidental === 'sharp'
        ? 'Diyez (♯)'
        : target.accidental === 'flat'
          ? 'Bemol (♭)'
          : target.accidental === 'natural'
            ? 'Natürel (♮)'
            : 'Doğal';
    const anchorTip =
      clef === 'treble'
        ? 'Sol Anahtarı’nda 2. çizgi Sol, ilk alt ek çizgi ise Orta Do’dur.'
        : 'Fa Anahtarı’nda iki noktanın arasındaki 4. çizgi Fa, ilk üst ek çizgi ise Orta Do’dur.';

    return {
      id: `q-l1-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 1,
      kind: 'note_reading',
      category: 'note_reading',
      prompt: 'Dizekteki notanın doğru adını seç (A, B, C, D)',
      notes: [target.midi],
      clef,
      spelledNote: target,
      defaultPlayback: 'melodic',
      options,
      correctOptionId: targetKey,
      answerTitle: target.solfege,
      theoryDetail: `${clefTitle} · ${accLabel} · ${ledgerNote}`,
      miyoHintText: `Bu nota ${clefTitle} üzerinde ${target.solfege} idi (${ledgerNote}). ${anchorTip}`,
      rootLabel: target.solfege,
      presentationBadge: `${clefTitle} · ${ledgerNote}`,
    };
  }

  private generateMultiClefQuestion(questionIndex = 0, previousAnswerId?: string): EarQuestion {
    // Interleave Clef Recognition (~35%, always on Q1/Q4/Q7/Q10) with 4-Clef Note Reading (~65%)
    const isClefRecognition = questionIndex % 3 === 0;

    const allClefs: ClefType[] = ['treble', 'alto', 'tenor', 'bass'];

    if (isClefRecognition) {
      const clefSpecs: Array<{
        clef: ClefType;
        id: string;
        label: string;
        sublabel: string;
        anchorMidi: number;
        anchorRule: string;
      }> = [
        {
          clef: 'treble',
          id: 'clef-treble',
          label: 'Sol Anahtarı',
          sublabel: 'G Anahtarı',
          anchorMidi: 67, // G4
          anchorRule: 'Kıvrımı 2. çizgiyi (Sol4) sarar.',
        },
        {
          clef: 'alto',
          id: 'clef-alto',
          label: 'Alto Do Anahtarı',
          sublabel: 'Viyola · C Anahtarı',
          anchorMidi: 60, // C4
          anchorRule: 'Orta girintisi 3. çizgiyi (Orta Do) gösterir.',
        },
        {
          clef: 'tenor',
          id: 'clef-tenor',
          label: 'Tenor Do Anahtarı',
          sublabel: 'Viyolonsel / Fagot · C Anahtarı',
          anchorMidi: 60, // C4
          anchorRule: 'Orta girintisi 4. çizgiyi (Orta Do) gösterir.',
        },
        {
          clef: 'bass',
          id: 'clef-bass',
          label: 'Fa Anahtarı',
          sublabel: 'F Anahtarı',
          anchorMidi: 53, // F3
          anchorRule: 'İki noktası 4. çizgiyi (Fa3) ortalar.',
        },
      ];

      const filteredSpecs = previousAnswerId
        ? clefSpecs.filter((s) => s.id !== previousAnswerId)
        : clefSpecs;
      // Slightly prioritize Alto & Tenor recognition while covering all 4 clefs
      const weightedSpecs = [
        ...filteredSpecs,
        ...filteredSpecs.filter((s) => s.clef === 'alto' || s.clef === 'tenor'),
      ];
      const spec = pickRandom(weightedSpecs.length > 0 ? weightedSpecs : clefSpecs);

      const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
      const shuffled = [...clefSpecs].sort(() => Math.random() - 0.5);
      const options: AnswerOption[] = shuffled.map((item, idx) => ({
        id: item.id,
        label: item.label,
        sublabel: item.sublabel,
        letter: letters[idx],
      }));

      return {
        id: `q-l11-clef-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        levelId: 11,
        kind: 'note_reading',
        category: 'multi_clef_reading',
        prompt: 'Dizekteki müzik anahtarını tanı ve seç (A, B, C, D)',
        notes: [],
        clef: spec.clef,
        hideClefLabel: true,
        referenceMidi: spec.anchorMidi,
        defaultPlayback: 'melodic',
        options,
        correctOptionId: spec.id,
        answerTitle: spec.label,
        theoryDetail: `${spec.label} · ${spec.anchorRule}`,
        miyoHintText: `Bu işaret ${spec.label} idi. ${spec.anchorRule}`,
        rootLabel: spec.label,
        presentationBadge: 'Anahtar Tanıma · 4 Anahtar',
      };
    }

    // 4-Clef Note Reading (weighted toward Alto Do & Tenor Do + Sol & Fa)
    const clefPool: ClefType[] = ['alto', 'alto', 'tenor', 'tenor', 'treble', 'bass'];
    const clef: ClefType = pickRandom(clefPool);
    const minStep = clef === 'alto' || clef === 'tenor' ? -2 : -4;
    const maxStep = clef === 'alto' || clef === 'tenor' ? 10 : 12;

    const buildCandidate = (): SpelledStaffNote => {
      const step = randomInt(minStep, maxStep);
      const plain = buildSpelledStaffNote(clef, step, null);
      const letter = plain.solfege;
      const roll = Math.random();
      let accidental: StaffAccidental = null;
      if (roll < 0.22) {
        accidental = letter !== 'Mi' && letter !== 'Si' ? 'sharp' : null;
      } else if (roll < 0.44) {
        accidental = letter !== 'Do' && letter !== 'Fa' ? 'flat' : null;
      } else if (roll < 0.5) {
        accidental = 'natural';
      }
      return buildSpelledStaffNote(clef, step, accidental);
    };

    const pitchChoiceKey = (note: SpelledStaffNote): string => {
      const base = note.solfege.replace(/[♯♭♮]/g, '');
      const effAcc = note.accidental === 'natural' ? 'nat' : (note.accidental ?? 'nat');
      return `${base}-${effAcc}`;
    };

    let target = buildCandidate();
    for (let tries = 0; tries < 10; tries++) {
      if (pitchChoiceKey(target) !== previousAnswerId) break;
      target = buildCandidate();
    }

    const formatSublabel = (note: SpelledStaffNote): string => {
      if (note.accidental === 'sharp') return 'Diyez';
      if (note.accidental === 'flat') return 'Bemol';
      return 'Doğal';
    };

    const targetKey = pitchChoiceKey(target);
    const distractorMap = new Map<string, SpelledStaffNote>();
    const addDistractor = (cand: SpelledStaffNote) => {
      const key = pitchChoiceKey(cand);
      if (key === targetKey) return;
      if (!distractorMap.has(key)) {
        distractorMap.set(key, cand);
      }
    };

    const distractorAcc: StaffAccidental =
      target.accidental === 'sharp' || target.accidental === 'flat' ? target.accidental : null;

    // 1. Cross-clef trap (e.g., reading Alto Do as Tenor Do or Sol!)
    const otherClefs = allClefs
      .filter((c) => c !== clef)
      .sort(() => Math.random() - 0.5);
    for (const trapClef of otherClefs) {
      const trapPlain = buildSpelledStaffNote(trapClef, target.diatonicStep, null);
      const trapAcc =
        distractorAcc === 'sharp' && (trapPlain.solfege === 'Mi' || trapPlain.solfege === 'Si')
          ? null
          : distractorAcc === 'flat' && (trapPlain.solfege === 'Do' || trapPlain.solfege === 'Fa')
            ? null
            : distractorAcc;
      addDistractor(buildSpelledStaffNote(trapClef, target.diatonicStep, trapAcc));
      if (distractorMap.size >= 2) break;
    }

    // 2. Wrong accidental or neighboring step
    const stepOffsets = [-1, 1, -2, 2, 3, -3].sort(() => Math.random() - 0.5);
    for (const off of stepOffsets) {
      if (distractorMap.size >= 3) break;
      const nextStep = Math.max(minStep, Math.min(maxStep, target.diatonicStep + off));
      const baseNote = buildSpelledStaffNote(clef, nextStep, null);
      const validAcc =
        distractorAcc === 'sharp' && (baseNote.solfege === 'Mi' || baseNote.solfege === 'Si')
          ? null
          : distractorAcc === 'flat' && (baseNote.solfege === 'Do' || baseNote.solfege === 'Fa')
            ? null
            : distractorAcc;
      addDistractor(buildSpelledStaffNote(clef, nextStep, validAcc));
    }

    while (distractorMap.size < 3) {
      addDistractor(buildSpelledStaffNote(clef, randomInt(minStep, maxStep), null));
    }

    const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
    const allChoices = [target, ...Array.from(distractorMap.values()).slice(0, 3)].sort(
      () => Math.random() - 0.5
    );
    const options: AnswerOption[] = allChoices.map((note, idx) => ({
      id: pitchChoiceKey(note),
      label: note.solfege,
      sublabel: formatSublabel(note),
      letter: letters[idx],
    }));

    const clefTitle = getClefDisplayName(clef);
    const ledgerNote =
      target.diatonicStep <= -2
        ? 'Alt Ek Çizgi'
        : target.diatonicStep >= 10
          ? 'Üst Ek Çizgi'
          : 'Dizek İçi';
    const accLabel =
      target.accidental === 'sharp'
        ? 'Diyez (♯)'
        : target.accidental === 'flat'
          ? 'Bemol (♭)'
          : target.accidental === 'natural'
            ? 'Natürel (♮)'
            : 'Doğal';
    const anchorTip =
      clef === 'treble'
        ? 'Sol Anahtarı’nda 2. çizgi Sol4’tür.'
        : clef === 'alto'
          ? 'Alto Do Anahtarı’nda 3. çizgi Orta Do (Do4)’dur.'
          : clef === 'tenor'
            ? 'Tenor Do Anahtarı’nda 4. çizgi Orta Do (Do4)’dur.'
            : 'Fa Anahtarı’nda 4. çizgi Fa3’tür.';

    return {
      id: `q-l11-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 11,
      kind: 'note_reading',
      category: 'multi_clef_reading',
      prompt: `${clefTitle} üzerindeki notayı oku (A, B, C, D)`,
      notes: [target.midi],
      clef,
      spelledNote: target,
      defaultPlayback: 'melodic',
      options,
      correctOptionId: targetKey,
      answerTitle: target.solfege,
      theoryDetail: `${clefTitle} · ${accLabel} · ${ledgerNote}`,
      miyoHintText: `Bu nota ${clefTitle} üzerinde ${target.solfege} idi (${ledgerNote}). ${anchorTip}`,
      rootLabel: target.solfege,
      presentationBadge: `${clefTitle} · ${ledgerNote}`,
    };
  }

  private generateConsonanceDissonanceQuestion(questionIndex = 0): EarQuestion {
    // Refill naturally mixed deck on new session (index 0) or whenever empty
    if (questionIndex === 0 || this.consonanceDeck.length === 0) {
      this.consonanceDeck = buildMixedConsonanceDeck();
    }
    const targetQuality = this.consonanceDeck.shift() ?? (Math.random() < 0.5 ? 'consonant' : 'dissonant');

    const qualityPool = CONSONANCE_DISSONANCE_LIBRARY.filter((item) => item.quality === targetQuality);
    const filtered = this.lastConsonanceSpecId
      ? qualityPool.filter((item) => item.id !== this.lastConsonanceSpecId)
      : qualityPool;
    const spec = pickRandom(filtered.length > 0 ? filtered : qualityPool);
    this.lastConsonanceSpecId = spec.id;

    // Choose comfortable treble staff range (C4=60 through A4=69) so both notes read cleanly on the staff
    const maxRoot = Math.min(69, 79 - spec.semitones); // keep top note <= G5 (79)
    const rootMidi = randomInt(60, Math.max(60, maxRoot));
    const upperMidi = rootMidi + spec.semitones;
    const notes = [rootMidi, upperMidi];

    const options: AnswerOption[] = [
      {
        id: 'consonant',
        label: 'Konsonans (Uyumlu)',
        sublabel: 'Dingin, kaynaşan ve dengeli tını',
        letter: 'A',
      },
      {
        id: 'dissonant',
        label: 'Disonans (Uyumsuz)',
        sublabel: 'Gerilimli, sürtünmeli ve çözülme isteyen',
        letter: 'B',
      },
    ];

    const notePair = `${midiToSolfege(rootMidi)} – ${midiToSolfege(upperMidi)}`;
    const qualityTitle = spec.quality === 'consonant' ? 'Konsonans (Uyumlu)' : 'Disonans (Uyumsuz)';

    return {
      id: `q-l3-cd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 3,
      kind: 'consonance_dissonance',
      category: 'consonance_dissonance',
      prompt: 'Dizekteki bu iki ses Konsonans mı, Disonans mı?',
      notes,
      clef: 'treble',
      defaultPlayback: 'harmonic',
      options,
      correctOptionId: spec.quality,
      answerTitle: `${qualityTitle} · ${spec.intervalLabel}`,
      theoryDetail: `${notePair} · ${spec.intervalLabel} (${spec.semitones} yt) · ${spec.subclassLabel}`,
      miyoHintText: `${notePair} bir ${spec.intervalLabel} aralığıdır ve ${qualityTitle} sayılır. ${spec.tip}`,
      rootLabel: midiToSolfege(rootMidi),
      presentationBadge: 'Sol Anahtarı · Armonik İki Ses',
    };
  }

  private generateIntervalQuestion(
    levelId: 4 | 5 | 6,
    intervalTier: 1 | 2 | 3,
    previousAnswerId?: string
  ): EarQuestion {
    // Tier 1 (Level 4): 2nds & 3rds
    // Tier 2 (Level 5): Cumulative 2nds & 3rds + 4ths, Triton & 5ths (weighted ~68% toward 4ths & 5ths)
    // Tier 3 (Level 6): Wide intervals (6ths, 7ths & Octave)
    const optionPool =
      intervalTier === 2
        ? INTERVAL_LIBRARY.filter((i) => i.level === 1 || i.level === 2)
        : INTERVAL_LIBRARY.filter((i) => i.level === intervalTier);

    let samplingPool = optionPool;
    if (intervalTier === 2) {
      const focusPool = INTERVAL_LIBRARY.filter((i) => i.level === 2);
      const reviewPool = INTERVAL_LIBRARY.filter((i) => i.level === 1);
      samplingPool = Math.random() < 0.68 ? focusPool : reviewPool;
    }

    const filtered = previousAnswerId
      ? samplingPool.filter((i) => i.id !== previousAnswerId)
      : samplingPool;
    const spec = pickRandom(filtered.length > 0 ? filtered : samplingPool);

    // Cover all 12 chromatic root pitch classes (C4=60 through B4=71)
    const rootMidi = randomInt(60, 71);
    const upperMidi = rootMidi + spec.semitones;

    // Mix melodic ascending, melodic descending, and harmonic playback
    const modeRoll = Math.random();
    let defaultPlayback: PlaybackStyle = 'melodic';
    let notes = [rootMidi, upperMidi];
    let presentationBadge = 'Melodik Çıkıcı';

    if (modeRoll < 0.42) {
      defaultPlayback = 'melodic';
      notes = [rootMidi, upperMidi];
      presentationBadge = 'Melodik Çıkıcı';
    } else if (modeRoll < 0.65) {
      defaultPlayback = 'melodic';
      notes = [upperMidi, rootMidi];
      presentationBadge = 'Melodik İnici';
    } else {
      defaultPlayback = 'harmonic';
      notes = [rootMidi, upperMidi];
      presentationBadge = 'Armonik (Aynı Anda)';
    }

    const options: AnswerOption[] = optionPool.map((item) => ({
      id: item.id,
      label: item.label,
      sublabel: item.shortLabel,
    }));

    const noteNames = `${midiToSolfege(notes[0])} – ${midiToSolfege(notes[1])}`;
    const category =
      intervalTier === 1
        ? 'basic_intervals'
        : intervalTier === 2
          ? 'perfect_intervals'
          : 'wide_intervals';

    return {
      id: `q-l${levelId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId,
      kind: 'interval',
      category,
      prompt: 'Duyduğun aralığı seç',
      notes,
      defaultPlayback,
      options,
      correctOptionId: spec.id,
      answerTitle: spec.label,
      theoryDetail: `${noteNames} · ${spec.semitones} yarım ton · ${presentationBadge}`,
      miyoHintText: `Bu aralık ${spec.label} idi (${noteNames}). ${spec.characterTip}`,
      rootLabel: midiToSolfege(rootMidi),
      presentationBadge,
    };
  }

  private generateMultiNoteQuestion(questionIndex: number): EarQuestion {
    // Progressive 2-note dyads first, then 3-note structures (Konservatuvar Hazırlık)
    // In exams: Q1-Q5 are 2-note, Q6-Q10 are 3-note. In practice: alternating progressively.
    const isThreeNote = questionIndex >= 5 || (questionIndex >= 2 && questionIndex % 2 === 1);
    const targetNoteCount = isThreeNote ? 3 : 2;

    // Keep all notes cleanly inside treble staff & 2-octave playable piano (C4=60 to A5=81)
    let notes: number[] = [];

    if (targetNoteCount === 2) {
      const rootMidi = randomInt(60, 71); // All 12 chromatic roots
      const allowedSpans = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
      const span = pickRandom(allowedSpans);
      notes = [rootMidi, rootMidi + span];
    } else {
      // Conservatory 3-note structures: major, minor, diminished, augmented, sus4, quartal
      const rootMidi = randomInt(60, 71);
      const shapes = [
        [0, 4, 7],
        [0, 3, 7],
        [0, 3, 6],
        [0, 4, 8],
        [0, 5, 7],
        [0, 3, 8],
        [0, 4, 9],
        [0, 5, 9],
      ];
      const shape = pickRandom(shapes);
      notes = shape.map((s) => rootMidi + s);
      // Keep highest note <= C6 (84)
      if (notes[notes.length - 1] > 84) {
        notes = notes.map((n) => n - 12);
      }
    }

    notes.sort((a, b) => a - b);
    const solfegeList = notes.map((n) => midiToSolfege(n)).join(' – ');

    return {
      id: `q-l7-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 7,
      kind: 'multi_note',
      category: 'multi_note',
      prompt: `Aynı anda basılan ${targetNoteCount} sesi piyano tuşlarından bul`,
      notes,
      defaultPlayback: 'harmonic',
      targetNoteCount,
      referenceMidi: 60, // Do4 reference pitch
      answerTitle: solfegeList,
      theoryDetail: `${targetNoteCount} sesli yapı · Bas: ${midiToSolfege(notes[0])} · Tiz: ${midiToSolfege(notes[notes.length - 1])}`,
      miyoHintText: `Doğru sesler ${solfegeList}. Önce en pes ses ${midiToSolfege(notes[0])}'i, sonra üst sesleri tek tek dinle.`,
      rootLabel: midiToSolfege(notes[0]),
      presentationBadge: targetNoteCount === 2 ? 'İki Ses (Çift Ses)' : 'Üç Ses (Konservatuvar)',
    };
  }

  private generateChordQuestion(previousAnswerId?: string): EarQuestion {
    const filtered = previousAnswerId
      ? CHORD_LIBRARY.filter((c) => c.id !== previousAnswerId)
      : CHORD_LIBRARY;
    const spec = pickRandom(filtered.length > 0 ? filtered : CHORD_LIBRARY);

    // All 12 chromatic roots centered comfortably (F3=53 to E4=64)
    const rootMidi = randomInt(56, 67);
    const inversionIndex = pickRandom([0, 0, 1, 2]); // Root position + 1st & 2nd inversions
    const inversionLabels = ['Kök Durum', '1. Çevrim', '2. Çevrim'];

    const notes = spec.intervals.map((iv) => rootMidi + iv);
    for (let i = 0; i < inversionIndex; i++) {
      const lowest = notes.shift();
      if (lowest !== undefined) {
        notes.push(lowest + 12);
      }
    }
    notes.sort((a, b) => a - b);

    // Keep chord inside pleasant piano & treble clef register (C4=60..C6=84 or G3=55..G5=79)
    while (notes[notes.length - 1] > 81) {
      for (let i = 0; i < notes.length; i++) notes[i] -= 12;
    }
    while (notes[0] < 57) {
      for (let i = 0; i < notes.length; i++) notes[i] += 12;
    }

    const options: AnswerOption[] = CHORD_LIBRARY.map((c) => ({
      id: c.id,
      label: c.label,
      sublabel: c.shortLabel,
    }));

    const solfegeNotes = notes.map((n) => midiToSolfege(n, false)).join(' – ');
    const invLabel = inversionLabels[inversionIndex];

    return {
      id: `q-l9-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 9,
      kind: 'chord',
      category: 'chords',
      prompt: 'Duyduğun akorun türünü seç',
      notes,
      defaultPlayback: 'harmonic',
      options,
      correctOptionId: spec.id,
      answerTitle: `${midiToSolfege(rootMidi, false)} ${spec.label}`,
      theoryDetail: `${invLabel} · Sesler: ${solfegeNotes}`,
      miyoHintText: `Bu akor ${midiToSolfege(rootMidi, false)} ${spec.label} (${invLabel}) idi. ${spec.characterTip}`,
      rootLabel: midiToSolfege(rootMidi, false),
      presentationBadge: invLabel,
    };
  }

  private generateCadenceQuestion(previousAnswerId?: string): EarQuestion {
    const filtered = previousAnswerId
      ? CADENCE_LIBRARY.filter((c) => c.id !== previousAnswerId)
      : CADENCE_LIBRARY;
    const spec = pickRandom(filtered.length > 0 ? filtered : CADENCE_LIBRARY);

    // All 12 chromatic major tonalities (C4=60 to B4=71)
    const tonicMidi = randomInt(60, 71);
    const progression = buildCadenceProgression(tonicMidi, spec);
    const finalChord = progression[progression.length - 1];

    const options: AnswerOption[] = CADENCE_LIBRARY.map((c) => ({
      id: c.id,
      label: c.label,
      sublabel: c.shortLabel,
    }));

    const tonalityName = `${midiToSolfege(tonicMidi, false)} Majör`;

    return {
      id: `q-l10-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 10,
      kind: 'cadence',
      category: 'cadences',
      prompt: 'Akor yürüyüşünün sonundaki kadans türünü belirle',
      notes: finalChord,
      progression,
      progressionLabels: spec.romanLabels,
      defaultPlayback: 'progression',
      options,
      correctOptionId: spec.id,
      answerTitle: spec.label,
      theoryDetail: `${tonalityName} · Yürüyüş: ${spec.shortLabel}`,
      miyoHintText: `Bu yürüyüş ${spec.label} (${spec.shortLabel}) ile bitti. ${spec.characterTip}`,
      rootLabel: tonalityName,
      presentationBadge: tonalityName,
    };
  }

  private generateDictationQuestion(questionIndex: number): EarQuestion {
    // Musical conservatory dictation scales within treble staff sweet spot (C4=60 to G5=79)
    const tonalities: Array<{ name: string; tonic: number; scale: number[] }> = [
      { name: 'Do Majör', tonic: 60, scale: [60, 62, 64, 65, 67, 69, 71, 72] },
      { name: 'Sol Majör', tonic: 67, scale: [64, 66, 67, 69, 71, 72, 74, 76] },
      { name: 'Fa Majör', tonic: 65, scale: [60, 62, 64, 65, 67, 69, 70, 72, 74] },
      { name: 'La Minör', tonic: 69, scale: [64, 65, 67, 69, 71, 72, 74, 76] },
      { name: 'Re Minör', tonic: 62, scale: [62, 64, 65, 67, 69, 70, 72, 74] },
    ];

    const key = pickRandom(tonalities);
    // Start with 3 notes for early questions, expand to 4 notes progressively
    const noteCount = questionIndex >= 4 || questionIndex % 2 === 1 ? 4 : 3;

    // Build a singable melodic contour starting on tonic or dominant, avoiding awkward leaps
    const startCandidates = key.scale.filter((m) => m === key.tonic || m === key.tonic + 7);
    const firstNote = pickRandom(startCandidates.length > 0 ? startCandidates : [key.tonic]);
    const notes: number[] = [firstNote];

    for (let i = 1; i < noteCount; i++) {
      const prev = notes[i - 1];
      const prevIdx = key.scale.indexOf(prev);
      const validNext = key.scale.filter((candidate, idx) => {
        if (candidate === prev) return false;
        const stepDist = Math.abs(idx - prevIdx);
        return stepDist >= 1 && stepDist <= 3; // stepwise or musical 3rd/4th leap
      });
      notes.push(pickRandom(validNext.length > 0 ? validNext : key.scale));
    }

    const solfegeSeq = notes.map((m) => midiToSolfege(m)).join(' – ');

    return {
      id: `q-l8-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 8,
      kind: 'dictation',
      category: 'dictation',
      prompt: `Duyduğun ${noteCount} notalık ezgiyi dizek üzerine sırayla işaretle`,
      notes,
      defaultPlayback: 'melodic',
      targetNoteCount: noteCount,
      referenceMidi: notes[0],
      answerTitle: solfegeSeq,
      theoryDetail: `${key.name} · İlk ses: ${midiToSolfege(notes[0])} · ${noteCount} nota`,
      miyoHintText: `Doğru ezgi ${solfegeSeq} idi. İlk ses ${midiToSolfege(notes[0])}’dan başlayarak adım adım tekrar dinleyelim.`,
      rootLabel: key.name,
      presentationBadge: `${key.name} · ${noteCount} Nota`,
    };
  }

  private generateTimeSignatureQuestion(questionIndex: number): EarQuestion {
    // Progressive difficulty wave: Kolay (Q1, Q3) -> Orta (Q5, Q7) -> İleri (Q9), then mixed cycle
    const tsStep = Math.floor(questionIndex / 2);
    const tier: 'easy' | 'medium' | 'hard' =
      tsStep <= 1
        ? 'easy'
        : tsStep <= 3
          ? 'medium'
          : tsStep === 4
            ? 'hard'
            : tsStep % 4 === 0
              ? 'easy'
              : tsStep % 4 === 1
                ? 'medium'
                : 'hard';

    const tierPool = TIME_SIGNATURE_LIBRARY.filter((m) => m.difficulty === tier);
    const filtered = this.lastTimeSignatureId
      ? tierPool.filter((m) => m.id !== this.lastTimeSignatureId)
      : tierPool;
    const spec = pickRandom(filtered.length > 0 ? filtered : tierPool);
    this.lastTimeSignatureId = spec.id;

    const options: AnswerOption[] = [
      { id: '2/4', label: '2/4', sublabel: '2 dörtlük vuruş', letter: 'A' },
      { id: '3/4', label: '3/4', sublabel: '3 dörtlük vuruş', letter: 'B' },
      { id: '4/4', label: '4/4', sublabel: '4 dörtlük vuruş', letter: 'C' },
    ];

    return {
      id: `q-l2-ts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 2,
      kind: 'time_signature',
      category: 'rhythm',
      prompt: 'Bu ölçünün doğru ölçü sayısını seç (2/4, 3/4, 4/4)',
      notes: [],
      timeSignatureData: spec,
      defaultPlayback: 'rhythm',
      options,
      correctOptionId: spec.timeSignature,
      answerTitle: `${spec.timeSignature} Ölçü`,
      theoryDetail: `${spec.formulaText} · ${spec.mathProof}`,
      miyoHintText: `Bu ölçü ${spec.timeSignature} idi (${spec.mathProof}). ${spec.tip}`,
      rootLabel: spec.timeSignature,
      presentationBadge: `Ölçü Sayısı · ${spec.difficultyLabel}`,
    };
  }

  private generateRhythmQuestion(previousAnswerId?: string): EarQuestion {
    const excludeId = this.lastRhythmPatternId ?? previousAnswerId;
    const filtered = excludeId
      ? RHYTHM_LIBRARY.filter((r) => r.id !== excludeId)
      : RHYTHM_LIBRARY;
    const spec = pickRandom(filtered.length > 0 ? filtered : RHYTHM_LIBRARY);
    this.lastRhythmPatternId = spec.id;

    return {
      id: `q-l2-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 2,
      kind: 'rhythm',
      category: 'rhythm',
      prompt: `${spec.timeSignature} ölçüsündeki tartımı dinle ve vuruş pediyle tekrarla`,
      notes: [],
      rhythm: spec,
      defaultPlayback: 'rhythm',
      correctOptionId: spec.id,
      answerTitle: `${spec.name} (${spec.timeSignature})`,
      theoryDetail: `${spec.notationSymbols.join('  ')} · Tartım: ${spec.syllableGuide}`,
      miyoHintText: `Bu kalıp ${spec.name} idi (${spec.syllableGuide}). ${spec.characterTip}`,
      rootLabel: spec.timeSignature,
      presentationBadge: `${spec.timeSignature} · ${spec.bpm} BPM`,
    };
  }
}

export const curriculumRepository = new CurriculumRepository();
