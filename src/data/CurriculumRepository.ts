import { getLanguage, Language } from '../i18n';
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
import { getTimeSignatureLibrary } from './timeSignatureBank';
import {
  generateBassDictationQuestion,
  generateDynamicsArticulationQuestion,
  generateFourNoteQuestion,
  generateKeySignatureQuestion,
  generateModeQuestion,
  generateProgressionQuestion,
  generateScaleQuestion,
} from './advancedCurriculum';
import { generateAbrsmTheoryQuestion } from './abrsmTheoryBank';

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
    abrsmGrade: 1,
    numberLabel: 'Seviye 01',
    title: 'Nota Okuma ve Temel Teori',
    subtitle: 'Dizek, Sol ve Fa anahtarı, farklı oktavlar, diyez/bemol/natürel, ek çizgiler ve 1. Kademe perde soruları',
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
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 2,
    abrsmGrade: 1,
    numberLabel: 'Seviye 02',
    title: 'Ritim, Nota Değerleri ve Ölçü Sayısı',
    subtitle: '2/4, 3/4, 4/4 ölçü sayısı, nota değerleri (birlikten otuzikiliğe, noktalı & üçlemeler), canlı tartım ve ritim teorisi soruları',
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
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 3,
    abrsmGrade: 1,
    numberLabel: 'Seviye 03',
    title: 'Konsonans, Disonans ve Temel Aralıklar',
    subtitle: 'Dizekteki iki notayı görerek ve dinleyerek uyumlu/uyumsuz tınıyı ayırt etme ve temel aralık/üçlü soruları',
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
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 4,
    abrsmGrade: 2,
    numberLabel: 'Seviye 04',
    title: 'Temel Aralıklar',
    subtitle: "12 tonda Büyük/Küçük 2'li ve 3'lü aralıkları dinleyerek ve dizek üzerinde okuyarak tanıma",
    category: 'basic_intervals',
    questionKind: 'interval',
    alwaysUnlocked: true,
    quickWorkshop: true,
    topics: ["Küçük 2'li", "Büyük 2'li", "Küçük 3'lü", "Büyük 3'lü", 'İşitme & Dizek'],
    miyoIntroTitle: 'Miyo ile Aralıklar: İkililer ve Üçlüler',
    miyoIntroLines: [
      "Şimdi aralıkları tam adlarıyla hem dinleyerek hem de dizek üzerinde okuyarak tanımaya geçiyoruz! Küçük/Büyük 2'li ve 3'lü aralıkları çalışacağız.",
      "Küçük 2'li gergin ve çok yakın, Büyük 3'lü parlak ve neşeli, Küçük 3'lü ise daha hüzünlü tınlar.",
      "Dinleme sorularında Yavaş/Melodik ya da Armonik düğmelerini kullanabilir, dizek sorularında ise iki nota arasındaki çizgi/aralık ve değiştiricileri sayabilirsin."
    ],
    miyoFocusTip: "Armonik duyduğunda iki sesin sürtünmesine dikkat et; dizekte okurken hem harf sayısını (2'li/3'lü) hem yarım ses mesafesini kontrol et.",
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 5,
    abrsmGrade: 2,
    numberLabel: 'Seviye 05',
    title: "4'lü ve 5'li Aralıklar",
    subtitle: "Tam 4'lü, Triton (Aug4/Dim5) ve Tam 5'li aralıkları dinleyerek ve dizek üzerinde okuyarak tanıma",
    category: 'perfect_intervals',
    questionKind: 'interval',
    topics: ["Tam 4'lü", "Artık 4'lü (Triton)", "Tam 5'li", 'İşitme & Dizek'],
    miyoIntroTitle: "Güçlü Temeller: 4'lü ve 5'li Aralıklar",
    miyoIntroLines: [
      "Harika ilerliyorsun! Şimdi 2'li ve 3'lülere ek olarak 4'lü, Triton ve 5'li aralıkları hem kulaktan hem dizekten tanıyoruz.",
      "Tam 4'lü marş gibi kararlı, Tam 5'li boş ve güçlü, Artık 4'lü (Triton) ise gizemli bir gerilim taşır.",
      "Önceki 2'li ve 3'lü aralıklar da karşılaştırma için arada karşına çıkacak; özellikle Büyük 3'lü ile Tam 4'lü farkına dikkat et."
    ],
    miyoFocusTip: "Tam 4'lü ile Tam 5'liyi ayırırken dinleme sorularında 'Yavaş/Melodik Çal' tuşunu kullan; dizek sorularında alttaki notadan yukarıya 4 veya 5 adım say.",
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 6,
    abrsmGrade: 2,
    numberLabel: 'Seviye 06',
    title: "Geniş Aralıklar (6'lı, 7'li, 8'li)",
    subtitle: "Küçük/Büyük 6'lı, Küçük/Büyük 7'li ve Oktav (8'li) aralıkları dinleyerek ve dizek üzerinde okuyarak tanıma",
    category: 'wide_intervals',
    questionKind: 'interval',
    topics: ["Küçük 6'lı", "Büyük 6'lı", "Küçük 7'li", "Büyük 7'li", "Oktav · Dizek"],
    miyoIntroTitle: "Geniş Ufuklar: 6'lı, 7'li ve Oktav",
    miyoIntroLines: [
      "Şimdi aralık mesafelerini iyice genişletiyoruz! Bu bölümde 6'lılar, 7'liler ve Oktav (8'li) üzerine odaklanacağız.",
      "6'lı aralıklar sıcak ve şarkısal tınlarken, 7'liler oktava çözülmek isteyen güçlü bir çekim yaratır.",
      "Oktav (8'li) ise aynı notanın bir üst perdede kusursuz ve pürüzsüz biçimde kaynaşmasıdır."
    ],
    miyoFocusTip: "Büyük 7'li oktava sadece yarım ton uzaktadır; tiz sesin oktava ne kadar yakın gerilim taşıdığını dinle.",
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 7,
    abrsmGrade: 3,
    numberLabel: 'Seviye 07',
    title: 'Donanım ve Ton Bulma',
    subtitle: 'Beşliler Çemberi: 0–7 diyez ve bemol donanımlarından kolaydan zora Majör ve ilgili Minör tonu okuma',
    category: 'key_signatures',
    questionKind: 'key_signature',
    topics: ['Diyezli Tonlar (1–7 ♯)', 'Bemollü Tonlar (1–7 ♭)', 'İlgili Minör Tonlar', 'Beşliler Çemberi'],
    miyoIntroTitle: 'Beşliler Çemberi: Donanım ve Ton Okuma',
    miyoIntroLines: [
      'Aralıkları tamamladığına göre şimdi bir partisyonu açtığın anda parçanın tonunu saniyeler içinde tanımanı sağlayacak donanım ustalığına geçiyoruz!',
      'Sorular kolaydan zora ilerler: önce Sol anahtarında 0–2 diyez/bemollü Majör ve ilgili Minör tonlar, ardından Fa anahtarı ve 7 değiştiriciye kadar tüm Beşliler Çemberi!',
      'İpucu: Diyezlerde son diyezin yarım ses üstü Majör tonu, bemollerde ise sondan bir önceki bemol Majör tonu verir!'
    ],
    miyoFocusTip: 'İlgili Minör tonu bulmak için Majör tonun 1.5 ses (Küçük 3’lü) altına in; örneğin Sol Majör (1♯) → Mi Minör.',
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 8,
    abrsmGrade: 3,
    numberLabel: 'Seviye 08',
    title: 'Gamlar',
    subtitle: 'Majör, Doğal/Armonik/Melodik Minör, Majör & Minör Pentatonik ve Tam Ton gamlarını kulaktan tanıma',
    category: 'scales',
    questionKind: 'scale',
    topics: ['Majör & Doğal Minör', 'Armonik & Melodik Minör', 'Majör/Minör Pentatonik', 'Tam Ton Gamı'],
    miyoIntroTitle: 'Temel Diziler: Gamları Kulaktan Tanıma',
    miyoIntroLines: [
      'Tonları tanıdıktan sonra şimdi müziğin temel yapı taşları olan gamları kulaktan ayırt edeceğiz!',
      'Majör gamın parlaklığına, Doğal Minör’ün yumuşaklığına, Armonik Minör’deki ♭6–♮7 egzotik sıçramasına ve Melodik Minör’ün pürüzsüz yükselişine kulak ver.',
      '5 sesli Pentatonik gamlar ve tüm adımları tam ses olan puslu Tam Ton gamı da bu bölümde seni bekliyor.'
    ],
    miyoFocusTip: 'Önce ilk 3 sesin Majör mü Minör mü tınladığını yakala; ardından özellikle 6. ve 7. derecelerin rengini dinle.',
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 9,
    abrsmGrade: 3,
    numberLabel: 'Seviye 09',
    title: 'Modlar ve Bileşik Ölçü Teorisi',
    subtitle: 'Ionian, Dorian, Phrygian, Lydian, Mixolydian, Aeolian ve Locrian kilise modları ile bileşik/aksak ölçü soruları',
    category: 'modes',
    questionKind: 'scale',
    topics: ['Ionian · Lydian · Mixolydian', 'Dorian · Aeolian', 'Phrygian · Locrian', 'Bileşik & Aksak Ölçüler'],
    miyoIntroTitle: 'Modal Renkler: 7 Kilise Modu',
    miyoIntroLines: [
      'Şimdi gamların ötesine geçip her biri benzersiz bir karakter taşıyan 7 kilise modunu keşfediyoruz!',
      'Lydian’da parlayan ♯4’ü, Mixolydian’da gevşeyen ♭7’yi, Dorian’da aydınlanan ♮6’yı, Phrygian ve Locrian’da ise ilk adımdaki ♭2 yarım tonunu dinle.',
      'Emin olamadığında Yavaş / Melodik düğmesiyle her dereceyi tek tek inceleyebilirsin.'
    ],
    miyoFocusTip: 'Modu ayırt etmek için karakteristik tek sese odaklan: Lydian = ♯4, Mixolydian = ♭7, Dorian = ♮6, Phrygian = ♭2, Locrian = ♭2 + ♭5.',
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 10,
    abrsmGrade: 3,
    numberLabel: 'Seviye 10',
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
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 11,
    abrsmGrade: 3,
    numberLabel: 'Seviye 11',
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
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 12,
    abrsmGrade: 4,
    numberLabel: 'Seviye 12',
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
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 13,
    abrsmGrade: 4,
    numberLabel: 'Seviye 13',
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
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 14,
    abrsmGrade: 5,
    numberLabel: 'Seviye 14',
    title: 'Kadanslar ve İleri İşitme',
    subtitle: 'I–IV–V–I yürüyüşleriyle Tam, Yarım, Plagal ve Kırık Kadans çözümleme',
    category: 'cadences',
    questionKind: 'cadence',
    topics: ['Tam Kadans (V–I)', 'Yarım Kadans (x–V)', 'Plagal Kadans (IV–I)', 'Kırık Kadans (V–vi)'],
    miyoIntroTitle: 'Armonik Noktalama: Kadanslar',
    miyoIntroLines: [
      "Kadanslar, müziğin cümle sonlarındaki noktalama işaretleridir!",
      "Tam Kadans kesin bir nokta koyar, Yarım Kadans virgül gibi havada kalır, Plagal Kadans yumuşak bir kapanış sunar.",
      "Kırık Kadans ise tam eve dönecekken bizi şaşırtıp ilgili minöre (vi) sürpriz bir dönüş yapar."
    ],
    miyoFocusTip: "Yürüyüşün özellikle son iki akoruna ve bas sesinin hareketine odaklan; bitiş duygusu sana cevabı fısıldayacaktır.",
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 15,
    abrsmGrade: 4,
    numberLabel: 'Seviye 15',
    title: 'Terimler, İşaretler, Süslemeler ve Orkestra',
    subtitle: '1–5. Kademe dinamikler, artikülasyonlar, İtalyanca terimler, süslemeler, orkestra çalgıları ve insan sesleri',
    category: 'dynamics_articulation',
    questionKind: 'dynamics_articulation',
    topics: ['Dinamik & Artikülasyon', 'Müzik Terimleri (1–5)', 'Süslemeler (Tril/Grup)', 'Orkestra & Sesler'],
    miyoIntroTitle: 'Müzikal İfade: Dizekte Dinamikler ve Artikülasyon',
    miyoIntroLines: [
      'Müzik yalnızca doğru notalardan ibaret değildir; ona ruh veren şey dizekteki dinamik ve artikülasyon işaretleridir!',
      'Bu bölümde dizek üzerinde gösterilen müzikal işareti tanıyıp doğru terimi seçeceksin.',
      'İstersen her soruda “Örneği Dinle” tuşuna basıp o işaretin piyanoda nasıl tınladığını görerek ve duyarak pekiştirebilirsin!'
    ],
    miyoFocusTip: 'Staccato kısa ve sıçrayan (•), Legato bağlıdır (⌒); Crescendo (<) giderek güçlenir, Diminuendo (>) yumuşayarak söner.',
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 16,
    abrsmGrade: 5,
    numberLabel: 'Seviye 16',
    title: 'Fa Anahtarı & İleri Dikte',
    subtitle: 'Bas bölgesinde 5–6 notalık uzun ezgileri Fa Anahtarlı etkileşimli dizeğe yazma',
    category: 'bass_dictation',
    questionKind: 'dictation',
    topics: ['Fa Anahtarlı Dizek', '5–6 Notalık Uzun Ezgi', 'Bas Bölgesi İşitme', 'Yazdığını Karşılaştır'],
    miyoIntroTitle: 'İleri Yazma: Fa Anahtarında Uzun Ezgi Diktesi',
    miyoIntroLines: [
      'Şimdi ezgi diktesini bir üst konser seviyesine taşıyoruz: Fa Anahtarı üzerinde 5 ve 6 notalık bas cümleleri!',
      'Bas sesler daha tok ve derin tınlar; ilk referans sesi yakaladıktan sonra melodinin iniş çıkış yönünü adım adım takip et.',
      'Kontrol etmeden önce “Yazdığımı Dinle” tuşuna basıp kendi notalarınla hedef ezgiyi mutlaka kıyasla.'
    ],
    miyoFocusTip: 'Fa Anahtarı’nda 4. çizgi Fa3, 1. çizgi Sol2, üst 1. ek çizgi ise Orta Do (Do4)’dur. İlk notadan aralık sayarak ilerle.',
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 17,
    abrsmGrade: 5,
    numberLabel: 'Seviye 17',
    title: 'Dört Sesli Çoklu İşitme',
    subtitle: 'Konservatuvar 2. aşama: Aynı anda çalınan 4 sesi (7’li, 6’lı, çevrim) piyano tuşlarından ayıklama',
    category: 'four_note_chords',
    questionKind: 'multi_note',
    topics: ['4 Sesli Akor Çözümleme', '7’li & Yarı Eksik Yapılar', 'İç Sesleri Ayırma', 'Referans Do4 / La4'],
    miyoIntroTitle: 'Konservatuvar Ustalığı: Dört Sesli Çözümleme',
    miyoIntroLines: [
      'İleri konservatuvar kulak sınavına hoş geldin! Bu seviyede aynı anda basılan 4 sesli yoğun armonik yapıları tek tek çözeceksin.',
      'En güvenilir strateji: önce en pes (bas) ve en tiz (soprano) sesi sabitle, ardından aradaki iki iç sesi renklerinden yakala.',
      'Zorlandığında “Yavaş / Melodik” ile arpeji dinleyip her sesi teker teker doğrulayabilirsin.'
    ],
    miyoFocusTip: '4 sesli yapılarda önce dış çerçeveyi (bas + tiz) piyanoda seç; sonra ortadaki 3’lü ve 5’li/6’lı iç sesleri yerleştir.',
    examQuestionCount: 20,
    examPassThreshold: 0.8,
  },
  {
    id: 18,
    abrsmGrade: 5,
    numberLabel: 'Seviye 18',
    title: 'Akor Yürüyüşleri (Armonik Dizilim)',
    subtitle: 'Majör ve Minör tonlarda 4 akorluk tam yürüyüşleri (I–V–vi–IV, ii–V–I–vi, i–VII–VI–V) çözümleme',
    category: 'harmonic_progressions',
    questionKind: 'progression',
    topics: ['Majör Yürüyüşler', 'Minör & Endülüs Bası', 'Romen Rakamları', '12 Tonda Armoni'],
    miyoIntroTitle: 'Konservatuvar Zirvesi: Armonik Yürüyüşler',
    miyoIntroLines: [
      'MİYO’nun en üst armoni sahnesindesin! Bu bölümde 4 akorluk tam armonik yürüyüşlerin tüm Romen rakamlarını sırayla tanıyacağız.',
      'Sadece son akora değil, her adımda bas sesinin hareketine ve akorun Majör mü yoksa Minör mü tınladığına dikkat et.',
      'Örneğin i–VII–VI–V yürüyüşünde bas adım adım aşağı inerken, I–vi–ii–V yürüyüşünde iki arka arkaya minör akor duyacaksın!'
    ],
    miyoFocusTip: 'İlk olarak tonun Majör mü Minör mü olduğunu yakala; ardından bas hareketini ve her akorun büyük/küçük rengini takip et.',
    examQuestionCount: 20,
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
 * Generates conservatory-calibrated ear training & ABRSM Grade 1–5 theory questions
 * across all 18 progressive levels covering all 12 chromatic pitch classes.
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

const EN_LEVEL_OVERRIDES: Record<
  LevelId,
  Pick<
    LevelDefinition,
    'numberLabel' | 'title' | 'subtitle' | 'topics' | 'miyoIntroTitle' | 'miyoIntroLines' | 'miyoFocusTip'
  >
> = {
  1: {
    numberLabel: 'Level 01',
    title: 'Note Reading & Recognition',
    subtitle: 'Treble and Bass clef notes across octaves with sharps, flats, naturals, and ledger lines',
    topics: ['Treble & Bass Clefs', 'Multiple Octaves', 'Sharp · Flat · Natural', 'Ledger Lines', 'A–D Choices'],
    miyoIntroTitle: 'Sight-Reading with Miyo: Treble & Bass Clefs',
    miyoIntroLines: [
      'Hi! I’m Miyo. Let’s start with the cornerstone of music literacy: reading notes cleanly on the stave!',
      'In this level, you’ll read notes across multiple octaves in both Treble Clef and Bass Clef.',
      'Watch closely for sharp (♯), flat (♭), and natural (♮) accidentals as well as upper and lower ledger lines, then choose A, B, C, or D.',
    ],
    miyoFocusTip:
      'In Treble Clef, line 2 is G; in Bass Clef, line 4 between the two dots is F. Count ledger lines quickly from these anchors.',
  },
  2: {
    numberLabel: 'Level 02',
    title: 'Rhythm & Bar Reading',
    subtitle: 'Identify 2/4, 3/4, 4/4 bars (semibreves to semiquavers, dotted rhythms, triplets) and tap live rhythms back',
    topics: ['Time Signatures (2/4 · 3/4 · 4/4)', 'Semibreve – Semiquaver & Dotted', 'Triplets', 'Live Rhythm Pad'],
    miyoIntroTitle: 'Rhythm Foundations: Bars & Time Signatures',
    miyoIntroLines: [
      'Welcome to your second core conservatory pillar: reading time signatures in a bar and clapping back live rhythms!',
      'Bars build from simple to advanced — starting with semibreves, minims, and crotchets, then quavers, semiquavers, dotted values, and triplets.',
      'A dot extends a note by half its value; a quaver triplet equals 1 crotchet beat, while a crotchet triplet spans 2 beats.',
    ],
    miyoFocusTip:
      'Add each group in crotchet beats (semibreve=4, minim=2, crotchet=1, quaver=0.5, semiquaver=0.25), and lock into a steady internal pulse when tapping back.',
  },
  3: {
    numberLabel: 'Level 03',
    title: 'Consonance & Dissonance',
    subtitle: 'See and hear two notes on the stave to distinguish stable consonance from tense dissonance',
    topics: ['Consonance (Stable)', 'Dissonance (Tense)', '3rds · 5ths · 6ths · 8ve', '2nds · Tritone · 7ths', 'Live Stave Display'],
    miyoIntroTitle: 'Harmonic Balance: Consonance vs. Dissonance',
    miyoIntroLines: [
      'Let’s step into ear training with a musical superpower: hearing whether two notes blend smoothly (Consonance) or create tension (Dissonance)!',
      'Every question also displays both notes on the Treble stave so your ear and eyes connect interval distance together.',
      '3rds, Perfect 5ths, 6ths, and Octaves ring calmly together (Consonance), while 2nds, Tritones, and 7ths pull for resolution (Dissonance).',
    ],
    miyoFocusTip:
      'If the two notes melt into one smooth, restful colour, pick Consonance; if you feel crunch, shimmer, or tension wanting to move, pick Dissonance.',
  },
  4: {
    numberLabel: 'Level 04',
    title: 'Basic Intervals',
    subtitle: 'Recognise Minor/Major 2nds and 3rds by ear and visually on Treble & Bass staves',
    topics: ['Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Ear & Stave'],
    miyoIntroTitle: 'Intervals with Miyo: 2nds & 3rds',
    miyoIntroLines: [
      'Now let’s name intervals accurately both by ear and by reading them directly on the stave!',
      'A Minor 2nd feels tight and tense, a Major 3rd sounds bright and open, and a Minor 3rd carries a warm, expressive melancholy.',
      'Use Slow/Melodic or Harmonic playback on ear questions, and count lines, spaces, and accidentals on visual stave questions.',
    ],
    miyoFocusTip:
      'Listen for harmonic blend on ear questions, and count both the diatonic number and semitones when reading intervals on the stave.',
  },
  5: {
    numberLabel: 'Level 05',
    title: '4ths, Tritone & 5ths',
    subtitle: 'Perfect 4th, Tritone (Aug 4th / Dim 5th), and Perfect 5th by ear and on the stave',
    topics: ['Perfect 4th', 'Tritone (Aug4/Dim5)', 'Perfect 5th', 'Ear & Stave'],
    miyoIntroTitle: 'Strong Pillars: 4ths, Tritone & 5ths',
    miyoIntroLines: [
      'Great progress! Next we add the Perfect 4th, Tritone, and Perfect 5th both by ear and visually on Treble & Bass staves.',
      'A Perfect 4th feels bold like a fanfare, a Perfect 5th rings wide and hollow, and the Tritone carries unmistakable suspense.',
      'Earlier 2nds and 3rds still appear for comparison — pay special attention to the leap from Major 3rd to Perfect 4th.',
    ],
    miyoFocusTip:
      'On ear questions tap “Slow / Melodic” to measure the leap; on stave questions count the lines & spaces and verify accidentals.',
  },
  6: {
    numberLabel: 'Level 06',
    title: 'Wide Intervals (6ths, 7ths & Octave)',
    subtitle: 'Minor/Major 6ths, Minor/Major 7ths, and Perfect Octave by ear and on the stave',
    topics: ['Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th', 'Octave · Stave'],
    miyoIntroTitle: 'Wide Horizons: 6ths, 7ths & Octave',
    miyoIntroLines: [
      'Let’s stretch your ear across wide leaps! Here we focus on 6ths, 7ths, and the Perfect Octave.',
      '6ths sound lyrical and expressive, while 7ths create a strong magnetic pull toward the octave.',
      'The Octave (P8) fuses the exact same pitch class an octave higher into a pure, seamless blend.',
    ],
    miyoFocusTip:
      'A Major 7th sits just one semitone below the Octave — listen for that shimmering edge right beneath the top note.',
  },
  7: {
    numberLabel: 'Level 07',
    title: 'Key Signatures & Circle of Fifths',
    subtitle: 'Progress from easy to master: read 0–7 sharps and flats in Treble & Bass clefs to identify Major and relative Minor keys',
    topics: ['Sharp Keys (1–7 ♯)', 'Flat Keys (1–7 ♭)', 'Relative Minor Keys', 'Circle of Fifths'],
    miyoIntroTitle: 'Circle of Fifths: Key Signature Mastery',
    miyoIntroLines: [
      'Now that you’ve mastered intervals, let’s read any score’s tonality at a glance from 0 to 7 sharps and flats!',
      'Questions progress from Easy to Master — starting on Treble clef with 0–2 accidentals and building up to Bass clef and full 7-accidental keys.',
      'For sharp keys, go up a semitone from the last sharp; for flat keys, look at the second-to-last flat!',
    ],
    miyoFocusTip:
      'Sharp order: F–C–G–D–A–E–B. Flat order: B–E–A–D–G–C–F. Drop a minor 3rd from the Major key to find the relative Minor.',
  },
  8: {
    numberLabel: 'Level 08',
    title: 'Scales',
    subtitle: 'Major, Natural/Harmonic/Melodic Minor, Major & Minor Pentatonic, and Whole-Tone scales by ear',
    topics: ['Major & Natural Minor', 'Harmonic & Melodic Minor', 'Major/Minor Pentatonic', 'Whole-Tone Scale'],
    miyoIntroTitle: 'Foundational Scales: Ear Recognition',
    miyoIntroLines: [
      'Right after tonality, let’s train your ear to recognise the core conservatory scales instantly!',
      'Compare the bright Major scale, soft Natural Minor, exotic Harmonic Minor (♭6–♮7), and smooth ascending Melodic Minor.',
      'You’ll also identify open 5-note Pentatonic scales and the floating Whole-Tone scale.',
    ],
    miyoFocusTip:
      'Listen first to the 3rd degree (Major vs. Minor), then focus on the 6th and 7th degrees to separate the minor varieties.',
  },
  9: {
    numberLabel: 'Level 09',
    title: 'Musical Modes (Church Modes)',
    subtitle: 'Identify all 7 church modes by ear: Ionian, Dorian, Phrygian, Lydian, Mixolydian, Aeolian & Locrian',
    topics: ['Ionian · Lydian · Mixolydian', 'Dorian · Aeolian', 'Phrygian · Locrian', 'All 7 Church Modes'],
    miyoIntroTitle: 'Modal Palette: The 7 Church Modes',
    miyoIntroLines: [
      'Now let’s step into modal colours and recognise all 7 classic church modes by their signature scale degrees!',
      'Spot the dreamy ♯4 in Lydian, warm ♭7 in Mixolydian, bright ♮6 in Dorian, Spanish ♭2 in Phrygian, and dark ♭2 + ♭5 in Locrian.',
      'Tap “Slow / Melodic” anytime to inspect each scale degree clearly.',
    ],
    miyoFocusTip:
      'Key modal fingerprints: Lydian = ♯4, Mixolydian = ♭7, Dorian = ♮6, Phrygian = ♭2, Locrian = ♭2 + ♭5.',
  },
  10: {
    numberLabel: 'Level 10',
    title: 'Multi-Note Ear Training',
    subtitle: 'Conservatory prep: identify 2 and 3 simultaneous pitches on the piano and stave',
    topics: ['2-Note Dyads', '3-Note Structures', 'Treble Stave Sync', 'A4 440 Hz Reference'],
    miyoIntroTitle: 'Conservatory Stage: Multi-Note Hearing',
    miyoIntroLines: [
      'You’re ready for real conservatory entrance-exam training! We’ll untangle 2 and 3 pitches struck at the same time.',
      'Lock onto the highest (soprano) and lowest (bass) notes first; in 3-note chords, the inner voice shapes the harmonic colour.',
      'Use the C4 or A4 reference pitches whenever you need, and tap the keys you hear on the piano.',
    ],
    miyoFocusTip:
      'If a chord feels dense, hit “Slow / Melodic” to hear each pitch individually from bottom to top.',
  },
  11: {
    numberLabel: 'Level 11',
    title: 'Melodic Dictation (Stave Writing)',
    subtitle: 'Notate short melodies directly onto the interactive Treble stave note by note',
    topics: ['Interactive Stave', '3–4 Note Melodies', 'Sharps & Flats', 'Playback Comparison'],
    miyoIntroTitle: 'Writing Workshop: Notate What You Hear',
    miyoIntroLines: [
      'Welcome to the Writing heart of MİYO! Listen to short musical phrases and place each note right onto the Treble stave.',
      'Anchor yourself with the starting pitch, then trace whether each next note moves by step or leap up or down.',
      'Press “Play My Melody” before checking your answer to compare your notation against the original.',
    ],
    miyoFocusTip:
      'As you write each note, ask yourself whether it moves by a close step or a wider leap from the previous pitch.',
  },
  12: {
    numberLabel: 'Level 12',
    title: 'Four Clefs: Reading & Mastery',
    subtitle: 'Recognise Treble, Alto (3rd line C), Tenor (4th line C), and Bass clefs and read notes in all four',
    topics: ['Treble Clef', 'Alto Clef (Line 3 C)', 'Tenor Clef (Line 4 C)', 'Bass Clef', 'Clef & Note Mastery'],
    miyoIntroTitle: 'Mastery Stage: Four-Clef Sight-Reading',
    miyoIntroLines: [
      'Step into full orchestral score reading! Here you’ll master Treble, Alto, Tenor, and Bass clefs side by side.',
      'Some questions ask you to identify the clef symbol itself, while others ask you to sight-read notes in any of the four clefs.',
      'The centre notch of the C-clef always marks Middle C (C4): on line 3 for Alto Clef, and on line 4 for Tenor Clef!',
    ],
    miyoFocusTip:
      'Alto Clef puts Middle C (C4) on line 3, Tenor Clef puts C4 on line 4, Treble puts G4 on line 2, and Bass puts F3 on line 4.',
  },
  13: {
    numberLabel: 'Level 13',
    title: 'Chords & Inversions',
    subtitle: 'Major, Minor, Diminished, Augmented, and 7th chords in root position and inversions',
    topics: ['Major & Minor', 'Diminished & Augmented', 'Maj7 · Min7 · Dom7', 'Root & Inversions'],
    miyoIntroTitle: 'Harmonic Colours: Chords & Inversions',
    miyoIntroLines: [
      'Now let’s identify full harmonic qualities by their unmistakable emotional colour.',
      'You’ll hear chords in root position as well as 1st and 2nd inversions — notice how each chord keeps its character.',
      'Diminished feels tight and dramatic, Augmented feels floating and dreamlike, and Dominant 7th pulls strongly to resolve.',
    ],
    miyoFocusTip:
      'Listen to the chord as a whole colour first; if unsure, press “Slow / Melodic” to inspect its arpeggio.',
  },
  14: {
    numberLabel: 'Level 14',
    title: 'Cadences & Advanced Harmony',
    subtitle: 'Identify Perfect, Imperfect, Plagal, and Interrupted cadences in full 4-chord progressions',
    topics: ['Perfect (V–I)', 'Imperfect (x–V)', 'Plagal (IV–I)', 'Interrupted (V–vi)'],
    miyoIntroTitle: 'Harmonic Punctuation: Cadences',
    miyoIntroLines: [
      'Cadences are the punctuation marks at the end of musical phrases.',
      'A Perfect Cadence feels like a firm full stop, an Imperfect Cadence pauses like a comma, and a Plagal Cadence gives a gentle “Amen” close.',
      'An Interrupted Cadence sets up a home resolution — then surprises you by landing on the relative minor (vi)!',
    ],
    miyoFocusTip:
      'Focus on the last two chords and the bass line movement — the sense of closure reveals the cadence.',
  },
  15: {
    numberLabel: 'Level 15',
    title: 'Terms, Signs, Ornaments & Orchestra',
    subtitle: 'Grade 1–5 dynamics, articulation, Italian terms, ornaments, orchestral instruments & voice ranges',
    topics: ['Dynamics & Articulation', 'Music Terms (G1–G5)', 'Ornaments (Trill/Turn)', 'Orchestra & Voices'],
    miyoIntroTitle: 'Musical Expression: Reading Dynamics & Articulation',
    miyoIntroLines: [
      'Great musicianship lives in phrasing and nuance! In this level you’ll recognise engraved dynamic and articulation markings directly on the stave.',
      'Spot Staccato dots, Legato slurs, Crescendo & Diminuendo hairpins, sharp Accents, Piano/Forte signs, and Pause (Fermata) signs.',
      'Tap “Hear Example” anytime to see and listen to how each marking sounds on the piano!',
    ],
    miyoFocusTip:
      'Match each visual sign to its musical effect: dots (Staccato), slur (Legato), < (Crescendo), > (Diminuendo/Accent), p/f, and 𝄐 (Pause / Fermata).',
  },
  16: {
    numberLabel: 'Level 16',
    title: 'Bass Clef & Extended Dictation',
    subtitle: 'Notate longer 5–6 note bass melodies directly onto the interactive Bass Clef stave',
    topics: ['Bass Clef Stave', '5–6 Note Phrases', 'Low-Register Ear', 'Playback Comparison'],
    miyoIntroTitle: 'Advanced Writing: Bass Clef Melodic Dictation',
    miyoIntroLines: [
      'Ready to level up your musical dictation? Now you’ll notate longer 5- and 6-note melodies in the rich Bass Clef register!',
      'Anchor yourself on the opening bass pitch, trace steps and leaps carefully, and place each note onto the Bass Clef stave.',
      'Always press “Play My Melody” before checking so your ear verifies every bar.',
    ],
    miyoFocusTip:
      'In Bass Clef, line 4 is F3, line 1 is G2, and the first ledger line above is Middle C (C4). Track melodic contour from the opening pitch.',
  },
  17: {
    numberLabel: 'Level 17',
    title: '4-Voice Multi-Note Hearing',
    subtitle: 'Advanced conservatory ear test: isolate 4 simultaneous pitches (7ths, 6ths, inversions) on the piano',
    topics: ['4-Note Chord Voicings', '7ths & Half-Dim', 'Inner Voice Hearing', 'C4 / A4 Reference'],
    miyoIntroTitle: 'Conservatory Mastery: 4-Voice Ear Training',
    miyoIntroLines: [
      'Welcome to upper-conservatory multi-voice dictation! You’ll unpack 4 simultaneous piano pitches including 7ths, 6ths, and inversions.',
      'Start by locking in the outer voices (lowest bass + highest soprano), then separate the two inner notes by their harmonic colour.',
      'Use “Slow / Melodic” whenever you want to inspect the arpeggio one pitch at a time.',
    ],
    miyoFocusTip:
      'Always secure the bass and top note first — once the outer shell is on the keyboard, the two inner notes snap into focus.',
  },
  18: {
    numberLabel: 'Level 18',
    title: 'Harmonic Progressions',
    subtitle: 'Decode full 4-chord Roman numeral progressions (I–V–vi–IV, ii–V–I–vi, i–VII–VI–V) in all 12 keys',
    topics: ['Major Progressions', 'Minor & Andalusian Bass', 'Roman Numerals', 'All 12 Keys'],
    miyoIntroTitle: 'Conservatory Summit: Harmonic Progressions',
    miyoIntroLines: [
      'Welcome to the pinnacle of MİYO harmony training! You’ll identify complete 4-chord Roman numeral progressions across Major and Minor keys.',
      'Follow the bass line motion and listen for where chords turn bright (Major) or dark (Minor) across all four steps.',
      'For example, i–VII–VI–V walks steadily downward in the bass, while I–vi–ii–V chains two consecutive minor chords into V!',
    ],
    miyoFocusTip:
      'First hear whether the opening tonic is Major or Minor, then trace the bass line direction and major/minor chord qualities step by step.',
  },
};

const EN_INTERVAL_MAP: Record<string, { label: string; shortLabel: string; characterTip: string }> = {
  m2: {
    label: 'Minor 2nd',
    shortLabel: 'm2 (1 st)',
    characterTip: 'Very tight semitone tension with sharp chromatic friction.',
  },
  M2: {
    label: 'Major 2nd',
    shortLabel: 'M2 (2 st)',
    characterTip: 'A natural tone step — the opening interval of a major scale.',
  },
  m3: {
    label: 'Minor 3rd',
    shortLabel: 'm3 (3 st)',
    characterTip: 'Warm, expressive, and gently melancholic minor character.',
  },
  M3: {
    label: 'Major 3rd',
    shortLabel: 'M3 (4 st)',
    characterTip: 'Bright, open, and joyful heart of a major triad.',
  },
  P4: {
    label: 'Perfect 4th',
    shortLabel: 'P4 (5 st)',
    characterTip: 'Clear, upright, and confident — like a ceremonial fanfare.',
  },
  TT: {
    label: 'Tritone',
    shortLabel: 'Aug4 / Dim5 (6 st)',
    characterTip: 'Splits the octave exactly in half with mysterious, restless tension.',
  },
  P5: {
    label: 'Perfect 5th',
    shortLabel: 'P5 (7 st)',
    characterTip: 'Open, balanced, and deeply resonant stability.',
  },
  m6: {
    label: 'Minor 6th',
    shortLabel: 'm6 (8 st)',
    characterTip: 'Romantic, dramatic, and expressive wide minor leap.',
  },
  M6: {
    label: 'Major 6th',
    shortLabel: 'M6 (9 st)',
    characterTip: 'Warm, radiant, and songlike wide interval.',
  },
  m7: {
    label: 'Minor 7th',
    shortLabel: 'm7 (10 st)',
    characterTip: 'Smooth, jazzy pull reminiscent of a dominant 7th chord.',
  },
  M7: {
    label: 'Major 7th',
    shortLabel: 'M7 (11 st)',
    characterTip: 'Crystalline tension hovering just a semitone below the octave.',
  },
  P8: {
    label: 'Octave (P8)',
    shortLabel: 'P8 (12 st)',
    characterTip: 'The exact same pitch class ringing cleanly one octave higher.',
  },
};

const EN_CHORD_MAP: Record<string, { label: string; characterTip: string }> = {
  maj: { label: 'Major', characterTip: 'Bright, balanced, and stable (Major 3rd + Minor 3rd).' },
  min: { label: 'Minor', characterTip: 'Warm, reflective, and expressive (Minor 3rd + Major 3rd).' },
  dim: { label: 'Diminished (Dim)', characterTip: 'Compact, tense, and dramatic with an inner tritone.' },
  aug: { label: 'Augmented (Aug)', characterTip: 'Symmetrical, expanded, and floating dreamlike colour.' },
  maj7: { label: 'Major 7th', characterTip: 'Lush, velvety, and nostalgic evening resonance.' },
  min7: { label: 'Minor 7th', characterTip: 'Smooth, mellow, and flowing minor four-note colour.' },
  dom7: { label: 'Dominant 7th', characterTip: 'Strong harmonic pull between its major 3rd and minor 7th.' },
};

const EN_CADENCE_MAP: Record<string, { label: string; characterTip: string }> = {
  authentic: {
    label: 'Perfect Cadence',
    characterTip: 'Decisive, complete resolution from Dominant (V) home to Tonic (I).',
  },
  half: {
    label: 'Imperfect Cadence',
    characterTip: 'Pauses open-ended on the Dominant (V), leaving the phrase suspended.',
  },
  plagal: {
    label: 'Plagal Cadence',
    characterTip: 'Soft, serene “Amen” closure moving from Subdominant (IV) to Tonic (I).',
  },
  deceptive: {
    label: 'Interrupted Cadence',
    characterTip: 'Builds expectation on V, then surprises by resolving to the relative minor (vi).',
  },
};

const EN_CONSONANCE_MAP: Record<
  string,
  { intervalLabel: string; subclassLabel: string; tip: string }
> = {
  'cd-m3': {
    intervalLabel: 'Minor 3rd',
    subclassLabel: 'Imperfect Consonance',
    tip: 'A Minor 3rd blends smoothly with a warm, restful consonance.',
  },
  'cd-M3': {
    intervalLabel: 'Major 3rd',
    subclassLabel: 'Imperfect Consonance',
    tip: 'A Major 3rd rings with bright, open, stable consonance.',
  },
  'cd-P5': {
    intervalLabel: 'Perfect 5th',
    subclassLabel: 'Perfect Consonance',
    tip: 'A Perfect 5th is acoustically pure, strong, and seamlessly consonant.',
  },
  'cd-m6': {
    intervalLabel: 'Minor 6th',
    subclassLabel: 'Imperfect Consonance',
    tip: 'A Minor 6th sounds lyrical, spacious, and smoothly consonant.',
  },
  'cd-M6': {
    intervalLabel: 'Major 6th',
    subclassLabel: 'Imperfect Consonance',
    tip: 'A Major 6th feels luminous, relaxed, and warmly consonant.',
  },
  'cd-P8': {
    intervalLabel: 'Octave (P8)',
    subclassLabel: 'Perfect Consonance',
    tip: 'An Octave merges the same pitch class into the purest consonance.',
  },
  'cd-m2': {
    intervalLabel: 'Minor 2nd',
    subclassLabel: 'Sharp Dissonance',
    tip: 'A Minor 2nd sits only a semitone apart, creating unmistakable friction.',
  },
  'cd-M2': {
    intervalLabel: 'Major 2nd',
    subclassLabel: 'Mild Dissonance',
    tip: 'A Major 2nd rubs two adjacent notes together, wanting to resolve.',
  },
  'cd-TT': {
    intervalLabel: 'Tritone (Aug 4th / Dim 5th)',
    subclassLabel: 'Tense Dissonance',
    tip: 'The Tritone divides the octave in half with restless, unresolved pull.',
  },
  'cd-m7': {
    intervalLabel: 'Minor 7th',
    subclassLabel: 'Mild Dissonance',
    tip: 'A Minor 7th carries active harmonic tension that wants to move.',
  },
  'cd-M7': {
    intervalLabel: 'Major 7th',
    subclassLabel: 'Sharp Dissonance',
    tip: 'Just a semitone shy of the octave, a Major 7th rings with sharp tension.',
  },
};

const EN_RHYTHM_MAP: Record<
  string,
  { name: string; syllableGuide: string; characterTip: string; groupLabels: string[] }
> = {
  r_basic_44: {
    name: 'Crotchet & Minim Pulse',
    syllableGuide: 'Ta – Ta – Taa',
    characterTip: 'Two steady crotchets followed by a sustained two-beat minim.',
    groupLabels: ['Ta (1)', 'Ta (1)', 'Taa (2)'],
  },
  r_izmir_24: {
    name: 'Quavers & Crotchet (2/4)',
    syllableGuide: 'Ti-ti – Ta',
    characterTip: 'Two even quavers on beat 1, landing on a solid crotchet on beat 2.',
    groupLabels: ['Ti-ti (1)', 'Ta (1)'],
  },
  r_van_izmir_44: {
    name: 'Crotchet & Quaver Balance',
    syllableGuide: 'Ta – Ti-ti – Ta – Ta',
    characterTip: 'Beat 2 splits into two even quavers while beats 1, 3, and 4 hold steady crotchets.',
    groupLabels: ['Ta', 'Ti-ti', 'Ta', 'Ta'],
  },
  r_ankara_24: {
    name: 'Quaver & Two Semiquavers',
    syllableGuide: 'Ti-ti-ka – Ta',
    characterTip: 'Starts with a quaver followed by two quick semiquavers into beat 2.',
    groupLabels: ['Ti-tika (1)', 'Ta (1)'],
  },
  r_karaman_24: {
    name: 'Two Semiquavers & Quaver',
    syllableGuide: 'Ti-ka-ti – Ta',
    characterTip: 'Opens with two quick semiquavers settling onto a quaver on the off-beat.',
    groupLabels: ['Tika-ti (1)', 'Ta (1)'],
  },
  r_gelibolu_44: {
    name: 'Four-Semiquaver Run',
    syllableGuide: 'Ta – Ti-ka-ti-ka – Ta – Ta',
    characterTip: 'Beat 2 divides cleanly into four even semiquavers for a crisp run.',
    groupLabels: ['Ta', 'Ti-ka-ti-ka', 'Ta', 'Ta'],
  },
  r_dotted_44: {
    name: 'Dotted Crotchet Figure',
    syllableGuide: 'Taa-a – ti – Ta – Ta',
    characterTip: 'Hold beat 1 for 1.5 beats, then catch the off-beat quaver on the “and” of 2.',
    groupLabels: ['Taa-a (1.5)', 'ti (0.5)', 'Ta', 'Ta'],
  },
  r_syncopation_44: {
    name: 'Syncopated Rhythm',
    syllableGuide: 'Ti – Taa – ti – Ta – Ta',
    characterTip: 'The second attack anticipates beat 2 on the weak half-beat, creating syncopation.',
    groupLabels: ['Ti', 'Taa', 'ti', 'Ta', 'Ta'],
  },
  r_waltz_34: {
    name: '3/4 Waltz Rhythm',
    syllableGuide: 'One – Two – Three-and',
    characterTip: 'In triple time, beat 3 splits into two quavers leading smoothly into the next bar.',
    groupLabels: ['One', 'Two', 'Three-and'],
  },
  r_rest_44: {
    name: 'Crotchet Rest on Beat 2',
    syllableGuide: 'Ta – (Rest) – Ti-ti – Ta',
    characterTip: 'Stay silent across beat 2 (crotchet rest), then enter cleanly with quavers on beat 3.',
    groupLabels: ['Ta', '(Rest)', 'Ti-ti', 'Ta'],
  },
};

export function getLevelDefinitions(lang: Language = getLanguage()): LevelDefinition[] {
  if (lang === 'tr') return LEVEL_DEFINITIONS;
  return LEVEL_DEFINITIONS.map((lvl) => ({
    ...lvl,
    ...EN_LEVEL_OVERRIDES[lvl.id],
  }));
}

export function getIntervalLibrary(lang: Language = getLanguage()): IntervalSpec[] {
  if (lang === 'tr') return INTERVAL_LIBRARY;
  return INTERVAL_LIBRARY.map((item) => ({
    ...item,
    ...(EN_INTERVAL_MAP[item.id] ?? {}),
  }));
}

export function getChordLibrary(lang: Language = getLanguage()): ChordSpec[] {
  if (lang === 'tr') return CHORD_LIBRARY;
  return CHORD_LIBRARY.map((item) => ({
    ...item,
    ...(EN_CHORD_MAP[item.id] ?? {}),
  }));
}

export function getCadenceLibrary(lang: Language = getLanguage()): CadenceSpec[] {
  if (lang === 'tr') return CADENCE_LIBRARY;
  return CADENCE_LIBRARY.map((item) => ({
    ...item,
    ...(EN_CADENCE_MAP[item.id] ?? {}),
  }));
}

export function getConsonanceDissonanceLibrary(
  lang: Language = getLanguage()
): ConsonanceDissonanceSpec[] {
  if (lang === 'tr') return CONSONANCE_DISSONANCE_LIBRARY;
  return CONSONANCE_DISSONANCE_LIBRARY.map((item) => ({
    ...item,
    ...(EN_CONSONANCE_MAP[item.id] ?? {}),
  }));
}

export function getRhythmLibrary(lang: Language = getLanguage()): RhythmPatternData[] {
  if (lang === 'tr') return RHYTHM_LIBRARY;
  return RHYTHM_LIBRARY.map((item) => {
    const en = EN_RHYTHM_MAP[item.id];
    if (!en) return item;
    return {
      ...item,
      name: en.name,
      syllableGuide: en.syllableGuide,
      characterTip: en.characterTip,
      notationGroups: item.notationGroups?.map((g, idx) => ({
        ...g,
        breakdownLabel: en.groupLabels[idx] ?? g.breakdownLabel,
      })),
    };
  });
}

function isNoSharpLetter(baseName: string): boolean {
  return baseName === 'Mi' || baseName === 'Si' || baseName === 'E' || baseName === 'B';
}

function isNoFlatLetter(baseName: string): boolean {
  return baseName === 'Do' || baseName === 'Fa' || baseName === 'C' || baseName === 'F';
}

export class CurriculumRepository {
  private lastTimeSignatureId: string | null = null;
  private lastRhythmPatternId: string | null = null;
  private lastConsonanceSpecId: string | null = null;
  private consonanceDeck: Array<'consonant' | 'dissonant'> = [];

  public getLevels(lang: Language = getLanguage()): LevelDefinition[] {
    return getLevelDefinitions(lang);
  }

  public getLevel(levelId: LevelId, lang: Language = getLanguage()): LevelDefinition {
    const list = getLevelDefinitions(lang);
    return list.find((l) => l.id === levelId) ?? list[0];
  }

  public generateQuestion(
    levelId: LevelId,
    questionIndex = 0,
    previousAnswerId?: string,
    lang: Language = getLanguage()
  ): EarQuestion {
    // Weave authentic ABRSM Grade 1–5 theory sample-paper questions into every third turn on theory-aligned levels
    if (questionIndex % 3 === 2) {
      const abrsmQuestion = generateAbrsmTheoryQuestion(levelId, lang);
      if (abrsmQuestion) return abrsmQuestion;
    }

    switch (levelId) {
      case 1:
        return this.generateNoteReadingQuestion(previousAnswerId, lang);
      case 2:
        // Interleave easy-to-complex Time Signature reading (2/4, 3/4, 4/4) with live Rhythm Repetition
        return questionIndex % 2 === 0
          ? this.generateTimeSignatureQuestion(questionIndex, lang)
          : this.generateRhythmQuestion(previousAnswerId, lang);
      case 3:
        return this.generateConsonanceDissonanceQuestion(questionIndex, lang);
      case 4:
        return this.generateIntervalQuestion(4, 1, questionIndex, previousAnswerId, lang);
      case 5:
        return this.generateIntervalQuestion(5, 2, questionIndex, previousAnswerId, lang);
      case 6:
        return this.generateIntervalQuestion(6, 3, questionIndex, previousAnswerId, lang);
      case 7:
        return generateKeySignatureQuestion(questionIndex, previousAnswerId, lang);
      case 8:
        return generateScaleQuestion(previousAnswerId, lang);
      case 9:
        return generateModeQuestion(previousAnswerId, lang);
      case 10:
        return this.generateMultiNoteQuestion(questionIndex, lang);
      case 11:
        return this.generateDictationQuestion(questionIndex, lang);
      case 12:
        return this.generateMultiClefQuestion(questionIndex, previousAnswerId, lang);
      case 13:
        return this.generateChordQuestion(previousAnswerId, lang);
      case 14:
        return this.generateCadenceQuestion(previousAnswerId, lang);
      case 15:
        return generateDynamicsArticulationQuestion(questionIndex, previousAnswerId, lang);
      case 16:
        return generateBassDictationQuestion(questionIndex, lang);
      case 17:
        return generateFourNoteQuestion(lang);
      case 18:
        return generateProgressionQuestion(previousAnswerId, lang);
    }
  }

  private generateNoteReadingQuestion(previousAnswerId?: string, lang: Language = getLanguage()): EarQuestion {
    const en = lang === 'en';
    const clef: ClefType = Math.random() < 0.5 ? 'treble' : 'bass';

    const buildCandidate = (): SpelledStaffNote => {
      const step = randomInt(-4, 12);
      const plain = buildSpelledStaffNote(clef, step, null, lang);
      const letter = plain.solfege;

      const roll = Math.random();
      let accidental: StaffAccidental = null;
      if (roll < 0.25) {
        accidental = !isNoSharpLetter(letter) ? 'sharp' : null;
      } else if (roll < 0.5) {
        accidental = !isNoFlatLetter(letter) ? 'flat' : null;
      } else if (roll < 0.57) {
        accidental = 'natural';
      }

      return buildSpelledStaffNote(clef, step, accidental, lang);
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
      if (note.accidental === 'sharp') return en ? 'Sharp' : 'Diyez';
      if (note.accidental === 'flat') return en ? 'Flat' : 'Bemol';
      return en ? 'Natural' : 'Doğal';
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
      if (altAcc === 'sharp' && isNoSharpLetter(baseLetter)) continue;
      if (altAcc === 'flat' && isNoFlatLetter(baseLetter)) continue;
      addDistractor(buildSpelledStaffNote(clef, target.diatonicStep, altAcc, lang));
      if (distractorMap.size >= 1) break;
    }

    const oppositeClef: ClefType = clef === 'treble' ? 'bass' : 'treble';
    const oppPlain = buildSpelledStaffNote(oppositeClef, target.diatonicStep, null, lang);
    const oppAcc =
      distractorAcc === 'sharp' && isNoSharpLetter(oppPlain.solfege)
        ? null
        : distractorAcc === 'flat' && isNoFlatLetter(oppPlain.solfege)
          ? null
          : distractorAcc;
    addDistractor(buildSpelledStaffNote(oppositeClef, target.diatonicStep, oppAcc, lang));

    const stepOffsets = [-2, -1, 1, 2, 3, -3].sort(() => Math.random() - 0.5);
    for (const off of stepOffsets) {
      if (distractorMap.size >= 3) break;
      const nextStep = Math.max(-4, Math.min(12, target.diatonicStep + off));
      const baseNote = buildSpelledStaffNote(clef, nextStep, null, lang);
      const validAcc =
        distractorAcc === 'sharp' && isNoSharpLetter(baseNote.solfege)
          ? null
          : distractorAcc === 'flat' && isNoFlatLetter(baseNote.solfege)
            ? null
            : distractorAcc;
      addDistractor(buildSpelledStaffNote(clef, nextStep, validAcc, lang));
    }

    while (distractorMap.size < 3) {
      const fallbackStep = randomInt(-4, 12);
      addDistractor(buildSpelledStaffNote(clef, fallbackStep, null, lang));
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

    const clefTitle = getClefDisplayName(clef, lang);
    const ledgerNote =
      target.diatonicStep <= -2
        ? en
          ? 'Lower Ledger'
          : 'Alt Ek Çizgi'
        : target.diatonicStep >= 10
          ? en
            ? 'Upper Ledger'
            : 'Üst Ek Çizgi'
          : en
            ? 'Inside Stave'
            : 'Dizek İçi';
    const accLabel =
      target.accidental === 'sharp'
        ? en
          ? 'Sharp (♯)'
          : 'Diyez (♯)'
        : target.accidental === 'flat'
          ? en
            ? 'Flat (♭)'
            : 'Bemol (♭)'
          : target.accidental === 'natural'
            ? en
              ? 'Natural (♮)'
              : 'Natürel (♮)'
            : en
              ? 'Natural'
              : 'Doğal';
    const anchorTip = en
      ? clef === 'treble'
        ? 'In Treble Clef, line 2 is G and the first ledger line below is Middle C.'
        : 'In Bass Clef, line 4 between the dots is F and the first ledger line above is Middle C.'
      : clef === 'treble'
        ? 'Sol Anahtarı’nda 2. çizgi Sol, ilk alt ek çizgi ise Orta Do’dur.'
        : 'Fa Anahtarı’nda iki noktanın arasındaki 4. çizgi Fa, ilk üst ek çizgi ise Orta Do’dur.';

    return {
      id: `q-l1-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 1,
      kind: 'note_reading',
      category: 'note_reading',
      prompt: en
        ? 'Choose the correct note name on the stave (A, B, C, D)'
        : 'Dizekteki notanın doğru adını seç (A, B, C, D)',
      notes: [target.midi],
      clef,
      spelledNote: target,
      defaultPlayback: 'melodic',
      options,
      correctOptionId: targetKey,
      answerTitle: target.solfege,
      theoryDetail: `${clefTitle} · ${accLabel} · ${ledgerNote}`,
      miyoHintText: en
        ? `This note was ${target.solfege} in ${clefTitle} (${ledgerNote}). ${anchorTip}`
        : `Bu nota ${clefTitle} üzerinde ${target.solfege} idi (${ledgerNote}). ${anchorTip}`,
      rootLabel: target.solfege,
      presentationBadge: `${clefTitle} · ${ledgerNote}`,
    };
  }

  private generateMultiClefQuestion(
    questionIndex = 0,
    previousAnswerId?: string,
    lang: Language = getLanguage()
  ): EarQuestion {
    const en = lang === 'en';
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
      }> = en
        ? [
            {
              clef: 'treble',
              id: 'clef-treble',
              label: 'Treble Clef',
              sublabel: 'G Clef',
              anchorMidi: 67,
              anchorRule: 'Its spiral curls around the 2nd line (G4).',
            },
            {
              clef: 'alto',
              id: 'clef-alto',
              label: 'Alto Clef',
              sublabel: 'Viola · C Clef',
              anchorMidi: 60,
              anchorRule: 'Its centre notch points to the 3rd line (Middle C).',
            },
            {
              clef: 'tenor',
              id: 'clef-tenor',
              label: 'Tenor Clef',
              sublabel: 'Cello / Bassoon · C Clef',
              anchorMidi: 60,
              anchorRule: 'Its centre notch points to the 4th line (Middle C).',
            },
            {
              clef: 'bass',
              id: 'clef-bass',
              label: 'Bass Clef',
              sublabel: 'F Clef',
              anchorMidi: 53,
              anchorRule: 'Its two dots straddle the 4th line (F3).',
            },
          ]
        : [
            {
              clef: 'treble',
              id: 'clef-treble',
              label: 'Sol Anahtarı',
              sublabel: 'G Anahtarı',
              anchorMidi: 67,
              anchorRule: 'Kıvrımı 2. çizgiyi (Sol4) sarar.',
            },
            {
              clef: 'alto',
              id: 'clef-alto',
              label: 'Alto Do Anahtarı',
              sublabel: 'Viyola · C Anahtarı',
              anchorMidi: 60,
              anchorRule: 'Orta girintisi 3. çizgiyi (Orta Do) gösterir.',
            },
            {
              clef: 'tenor',
              id: 'clef-tenor',
              label: 'Tenor Do Anahtarı',
              sublabel: 'Viyolonsel / Fagot · C Anahtarı',
              anchorMidi: 60,
              anchorRule: 'Orta girintisi 4. çizgiyi (Orta Do) gösterir.',
            },
            {
              clef: 'bass',
              id: 'clef-bass',
              label: 'Fa Anahtarı',
              sublabel: 'F Anahtarı',
              anchorMidi: 53,
              anchorRule: 'İki noktası 4. çizgiyi (Fa3) ortalar.',
            },
          ];

      const filteredSpecs = previousAnswerId
        ? clefSpecs.filter((s) => s.id !== previousAnswerId)
        : clefSpecs;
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
        id: `q-l12-clef-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        levelId: 12,
        kind: 'note_reading',
        category: 'multi_clef_reading',
        prompt: en
          ? 'Identify the musical clef shown on the stave (A, B, C, D)'
          : 'Dizekteki müzik anahtarını tanı ve seç (A, B, C, D)',
        notes: [],
        clef: spec.clef,
        hideClefLabel: true,
        referenceMidi: spec.anchorMidi,
        defaultPlayback: 'melodic',
        options,
        correctOptionId: spec.id,
        answerTitle: spec.label,
        theoryDetail: `${spec.label} · ${spec.anchorRule}`,
        miyoHintText: en
          ? `This symbol is the ${spec.label}. ${spec.anchorRule}`
          : `Bu işaret ${spec.label} idi. ${spec.anchorRule}`,
        rootLabel: spec.label,
        presentationBadge: en ? 'Clef Recognition · 4 Clefs' : 'Anahtar Tanıma · 4 Anahtar',
      };
    }

    const clefPool: ClefType[] = ['alto', 'alto', 'tenor', 'tenor', 'treble', 'bass'];
    const clef: ClefType = pickRandom(clefPool);
    const minStep = clef === 'alto' || clef === 'tenor' ? -2 : -4;
    const maxStep = clef === 'alto' || clef === 'tenor' ? 10 : 12;

    const buildCandidate = (): SpelledStaffNote => {
      const step = randomInt(minStep, maxStep);
      const plain = buildSpelledStaffNote(clef, step, null, lang);
      const letter = plain.solfege;
      const roll = Math.random();
      let accidental: StaffAccidental = null;
      if (roll < 0.22) {
        accidental = !isNoSharpLetter(letter) ? 'sharp' : null;
      } else if (roll < 0.44) {
        accidental = !isNoFlatLetter(letter) ? 'flat' : null;
      } else if (roll < 0.5) {
        accidental = 'natural';
      }
      return buildSpelledStaffNote(clef, step, accidental, lang);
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
      if (note.accidental === 'sharp') return en ? 'Sharp' : 'Diyez';
      if (note.accidental === 'flat') return en ? 'Flat' : 'Bemol';
      return en ? 'Natural' : 'Doğal';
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

    const otherClefs = allClefs
      .filter((c) => c !== clef)
      .sort(() => Math.random() - 0.5);
    for (const trapClef of otherClefs) {
      const trapPlain = buildSpelledStaffNote(trapClef, target.diatonicStep, null, lang);
      const trapAcc =
        distractorAcc === 'sharp' && isNoSharpLetter(trapPlain.solfege)
          ? null
          : distractorAcc === 'flat' && isNoFlatLetter(trapPlain.solfege)
            ? null
            : distractorAcc;
      addDistractor(buildSpelledStaffNote(trapClef, target.diatonicStep, trapAcc, lang));
      if (distractorMap.size >= 2) break;
    }

    const stepOffsets = [-1, 1, -2, 2, 3, -3].sort(() => Math.random() - 0.5);
    for (const off of stepOffsets) {
      if (distractorMap.size >= 3) break;
      const nextStep = Math.max(minStep, Math.min(maxStep, target.diatonicStep + off));
      const baseNote = buildSpelledStaffNote(clef, nextStep, null, lang);
      const validAcc =
        distractorAcc === 'sharp' && isNoSharpLetter(baseNote.solfege)
          ? null
          : distractorAcc === 'flat' && isNoFlatLetter(baseNote.solfege)
            ? null
            : distractorAcc;
      addDistractor(buildSpelledStaffNote(clef, nextStep, validAcc, lang));
    }

    while (distractorMap.size < 3) {
      addDistractor(buildSpelledStaffNote(clef, randomInt(minStep, maxStep), null, lang));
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

    const clefTitle = getClefDisplayName(clef, lang);
    const ledgerNote =
      target.diatonicStep <= -2
        ? en
          ? 'Lower Ledger'
          : 'Alt Ek Çizgi'
        : target.diatonicStep >= 10
          ? en
            ? 'Upper Ledger'
            : 'Üst Ek Çizgi'
          : en
            ? 'Inside Stave'
            : 'Dizek İçi';
    const accLabel =
      target.accidental === 'sharp'
        ? en
          ? 'Sharp (♯)'
          : 'Diyez (♯)'
        : target.accidental === 'flat'
          ? en
            ? 'Flat (♭)'
            : 'Bemol (♭)'
          : target.accidental === 'natural'
            ? en
              ? 'Natural (♮)'
              : 'Natürel (♮)'
            : en
              ? 'Natural'
              : 'Doğal';
    const anchorTip = en
      ? clef === 'treble'
        ? 'In Treble Clef, line 2 is G4.'
        : clef === 'alto'
          ? 'In Alto Clef, line 3 is Middle C (C4).'
          : clef === 'tenor'
            ? 'In Tenor Clef, line 4 is Middle C (C4).'
            : 'In Bass Clef, line 4 is F3.'
      : clef === 'treble'
        ? 'Sol Anahtarı’nda 2. çizgi Sol4’tür.'
        : clef === 'alto'
          ? 'Alto Do Anahtarı’nda 3. çizgi Orta Do (Do4)’dur.'
          : clef === 'tenor'
            ? 'Tenor Do Anahtarı’nda 4. çizgi Orta Do (Do4)’dur.'
            : 'Fa Anahtarı’nda 4. çizgi Fa3’tür.';

    return {
      id: `q-l12-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 12,
      kind: 'note_reading',
      category: 'multi_clef_reading',
      prompt: en
        ? `Read the note in ${clefTitle} (A, B, C, D)`
        : `${clefTitle} üzerindeki notayı oku (A, B, C, D)`,
      notes: [target.midi],
      clef,
      spelledNote: target,
      defaultPlayback: 'melodic',
      options,
      correctOptionId: targetKey,
      answerTitle: target.solfege,
      theoryDetail: `${clefTitle} · ${accLabel} · ${ledgerNote}`,
      miyoHintText: en
        ? `This note was ${target.solfege} in ${clefTitle} (${ledgerNote}). ${anchorTip}`
        : `Bu nota ${clefTitle} üzerinde ${target.solfege} idi (${ledgerNote}). ${anchorTip}`,
      rootLabel: target.solfege,
      presentationBadge: `${clefTitle} · ${ledgerNote}`,
    };
  }

  private generateConsonanceDissonanceQuestion(
    questionIndex = 0,
    lang: Language = getLanguage()
  ): EarQuestion {
    const en = lang === 'en';
    if (questionIndex === 0 || this.consonanceDeck.length === 0) {
      this.consonanceDeck = buildMixedConsonanceDeck();
    }
    const targetQuality =
      this.consonanceDeck.shift() ?? (Math.random() < 0.5 ? 'consonant' : 'dissonant');

    const lib = getConsonanceDissonanceLibrary(lang);
    const qualityPool = lib.filter((item) => item.quality === targetQuality);
    const filtered = this.lastConsonanceSpecId
      ? qualityPool.filter((item) => item.id !== this.lastConsonanceSpecId)
      : qualityPool;
    const spec = pickRandom(filtered.length > 0 ? filtered : qualityPool);
    this.lastConsonanceSpecId = spec.id;

    const maxRoot = Math.min(69, 79 - spec.semitones);
    const rootMidi = randomInt(60, Math.max(60, maxRoot));
    const upperMidi = rootMidi + spec.semitones;
    const notes = [rootMidi, upperMidi];

    const options: AnswerOption[] = en
      ? [
          {
            id: 'consonant',
            label: 'Consonance',
            sublabel: 'Smooth, blended, and restful ring',
            letter: 'A',
          },
          {
            id: 'dissonant',
            label: 'Dissonance',
            sublabel: 'Tense, vibrant, wanting to resolve',
            letter: 'B',
          },
        ]
      : [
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

    const notePair = `${midiToSolfege(rootMidi, true, lang)} – ${midiToSolfege(upperMidi, true, lang)}`;
    const qualityTitle =
      spec.quality === 'consonant'
        ? en
          ? 'Consonance'
          : 'Konsonans (Uyumlu)'
        : en
          ? 'Dissonance'
          : 'Disonans (Uyumsuz)';

    return {
      id: `q-l3-cd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 3,
      kind: 'consonance_dissonance',
      category: 'consonance_dissonance',
      prompt: en
        ? 'Are these two notes Consonant or Dissonant?'
        : 'Dizekteki bu iki ses Konsonans mı, Disonans mı?',
      notes,
      clef: 'treble',
      defaultPlayback: 'harmonic',
      options,
      correctOptionId: spec.quality,
      answerTitle: `${qualityTitle} · ${spec.intervalLabel}`,
      theoryDetail: `${notePair} · ${spec.intervalLabel} (${spec.semitones} ${en ? 'st' : 'yt'}) · ${spec.subclassLabel}`,
      miyoHintText: en
        ? `${notePair} forms a ${spec.intervalLabel}, which is ${qualityTitle}. ${spec.tip}`
        : `${notePair} bir ${spec.intervalLabel} aralığıdır ve ${qualityTitle} sayılır. ${spec.tip}`,
      rootLabel: midiToSolfege(rootMidi, true, lang),
      presentationBadge: en ? 'Treble Clef · Harmonic Dyad' : 'Sol Anahtarı · Armonik İki Ses',
    };
  }

  private buildSpelledIntervalPair(
    clef: 'treble' | 'bass',
    intervalId: string,
    semitones: number,
    lang: Language
  ): [SpelledStaffNote, SpelledStaffNote] {
    const diatonicOffsetMap: Record<string, number> = {
      m2: 1,
      M2: 1,
      m3: 2,
      M3: 2,
      P4: 3,
      TT: 3, // Spelled as Augmented 4th (matching primary label "Artık 4'lü (Triton)")
      P5: 4,
      m6: 5,
      M6: 5,
      m7: 6,
      M7: 6,
      P8: 7,
    };
    const diatonicOffset = diatonicOffsetMap[intervalId] ?? 2;
    const minLowerStep = -2;
    const maxLowerStep = Math.max(1, 10 - diatonicOffset);

    const candidates: Array<[SpelledStaffNote, SpelledStaffNote]> = [];
    const rootAccidentals: StaffAccidental[] = [null, 'flat', 'sharp'];

    for (let lowerStep = minLowerStep; lowerStep <= maxLowerStep; lowerStep++) {
      for (const lowerAcc of rootAccidentals) {
        const lowerPlain = buildSpelledStaffNote(clef, lowerStep, null, lang);
        if (lowerAcc === 'sharp' && isNoSharpLetter(lowerPlain.solfege)) continue;
        if (lowerAcc === 'flat' && isNoFlatLetter(lowerPlain.solfege)) continue;

        const lower = buildSpelledStaffNote(clef, lowerStep, lowerAcc, lang);
        const upperStep = lowerStep + diatonicOffset;
        const upperNatural = buildSpelledStaffNote(clef, upperStep, null, lang);
        const delta = lower.midi + semitones - upperNatural.midi;

        if (delta !== -1 && delta !== 0 && delta !== 1) continue;
        const upperAcc: StaffAccidental = delta === 1 ? 'sharp' : delta === -1 ? 'flat' : null;
        if (upperAcc === 'sharp' && isNoSharpLetter(upperNatural.solfege)) continue;
        if (upperAcc === 'flat' && isNoFlatLetter(upperNatural.solfege)) continue;
        // Avoid awkward mixed sharp + flat on the same interval
        if ((lowerAcc === 'sharp' && upperAcc === 'flat') || (lowerAcc === 'flat' && upperAcc === 'sharp')) {
          continue;
        }

        const upper = buildSpelledStaffNote(clef, upperStep, upperAcc, lang);
        candidates.push([lower, upper]);
      }
    }

    if (candidates.length > 0) {
      return pickRandom(candidates);
    }

    // Guaranteed fallback from C
    const fallbackLower = buildSpelledStaffNote(clef, clef === 'treble' ? -2 : 3, null, lang);
    const fallbackUpper = buildSpelledStaffNote(
      clef,
      (clef === 'treble' ? -2 : 3) + diatonicOffset,
      null,
      lang
    );
    return [fallbackLower, fallbackUpper];
  }

  private generateIntervalQuestion(
    levelId: 4 | 5 | 6,
    intervalTier: 1 | 2 | 3,
    questionIndex = 0,
    previousAnswerId?: string,
    lang: Language = getLanguage()
  ): EarQuestion {
    const en = lang === 'en';
    const intervalLib = getIntervalLibrary(lang);
    const optionPool =
      intervalTier === 2
        ? intervalLib.filter((i) => i.level === 1 || i.level === 2)
        : intervalLib.filter((i) => i.level === intervalTier);

    let samplingPool = optionPool;
    if (intervalTier === 2) {
      const focusPool = intervalLib.filter((i) => i.level === 2);
      const reviewPool = intervalLib.filter((i) => i.level === 1);
      samplingPool = Math.random() < 0.68 ? focusPool : reviewPool;
    }

    const filtered = previousAnswerId
      ? samplingPool.filter((i) => i.id !== previousAnswerId)
      : samplingPool;
    const spec = pickRandom(filtered.length > 0 ? filtered : samplingPool);

    const options: AnswerOption[] = optionPool.map((item) => ({
      id: item.id,
      label: item.label,
      sublabel: item.shortLabel,
    }));

    const category =
      intervalTier === 1
        ? 'basic_intervals'
        : intervalTier === 2
          ? 'perfect_intervals'
          : 'wide_intervals';

    // Interleave visual stave-reading intervals (questionIndex % 3 === 1) with ear intervals (% 3 === 0) and theory (% 3 === 2)
    const isVisualStaveInterval = questionIndex % 3 === 1;

    if (isVisualStaveInterval) {
      const clef: 'treble' | 'bass' = Math.random() < 0.58 ? 'treble' : 'bass';
      const [lowerSpelled, upperSpelled] = this.buildSpelledIntervalPair(
        clef,
        spec.id,
        spec.semitones,
        lang
      );
      const isHarmonicDisplay = Math.random() < 0.48;
      const defaultPlayback: PlaybackStyle = isHarmonicDisplay ? 'harmonic' : 'melodic';
      const spelledNotes = [lowerSpelled, upperSpelled];
      const notes = [lowerSpelled.midi, upperSpelled.midi];
      const clefTitle = getClefDisplayName(clef, lang);
      const layoutLabel = isHarmonicDisplay
        ? en
          ? 'Harmonic Stave'
          : 'Armonik Dizek'
        : en
          ? 'Melodic Stave'
          : 'Melodik Dizek';
      const presentationBadge = `${clefTitle} · ${layoutLabel}`;
      const noteNames = `${lowerSpelled.fullName} – ${upperSpelled.fullName}`;

      return {
        id: `q-l${levelId}-vis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        levelId,
        kind: 'interval',
        category,
        visualOnly: true,
        clef,
        spelledNotes,
        prompt: en
          ? 'Identify the interval shown on the stave'
          : 'Dizekte gösterilen aralığı seç',
        notes,
        defaultPlayback,
        options,
        correctOptionId: spec.id,
        answerTitle: spec.label,
        theoryDetail: en
          ? `${noteNames} · ${spec.semitones} ${spec.semitones === 1 ? 'semitone' : 'semitones'} · ${presentationBadge}`
          : `${noteNames} · ${spec.semitones} yarım ton · ${presentationBadge}`,
        miyoHintText: en
          ? `On the stave, ${noteNames} spans ${spec.semitones} ${spec.semitones === 1 ? 'semitone' : 'semitones'} — a ${spec.label}. ${spec.characterTip}`
          : `Dizekteki ${noteNames} notaları arasında ${spec.semitones} yarım ton vardır: ${spec.label}. ${spec.characterTip}`,
        rootLabel: lowerSpelled.fullName,
        presentationBadge,
      };
    }

    const [lowerSpelled, upperSpelled] = this.buildSpelledIntervalPair(
      'treble',
      spec.id,
      spec.semitones,
      lang
    );

    const modeRoll = Math.random();
    let defaultPlayback: PlaybackStyle = 'melodic';
    let spelledNotes = [lowerSpelled, upperSpelled];
    let notes = [lowerSpelled.midi, upperSpelled.midi];
    let presentationBadge = en ? 'Melodic Ascending' : 'Melodik Çıkıcı';

    if (modeRoll < 0.42) {
      defaultPlayback = 'melodic';
      spelledNotes = [lowerSpelled, upperSpelled];
      notes = [lowerSpelled.midi, upperSpelled.midi];
      presentationBadge = en ? 'Melodic Ascending' : 'Melodik Çıkıcı';
    } else if (modeRoll < 0.65) {
      defaultPlayback = 'melodic';
      spelledNotes = [upperSpelled, lowerSpelled];
      notes = [upperSpelled.midi, lowerSpelled.midi];
      presentationBadge = en ? 'Melodic Descending' : 'Melodik İnici';
    } else {
      defaultPlayback = 'harmonic';
      spelledNotes = [lowerSpelled, upperSpelled];
      notes = [lowerSpelled.midi, upperSpelled.midi];
      presentationBadge = en ? 'Harmonic (Simultaneous)' : 'Armonik (Aynı Anda)';
    }

    const noteNames = `${spelledNotes[0].fullName} – ${spelledNotes[1].fullName}`;

    return {
      id: `q-l${levelId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId,
      kind: 'interval',
      category,
      clef: 'treble',
      spelledNotes,
      prompt: en ? 'Identify the interval you hear' : 'Duyduğun aralığı seç',
      notes,
      defaultPlayback,
      options,
      correctOptionId: spec.id,
      answerTitle: spec.label,
      theoryDetail: en
        ? `${noteNames} · ${spec.semitones} ${spec.semitones === 1 ? 'semitone' : 'semitones'} · ${presentationBadge}`
        : `${noteNames} · ${spec.semitones} yarım ton · ${presentationBadge}`,
      miyoHintText: en
        ? `That interval was a ${spec.label} (${noteNames}). ${spec.characterTip}`
        : `Bu aralık ${spec.label} idi (${noteNames}). ${spec.characterTip}`,
      rootLabel: lowerSpelled.fullName,
      presentationBadge,
    };
  }

  private generateMultiNoteQuestion(questionIndex: number, lang: Language = getLanguage()): EarQuestion {
    const en = lang === 'en';
    const isThreeNote = questionIndex >= 5 || (questionIndex >= 2 && questionIndex % 2 === 1);
    const targetNoteCount = isThreeNote ? 3 : 2;

    let notes: number[] = [];

    if (targetNoteCount === 2) {
      const rootMidi = randomInt(60, 71);
      const allowedSpans = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
      const span = pickRandom(allowedSpans);
      notes = [rootMidi, rootMidi + span];
    } else {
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
      if (notes[notes.length - 1] > 84) {
        notes = notes.map((n) => n - 12);
      }
    }

    notes.sort((a, b) => a - b);
    const solfegeList = notes.map((n) => midiToSolfege(n, true, lang)).join(' – ');
    const lowNote = midiToSolfege(notes[0], true, lang);
    const highNote = midiToSolfege(notes[notes.length - 1], true, lang);

    return {
      id: `q-l10-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 10,
      kind: 'multi_note',
      category: 'multi_note',
      prompt: en
        ? `Find all ${targetNoteCount} simultaneous notes on the piano`
        : `Aynı anda basılan ${targetNoteCount} sesi piyano tuşlarından bul`,
      notes,
      defaultPlayback: 'harmonic',
      targetNoteCount,
      referenceMidi: 60,
      answerTitle: solfegeList,
      theoryDetail: en
        ? `${targetNoteCount}-note chord · Bass: ${lowNote} · Top: ${highNote}`
        : `${targetNoteCount} sesli yapı · Bas: ${lowNote} · Tiz: ${highNote}`,
      miyoHintText: en
        ? `The correct notes were ${solfegeList}. Listen for the lowest pitch (${lowNote}) first, then pick out the upper tones.`
        : `Doğru sesler ${solfegeList}. Önce en pes ses ${lowNote}'i, sonra üst sesleri tek tek dinle.`,
      rootLabel: lowNote,
      presentationBadge: en
        ? targetNoteCount === 2
          ? '2-Note Dyad'
          : '3-Note Conservatory Chord'
        : targetNoteCount === 2
          ? 'İki Ses (Çift Ses)'
          : 'Üç Ses (Konservatuvar)',
    };
  }

  private generateChordQuestion(previousAnswerId?: string, lang: Language = getLanguage()): EarQuestion {
    const en = lang === 'en';
    const chordLib = getChordLibrary(lang);
    const filtered = previousAnswerId
      ? chordLib.filter((c) => c.id !== previousAnswerId)
      : chordLib;
    const spec = pickRandom(filtered.length > 0 ? filtered : chordLib);

    const rootMidi = randomInt(56, 67);
    const inversionIndex = pickRandom([0, 0, 1, 2]);
    const inversionLabels = en
      ? ['Root Position', '1st Inversion', '2nd Inversion']
      : ['Kök Durum', '1. Çevrim', '2. Çevrim'];

    const notes = spec.intervals.map((iv) => rootMidi + iv);
    for (let i = 0; i < inversionIndex; i++) {
      const lowest = notes.shift();
      if (lowest !== undefined) {
        notes.push(lowest + 12);
      }
    }
    notes.sort((a, b) => a - b);

    while (notes[notes.length - 1] > 81) {
      for (let i = 0; i < notes.length; i++) notes[i] -= 12;
    }
    while (notes[0] < 57) {
      for (let i = 0; i < notes.length; i++) notes[i] += 12;
    }

    const options: AnswerOption[] = chordLib.map((c) => ({
      id: c.id,
      label: c.label,
      sublabel: c.shortLabel,
    }));

    const solfegeNotes = notes.map((n) => midiToSolfege(n, false, lang)).join(' – ');
    const invLabel = inversionLabels[inversionIndex];
    const rootName = midiToSolfege(rootMidi, false, lang);

    return {
      id: `q-l13-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 13,
      kind: 'chord',
      category: 'chords',
      prompt: en ? 'Identify the chord quality you hear' : 'Duyduğun akorun türünü seç',
      notes,
      defaultPlayback: 'harmonic',
      options,
      correctOptionId: spec.id,
      answerTitle: `${rootName} ${spec.label}`,
      theoryDetail: en
        ? `${invLabel} · Notes: ${solfegeNotes}`
        : `${invLabel} · Sesler: ${solfegeNotes}`,
      miyoHintText: en
        ? `This chord was ${rootName} ${spec.label} (${invLabel}). ${spec.characterTip}`
        : `Bu akor ${rootName} ${spec.label} (${invLabel}) idi. ${spec.characterTip}`,
      rootLabel: rootName,
      presentationBadge: invLabel,
    };
  }

  private generateCadenceQuestion(previousAnswerId?: string, lang: Language = getLanguage()): EarQuestion {
    const en = lang === 'en';
    const cadenceLib = getCadenceLibrary(lang);
    const filtered = previousAnswerId
      ? cadenceLib.filter((c) => c.id !== previousAnswerId)
      : cadenceLib;
    const spec = pickRandom(filtered.length > 0 ? filtered : cadenceLib);

    const tonicMidi = randomInt(60, 71);
    const progression = buildCadenceProgression(tonicMidi, spec);
    const finalChord = progression[progression.length - 1];

    const options: AnswerOption[] = cadenceLib.map((c) => ({
      id: c.id,
      label: c.label,
      sublabel: c.shortLabel,
    }));

    const tonalityName = `${midiToSolfege(tonicMidi, false, lang)} ${en ? 'Major' : 'Majör'}`;

    const cadenceArticle = /^[aeiou]/i.test(spec.label) ? 'an' : 'a';

    return {
      id: `q-l14-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 14,
      kind: 'cadence',
      category: 'cadences',
      prompt: en
        ? 'Identify the cadence at the end of the progression'
        : 'Akor yürüyüşünün sonundaki kadans türünü belirle',
      notes: finalChord,
      progression,
      progressionLabels: spec.romanLabels,
      defaultPlayback: 'progression',
      options,
      correctOptionId: spec.id,
      answerTitle: spec.label,
      theoryDetail: en
        ? `${tonalityName} · Progression: ${spec.shortLabel}`
        : `${tonalityName} · Yürüyüş: ${spec.shortLabel}`,
      miyoHintText: en
        ? `This progression ended with ${cadenceArticle} ${spec.label} (${spec.shortLabel}). ${spec.characterTip}`
        : `Bu yürüyüş ${spec.label} (${spec.shortLabel}) ile bitti. ${spec.characterTip}`,
      rootLabel: tonalityName,
      presentationBadge: tonalityName,
    };
  }

  private generateDictationQuestion(questionIndex: number, lang: Language = getLanguage()): EarQuestion {
    const en = lang === 'en';
    const tonalities: Array<{ name: string; tonic: number; scale: number[] }> = en
      ? [
          { name: 'C Major', tonic: 60, scale: [60, 62, 64, 65, 67, 69, 71, 72] },
          { name: 'G Major', tonic: 67, scale: [64, 66, 67, 69, 71, 72, 74, 76] },
          { name: 'F Major', tonic: 65, scale: [60, 62, 64, 65, 67, 69, 70, 72, 74] },
          { name: 'A Minor', tonic: 69, scale: [64, 65, 67, 69, 71, 72, 74, 76] },
          { name: 'D Minor', tonic: 62, scale: [62, 64, 65, 67, 69, 70, 72, 74] },
        ]
      : [
          { name: 'Do Majör', tonic: 60, scale: [60, 62, 64, 65, 67, 69, 71, 72] },
          { name: 'Sol Majör', tonic: 67, scale: [64, 66, 67, 69, 71, 72, 74, 76] },
          { name: 'Fa Majör', tonic: 65, scale: [60, 62, 64, 65, 67, 69, 70, 72, 74] },
          { name: 'La Minör', tonic: 69, scale: [64, 65, 67, 69, 71, 72, 74, 76] },
          { name: 'Re Minör', tonic: 62, scale: [62, 64, 65, 67, 69, 70, 72, 74] },
        ];

    const key = pickRandom(tonalities);
    const noteCount = questionIndex >= 4 || questionIndex % 2 === 1 ? 4 : 3;

    const startCandidates = key.scale.filter((m) => m === key.tonic || m === key.tonic + 7);
    const firstNote = pickRandom(startCandidates.length > 0 ? startCandidates : [key.tonic]);
    const notes: number[] = [firstNote];

    for (let i = 1; i < noteCount; i++) {
      const prev = notes[i - 1];
      const prevIdx = key.scale.indexOf(prev);
      const validNext = key.scale.filter((candidate, idx) => {
        if (candidate === prev) return false;
        const stepDist = Math.abs(idx - prevIdx);
        return stepDist >= 1 && stepDist <= 3;
      });
      notes.push(pickRandom(validNext.length > 0 ? validNext : key.scale));
    }

    const solfegeSeq = notes.map((m) => midiToSolfege(m, true, lang)).join(' – ');
    const firstLabel = midiToSolfege(notes[0], true, lang);

    return {
      id: `q-l11-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 11,
      kind: 'dictation',
      category: 'dictation',
      prompt: en
        ? `Notate the ${noteCount}-note melody onto the stave in order`
        : `Duyduğun ${noteCount} notalık ezgiyi dizek üzerine sırayla işaretle`,
      notes,
      defaultPlayback: 'melodic',
      targetNoteCount: noteCount,
      referenceMidi: notes[0],
      answerTitle: solfegeSeq,
      theoryDetail: en
        ? `${key.name} · First note: ${firstLabel} · ${noteCount} notes`
        : `${key.name} · İlk ses: ${firstLabel} · ${noteCount} nota`,
      miyoHintText: en
        ? `The melody was ${solfegeSeq}. Let’s listen step by step starting from ${firstLabel}.`
        : `Doğru ezgi ${solfegeSeq} idi. İlk ses ${firstLabel}’dan başlayarak adım adım tekrar dinleyelim.`,
      rootLabel: key.name,
      presentationBadge: `${key.name} · ${noteCount} ${en ? 'Notes' : 'Nota'}`,
    };
  }

  private generateTimeSignatureQuestion(questionIndex: number, lang: Language = getLanguage()): EarQuestion {
    const en = lang === 'en';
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

    const lib = getTimeSignatureLibrary(lang);
    const tierPool = lib.filter((m) => m.difficulty === tier);
    const filtered = this.lastTimeSignatureId
      ? tierPool.filter((m) => m.id !== this.lastTimeSignatureId)
      : tierPool;
    const spec = pickRandom(filtered.length > 0 ? filtered : tierPool);
    this.lastTimeSignatureId = spec.id;

    const options: AnswerOption[] = en
      ? [
          { id: '2/4', label: '2/4', sublabel: '2 crotchet beats', letter: 'A' },
          { id: '3/4', label: '3/4', sublabel: '3 crotchet beats', letter: 'B' },
          { id: '4/4', label: '4/4', sublabel: '4 crotchet beats', letter: 'C' },
        ]
      : [
          { id: '2/4', label: '2/4', sublabel: '2 dörtlük vuruş', letter: 'A' },
          { id: '3/4', label: '3/4', sublabel: '3 dörtlük vuruş', letter: 'B' },
          { id: '4/4', label: '4/4', sublabel: '4 dörtlük vuruş', letter: 'C' },
        ];

    return {
      id: `q-l2-ts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 2,
      kind: 'time_signature',
      category: 'rhythm',
      prompt: en
        ? 'Choose the correct time signature for this bar (2/4, 3/4, 4/4)'
        : 'Bu ölçünün doğru ölçü sayısını seç (2/4, 3/4, 4/4)',
      notes: [],
      timeSignatureData: spec,
      defaultPlayback: 'rhythm',
      options,
      correctOptionId: spec.timeSignature,
      answerTitle: en ? `${spec.timeSignature} Time` : `${spec.timeSignature} Ölçü`,
      theoryDetail: `${spec.formulaText} · ${spec.mathProof}`,
      miyoHintText: en
        ? `This bar is in ${spec.timeSignature} (${spec.mathProof}). ${spec.tip}`
        : `Bu ölçü ${spec.timeSignature} idi (${spec.mathProof}). ${spec.tip}`,
      rootLabel: spec.timeSignature,
      presentationBadge: en
        ? `Time Signature · ${spec.difficultyLabel}`
        : `Ölçü Sayısı · ${spec.difficultyLabel}`,
    };
  }

  private generateRhythmQuestion(previousAnswerId?: string, lang: Language = getLanguage()): EarQuestion {
    const en = lang === 'en';
    const lib = getRhythmLibrary(lang);
    const excludeId = this.lastRhythmPatternId ?? previousAnswerId;
    const filtered = excludeId ? lib.filter((r) => r.id !== excludeId) : lib;
    const spec = pickRandom(filtered.length > 0 ? filtered : lib);
    this.lastRhythmPatternId = spec.id;

    return {
      id: `q-l2-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      levelId: 2,
      kind: 'rhythm',
      category: 'rhythm',
      prompt: en
        ? `Listen to the ${spec.timeSignature} rhythm and tap it back on the pad`
        : `${spec.timeSignature} ölçüsündeki tartımı dinle ve vuruş pediyle tekrarla`,
      notes: [],
      rhythm: spec,
      defaultPlayback: 'rhythm',
      correctOptionId: spec.id,
      answerTitle: `${spec.name} (${spec.timeSignature})`,
      theoryDetail: en
        ? `${spec.notationSymbols.join('  ')} · Count: ${spec.syllableGuide}`
        : `${spec.notationSymbols.join('  ')} · Tartım: ${spec.syllableGuide}`,
      miyoHintText: en
        ? `This pattern was ${spec.name} (${spec.syllableGuide}). ${spec.characterTip}`
        : `Bu kalıp ${spec.name} idi (${spec.syllableGuide}). ${spec.characterTip}`,
      rootLabel: spec.timeSignature,
      presentationBadge: `${spec.timeSignature} · ${spec.bpm} BPM`,
    };
  }
}

export const curriculumRepository = new CurriculumRepository();
