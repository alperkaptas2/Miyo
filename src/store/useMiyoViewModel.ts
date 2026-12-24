import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { metronomeEngine } from '../audio/MetronomeEngine';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { RhythmEvaluationResult } from '../components/RhythmTapStage';
import { curriculumRepository } from '../data/CurriculumRepository';
import { buildMeasurePlaybackEvents } from '../data/timeSignatureBank';
import {
  buildWrongChoiceExplanation,
  buildWrongDictationExplanation,
  buildWrongMultiNoteExplanation,
  buildWrongRhythmExplanation,
} from '../data/wrongAnswerExplainer';
import { getShowTheoryGuides } from '../data/abrsmLessonGuides';
import {
  auth,
  createCloudStudentProfile,
  createFreshProgress,
  fetchCloudStudentProfile,
  isValidProfileName,
  renameCloudStudentProfile,
  sanitizeProfileName,
  signInWithGooglePopup,
  signOutGoogle,
  updateCloudStudentProgress,
} from '../firebase';
import { getLanguage, Language, useLanguage } from '../i18n';
import {
  createLocalProfile,
  deleteLocalProfile,
  getSortedLocalProfiles,
  loadLocalProfileRegistry,
  LocalProfileRegistry,
  LocalStudentProfile,
  renameLocalProfile,
  saveLocalProfileRegistry,
  updateLocalProfileProgress,
} from './profileStore';
import {
  AppTab,
  EarQuestion,
  ExamResultSummary,
  ExerciseMode,
  getClefDisplayName,
  LevelId,
  MAX_LEVEL_ID,
  midiToSolfege,
  MiyoMood,
  SkillCategory,
  UserProgress,
} from '../types/music';

const TEST_UNLOCK_OWNER_EMAIL = 'alperkaptas@gmail.com';

function createInitialProgress(): UserProgress {
  return createFreshProgress();
}

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function computeNextStreak(lastDate: string | null, currentStreak: number): { streak: number; today: string } {
  const today = getTodayIso();
  if (!lastDate) return { streak: 1, today };
  if (lastDate === today) return { streak: Math.max(1, currentStreak), today };

  const last = new Date(`${lastDate}T00:00:00`);
  const curr = new Date(`${today}T00:00:00`);
  const diffDays = Math.round((curr.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return { streak: currentStreak + 1, today };
  }
  return { streak: 1, today };
}

export interface AnswerFeedback {
  isCorrect: boolean;
  selectedOptionId?: string;
  selectedNotes?: number[];
  headline: string;
  detail: string;
}

function getHomeGreetingSpeech(lang: Language, profileName?: string | null): string {
  const cleanName = profileName ? sanitizeProfileName(profileName) : '';
  if (lang === 'en') {
    return cleanName
      ? `Welcome, ${cleanName}! I’m Miyo, your conservatory guide. I’m right beside you step by step for sight-reading, rhythm, and ear training. Ready to begin?`
      : 'Welcome! I’m Miyo, your conservatory guide. I’m right beside you step by step for sight-reading, rhythm, and ear training. Ready to begin?';
  }
  return cleanName
    ? `Hoş geldin, ${cleanName}! Ben Miyo, konservatuvar rehberin. Nota okuma, ritim ve işitme eğitiminde adım adım yanındayım. Hazırsan başlayalım.`
    : 'Hoş geldin! Ben Miyo, konservatuvar rehberin. Nota okuma, ritim ve işitme eğitiminde adım adım yanındayım. Hazırsan başlayalım.';
}

function getQuestionPromptBubble(q: EarQuestion, lang: Language = getLanguage()): string {
  const en = lang === 'en';
  if (q.kind === 'abrsm_theory') {
    return en
      ? `Grade ${q.abrsmGrade ?? 1} Theory Check: Read the question carefully and choose the best answer!`
      : `${q.abrsmGrade ?? 1}. Kademe Teori Sorusu: İfadeyi dikkatle oku ve doğru seçeneği işaretle!`;
  }
  if (q.kind === 'note_reading') {
    if (q.hideClefLabel) {
      return en
        ? 'Look closely at the clef’s shape and which stave line it marks, then pick the right clef from A, B, C, or D!'
        : 'Dizekteki anahtarın şekline ve hangi çizgiyi gösterdiğine dikkatlice bak; A, B, C, D seçeneklerinden doğru anahtarı seç!';
    }
    return en
      ? `Check the note’s position and accidental in ${getClefDisplayName(q.clef ?? 'treble', lang)}, then choose A, B, C, or D!`
      : `${getClefDisplayName(q.clef ?? 'treble', lang)} üzerindeki notaya ve değiştirici işaretine dikkatlice bak; A, B, C, D seçeneklerinden doğru notayı seç!`;
  }
  if (q.kind === 'consonance_dissonance') {
    return en
      ? 'Look at the two notes on the stave and listen closely! Pick Consonance if they blend smoothly, or Dissonance if you hear tension.'
      : 'Dizekteki iki notaya bak ve tınıyı dinle! Sesler dingin ve uyumluysa Konsonans, sürtünmeli ve gerilimliyse Disonans seç.';
  }
  if (q.kind === 'interval' && q.visualOnly) {
    return en
      ? `Look closely at the two notes in ${getClefDisplayName(q.clef ?? 'treble', lang)} — count the lines, spaces, and accidentals to name the interval! Tap “Hear Example” anytime if you’d like to listen.`
      : `${getClefDisplayName(q.clef ?? 'treble', lang)} üzerindeki iki notaya ve değiştiricilere dikkatlice bakıp aralığı seç! İstersen ‘Örneği Dinle’ ile tınısını da duyabilirsin.`;
  }
  if (q.kind === 'dictation') {
    const first = midiToSolfege(q.notes[0], true, lang);
    const isBass = q.clef === 'bass';
    return en
      ? `Melodic Dictation (${isBass ? 'Bass' : 'Treble'} Clef): Starting note is ${first}. Listen to the melody and place each pitch in order on the ${isBass ? 'Bass' : 'Treble'} stave.`
      : `Ezgi Diktesi (${isBass ? 'Fa' : 'Sol'} Anahtarı): İlk ses ${first}. Ezgiyi dinle ve duyduğun notaları ${isBass ? 'Fa' : 'Sol'} Anahtarlı dizeğe sırayla yerleştir.`;
  }
  if (q.kind === 'key_signature') {
    const modeHint = q.keySignature?.mode === 'minor'
      ? (en ? 'relative minor' : 'ilgili minör')
      : (en ? 'major' : 'majör');
    return en
      ? `Count the sharps or flats in the key signature and identify the ${modeHint} key! You can tap “Play Tonic” anytime to hear the key centre.`
      : `Donanımdaki diyez veya bemolleri sayıp ${modeHint} tonu bul! İstersen ‘Tonik Dinle’ ile tonun merkez akorunu duyabilirsin.`;
  }
  if (q.kind === 'scale') {
    if (q.category === 'modes') {
      return en
        ? 'Listen for each church mode’s signature degree (♯4 in Lydian, ♭7 in Mixolydian, ♮6 in Dorian, ♭2 in Phrygian/Locrian) and pick the mode!'
        : 'Her kilise modunun karakteristik derecesine (Lydian ♯4, Mixolydian ♭7, Dorian ♮6, Phrygian/Locrian ♭2) kulak ver ve doğru modu seç!';
    }
    return en
      ? 'Listen closely to the tones and semitones of the scale—especially the 3rd, 6th, and 7th degrees—then pick the matching scale!'
      : 'Gamın yarım ve tam seslerine—özellikle 3., 6. ve 7. derecelerin rengine—kulak ver ve doğru gamı seç!';
  }
  if (q.kind === 'dynamics_articulation') {
    return en
      ? 'Look at the musical marking on the stave and pick the right term! Tap “Hear Example” anytime to hear and see how it sounds.'
      : 'Dizekteki dinamik veya artikülasyon işaretine bak ve doğru terimi seç! İstersen ‘Örneği Dinle’ ile nasıl çalındığını görerek duyabilirsin.';
  }
  if (q.kind === 'time_signature') {
    const diff = q.timeSignatureData?.difficultyLabel ?? (en ? 'Mixed' : 'Karışık');
    return en
      ? `Time Signature (${diff}): Add up the note values on the stave and choose 2/4, 3/4, or 4/4 — tap “Play Bar” anytime to hear the rhythm!`
      : `Ölçü Sayısı (${diff}): Dizekteki nota değerlerini toplayıp 2/4, 3/4 veya 4/4 seç; istersen ‘Ölçüyü Dinle’ ile tartımı duyabilirsin!`;
  }
  if (q.kind === 'rhythm') {
    return en
      ? `Listen to the ${q.rhythm?.timeSignature} count-in and rhythm first, then hit “Repeat Rhythm” and tap it back in time.`
      : `Önce ${q.rhythm?.timeSignature} sayımını ve tartımı dinle; ardından ‘Tartımı Tekrarla’ya basıp aynı zamanlamayla vur.`;
  }
  if (q.kind === 'multi_note') {
    return en
      ? `Listen closely: ${q.targetNoteCount} notes will play together. Tap the C4 or A4 reference pitch anytime if you need an anchor.`
      : `Dikkatle dinle: Aynı anda ${q.targetNoteCount} ses çalınacak. İstersen önce Do4 referansını dinleyebilirsin.`;
  }
  if (q.kind === 'cadence') {
    return en
      ? 'Focus on the final two chords of the progression. How does the musical phrase close?'
      : 'Yürüyüşün son iki akoruna kulak ver. Cümle nasıl kapanıyor?';
  }
  if (q.kind === 'progression') {
    return en
      ? 'Track the bass line and major/minor chord colours across all four chords to recognise the Roman numeral progression!'
      : 'Dört akor boyunca bas yürüyüşünü ve majör/minör tını renklerini takip ederek Romen rakamlı yürüyüşü bul!';
  }
  return en
    ? 'Perked ears ready! Listen closely, and feel free to replay in Slow/Melodic or Harmonic mode.'
    : 'Kulaklarını kabart! Sesi dinle ve istersen Yavaş/Melodik ya da Armonik olarak tekrar çal.';
}

export function useMiyoViewModel() {
  const lang = useLanguage();
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  // Multi-profile local registry + Firebase Auth / Firestore cloud profile state
  const [localRegistry, setLocalRegistry] = useState<LocalProfileRegistry>(() =>
    loadLocalProfileRegistry()
  );
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudProfileName, setCloudProfileName] = useState<string | null>(null);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<{
    uid: string;
    suggestedName: string;
  } | null>(null);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const initialLocalProfile = localRegistry.activeProfileId
    ? localRegistry.profiles[localRegistry.activeProfileId] ?? null
    : null;

  const [progress, setProgress] = useState<UserProgress>(() =>
    initialLocalProfile ? initialLocalProfile.progress : createInitialProgress()
  );
  const [progressSaveSignal, setProgressSaveSignal] = useState<{
    seq: number;
    immediate: boolean;
  }>({ seq: 0, immediate: false });

  const [isMuted, setIsMuted] = useState(false);

  // Active exercise state
  const [activeLevelId, setActiveLevelId] = useState<LevelId>(1);
  const [exerciseMode, setExerciseMode] = useState<ExerciseMode>('practice');
  const [showLevelIntro, setShowLevelIntro] = useState<boolean>(true);
  const [currentQuestion, setCurrentQuestion] = useState<EarQuestion | null>(null);
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [sessionCorrectCount, setSessionCorrectCount] = useState<number>(0);
  const [liveAnswerStreak, setLiveAnswerStreak] = useState<number>(0);
  const [selectedNotes, setSelectedNotes] = useState<number[]>([]);
  const [dictationNotes, setDictationNotes] = useState<Array<number | null>>([]);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [questionRetryNonce, setQuestionRetryNonce] = useState<number>(0);
  const [examSummary, setExamSummary] = useState<ExamResultSummary | null>(null);
  const [celebrationEvent, setCelebrationEvent] = useState<{
    nonce: number;
    streak: number;
    grand?: boolean;
    kind?: 'correct' | 'wrong';
  } | null>(null);
  const celebrationNonceRef = useRef<number>(0);

  const triggerCorrectCelebration = useCallback(
    (grand = false) => {
      celebrationNonceRef.current += 1;
      setCelebrationEvent({
        nonce: celebrationNonceRef.current,
        streak: grand ? Math.max(liveAnswerStreak + 1, 3) : liveAnswerStreak + 1,
        grand,
        kind: 'correct',
      });
      pianoSynth.playFireworkCelebration();
    },
    [liveAnswerStreak]
  );

  const triggerWrongFeedback = useCallback(() => {
    celebrationNonceRef.current += 1;
    setCelebrationEvent({
      nonce: celebrationNonceRef.current,
      streak: 0,
      grand: false,
      kind: 'wrong',
    });
  }, []);

  const levels = useMemo(() => curriculumRepository.getLevels(lang), [lang]);
  const activeLevel = useMemo(
    () => curriculumRepository.getLevel(activeLevelId, lang),
    [activeLevelId, lang]
  );

  const activeLocalProfile: LocalStudentProfile | null = localRegistry.activeProfileId
    ? localRegistry.profiles[localRegistry.activeProfileId] ?? null
    : null;
  const isCloudSynced = Boolean(cloudUser && cloudProfileName);
  const profileName: string | null = isCloudSynced
    ? cloudProfileName
    : pendingGoogleUser
      ? null
      : activeLocalProfile?.name ?? null;
  const activeProfileKey = isCloudSynced
    ? `cloud:${cloudUser!.uid}`
    : activeLocalProfile
      ? `local:${activeLocalProfile.id}`
      : 'none';
  const localProfiles = useMemo(
    () => getSortedLocalProfiles(localRegistry),
    [localRegistry]
  );

  const hasOwnerTestUnlock = useMemo(() => {
    if (cloudUser?.email?.toLowerCase() === TEST_UNLOCK_OWNER_EMAIL) {
      return true;
    }
    if (typeof window !== 'undefined') {
      const host = window.location.hostname.toLowerCase();
      if (host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1') {
        return true;
      }
    }
    return false;
  }, [cloudUser]);

  const effectiveProgress = useMemo<UserProgress>(
    () => (hasOwnerTestUnlock ? { ...progress, unlockedLevel: MAX_LEVEL_ID } : progress),
    [hasOwnerTestUnlock, progress]
  );

  // Miyo mascot state
  const [miyoMood, setMiyoMood] = useState<MiyoMood>('idle');
  const [miyoSpeech, setMiyoSpeech] = useState<string>(() =>
    getHomeGreetingSpeech(getLanguage(), initialLocalProfile?.name ?? null)
  );

  // Audio highlight state (for live staff, piano & rhythm pulse sync)
  const [playingNotes, setPlayingNotes] = useState<number[]>([]);
  const [activeChordIndex, setActiveChordIndex] = useState<number>(-1);
  const [rhythmCountInBeat, setRhythmCountInBeat] = useState<number>(-1);
  const [rhythmPatternBeat, setRhythmPatternBeat] = useState<number>(-1);
  const [activeMeasureNoteIndex, setActiveMeasureNoteIndex] = useState<number>(-1);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);

  const playEndTimerRef = useRef<number | null>(null);
  const autoPlayTimerRef = useRef<number | null>(null);
  const pendingNextCancelRef = useRef<(() => void) | null>(null);
  const wrongReplayCancelRef = useRef<(() => void) | null>(null);
  const cloudSaveDebounceRef = useRef<number | null>(null);
  const linkingLocalProfileRef = useRef<LocalStudentProfile | null>(null);
  const advanceToNextQuestionRef = useRef<() => void>(() => {});
  const prevLangRef = useRef<Language>(lang);

  const markProgressDirty = useCallback((immediate = false) => {
    setProgressSaveSignal((prev) => ({ seq: prev.seq + 1, immediate }));
  }, []);

  const resetSessionForProfileSwitch = useCallback((nextName: string | null) => {
    pianoSynth.stopAll();
    pianoSynth.stopCrowdReaction();
    metronomeEngine.stop();
    setActiveTab('home');
    setActiveLevelId(1);
    setExerciseMode('practice');
    setShowLevelIntro(true);
    setCurrentQuestion(null);
    setQuestionIndex(0);
    setSessionCorrectCount(0);
    setLiveAnswerStreak(0);
    setSelectedNotes([]);
    setDictationNotes([]);
    setFeedback(null);
    setQuestionRetryNonce(0);
    setExamSummary(null);
    setIsPlayingAudio(false);
    setPlayingNotes([]);
    setActiveChordIndex(-1);
    setRhythmCountInBeat(-1);
    setRhythmPatternBeat(-1);
    setActiveMeasureNoteIndex(-1);
    setMiyoMood('idle');
    setMiyoSpeech(getHomeGreetingSpeech(getLanguage(), nextName));
  }, []);

  // Firebase Auth subscription: hydrate cloud profile once on sign-in
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        setCloudUser(null);
        setCloudProfileName(null);
        setPendingGoogleUser(null);
        setAuthBusy(false);
        setAuthReady(true);
        return;
      }

      setCloudUser(user);
      setAuthBusy(true);
      setAuthError(null);
      try {
        const existing = await fetchCloudStudentProfile(user.uid);
        if (!active) return;
        if (existing) {
          linkingLocalProfileRef.current = null;
          setPendingGoogleUser(null);
          setCloudProfileName(existing.profileName);
          setProgress(existing.progress);
          resetSessionForProfileSwitch(existing.profileName);
        } else if (linkingLocalProfileRef.current) {
          const localToMigrate = linkingLocalProfileRef.current;
          linkingLocalProfileRef.current = null;
          const created = await createCloudStudentProfile(
            user.uid,
            localToMigrate.name,
            localToMigrate.progress
          );
          if (!active) return;
          setPendingGoogleUser(null);
          setCloudProfileName(created.profileName);
          setProgress(created.progress);
          resetSessionForProfileSwitch(created.profileName);
        } else {
          setCloudProfileName(null);
          setPendingGoogleUser({
            uid: user.uid,
            suggestedName: sanitizeProfileName(user.displayName ?? ''),
          });
        }
      } catch (err) {
        if (!active) return;
        console.error('Failed to hydrate cloud profile:', err);
        setAuthError(
          getLanguage() === 'en'
            ? 'Could not load your cloud profile. Please try again.'
            : 'Bulut profilin yüklenemedi. Lütfen tekrar dene.'
        );
      } finally {
        if (active) {
          setAuthBusy(false);
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [resetSessionForProfileSwitch]);

  // Persist progress mutations to active cloud profile (debounced >= 1s) or active local profile
  useEffect(() => {
    if (progressSaveSignal.seq === 0) return;

    if (cloudUser && cloudProfileName) {
      if (cloudSaveDebounceRef.current !== null) {
        window.clearTimeout(cloudSaveDebounceRef.current);
        cloudSaveDebounceRef.current = null;
      }
      const uid = cloudUser.uid;
      const snapshot = progress;
      const runSave = () => {
        void updateCloudStudentProgress(uid, snapshot).catch((err) => {
          console.error('Cloud progress sync failed:', err);
        });
      };
      if (progressSaveSignal.immediate) {
        runSave();
      } else {
        cloudSaveDebounceRef.current = window.setTimeout(() => {
          cloudSaveDebounceRef.current = null;
          runSave();
        }, 1200);
      }
      return;
    }

    if (localRegistry.activeProfileId) {
      const targetId = localRegistry.activeProfileId;
      setLocalRegistry((prev) => updateLocalProfileProgress(prev, targetId, progress));
    }
  }, [
    cloudProfileName,
    cloudUser,
    localRegistry.activeProfileId,
    progress,
    progressSaveSignal,
  ]);

  const cancelPendingCrowdCallbacks = useCallback(() => {
    if (pendingNextCancelRef.current) {
      pendingNextCancelRef.current();
      pendingNextCancelRef.current = null;
    }
    if (wrongReplayCancelRef.current) {
      wrongReplayCancelRef.current();
      wrongReplayCancelRef.current = null;
    }
  }, []);

  const clearPlayTimer = useCallback(() => {
    if (playEndTimerRef.current !== null) {
      window.clearTimeout(playEndTimerRef.current);
      playEndTimerRef.current = null;
    }
    if (autoPlayTimerRef.current !== null) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
    cancelPendingCrowdCallbacks();
  }, [cancelPendingCrowdCallbacks]);

  useEffect(() => {
    return () => {
      pendingNextCancelRef.current?.();
      pendingNextCancelRef.current = null;
      wrongReplayCancelRef.current?.();
      wrongReplayCancelRef.current = null;
      if (cloudSaveDebounceRef.current !== null) {
        window.clearTimeout(cloudSaveDebounceRef.current);
        cloudSaveDebounceRef.current = null;
      }
    };
  }, []);

  const createAndActivateLocalProfile = useCallback(
    (rawName: string) => {
      const clean = sanitizeProfileName(rawName);
      if (!isValidProfileName(clean)) return;
      const { registry: nextReg, profile } = createLocalProfile(localRegistry, clean);
      setLocalRegistry(nextReg);
      setProgress(profile.progress);
      setAuthError(null);
      resetSessionForProfileSwitch(profile.name);
    },
    [localRegistry, resetSessionForProfileSwitch]
  );

  const selectLocalProfile = useCallback(
    (profileId: string) => {
      const target = localRegistry.profiles[profileId];
      if (!target) return;
      const nextReg: LocalProfileRegistry = {
        ...localRegistry,
        activeProfileId: profileId,
      };
      saveLocalProfileRegistry(nextReg);
      setLocalRegistry(nextReg);
      setProgress(target.progress);
      setAuthError(null);
      resetSessionForProfileSwitch(target.name);
    },
    [localRegistry, resetSessionForProfileSwitch]
  );

  const removeLocalProfile = useCallback(
    (profileId: string) => {
      setLocalRegistry((prev) => deleteLocalProfile(prev, profileId));
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    linkingLocalProfileRef.current = activeLocalProfile;
    try {
      await signInWithGooglePopup();
    } catch (err: unknown) {
      linkingLocalProfileRef.current = null;
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(
          getLanguage() === 'en'
            ? 'Google sign-in could not be completed. You can also continue with a profile name.'
            : 'Google girişi tamamlanamadı. İstersen doğrudan profil isminle devam edebilirsin.'
        );
      }
      setAuthBusy(false);
    }
  }, [activeLocalProfile]);

  const completeGoogleProfileSetup = useCallback(
    async (rawName: string) => {
      if (!cloudUser) return;
      const clean = sanitizeProfileName(rawName);
      if (!isValidProfileName(clean)) return;
      setAuthBusy(true);
      setAuthError(null);
      try {
        const fresh = createFreshProgress();
        const created = await createCloudStudentProfile(cloudUser.uid, clean, fresh);
        setPendingGoogleUser(null);
        setCloudProfileName(created.profileName);
        setProgress(created.progress);
        resetSessionForProfileSwitch(created.profileName);
      } catch (err) {
        console.error('Failed to create cloud profile:', err);
        setAuthError(
          getLanguage() === 'en'
            ? 'Could not save your profile to the cloud. Please try again.'
            : 'Profil buluta kaydedilemedi. Lütfen tekrar dene.'
        );
      } finally {
        setAuthBusy(false);
      }
    },
    [cloudUser, resetSessionForProfileSwitch]
  );

  const cancelGooglePending = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutGoogle();
    } finally {
      setPendingGoogleUser(null);
      setAuthBusy(false);
    }
  }, []);

  const renameActiveProfile = useCallback(
    async (rawNextName: string) => {
      const clean = sanitizeProfileName(rawNextName);
      if (!isValidProfileName(clean)) return;

      if (cloudUser && cloudProfileName) {
        setAuthBusy(true);
        setAuthError(null);
        try {
          const saved = await renameCloudStudentProfile(cloudUser.uid, clean);
          setCloudProfileName(saved);
          if (activeTab === 'home') {
            setMiyoSpeech(getHomeGreetingSpeech(getLanguage(), saved));
          }
        } catch (err) {
          console.error('Failed to rename cloud profile:', err);
          setAuthError(
            getLanguage() === 'en'
              ? 'Could not update profile name.'
              : 'Profil ismi güncellenemedi.'
          );
        } finally {
          setAuthBusy(false);
        }
        return;
      }

      if (localRegistry.activeProfileId) {
        const targetId = localRegistry.activeProfileId;
        setLocalRegistry((prev) => renameLocalProfile(prev, targetId, clean));
        if (activeTab === 'home') {
          setMiyoSpeech(getHomeGreetingSpeech(getLanguage(), clean));
        }
      }
    },
    [activeTab, cloudProfileName, cloudUser, localRegistry.activeProfileId]
  );

  const switchToProfileSelection = useCallback(async () => {
    clearPlayTimer();
    if (cloudUser) {
      setAuthBusy(true);
      try {
        await signOutGoogle();
      } finally {
        setAuthBusy(false);
      }
    }
    setLocalRegistry((prev) => {
      const next: LocalProfileRegistry = { ...prev, activeProfileId: null };
      saveLocalProfileRegistry(next);
      return next;
    });
    setCloudProfileName(null);
    setPendingGoogleUser(null);
    setProgress(createInitialProgress());
    resetSessionForProfileSwitch(null);
  }, [clearPlayTimer, cloudUser, resetSessionForProfileSwitch]);

  const stopAudioPlayback = useCallback(() => {
    pianoSynth.stopAll();
    metronomeEngine.stop();
    clearPlayTimer();
    setIsPlayingAudio(false);
    setPlayingNotes([]);
    setActiveChordIndex(-1);
    setRhythmCountInBeat(-1);
    setRhythmPatternBeat(-1);
    setActiveMeasureNoteIndex(-1);
  }, [clearPlayTimer]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      pianoSynth.setMuted(next);
      metronomeEngine.updateConfig({ muted: next });
      return next;
    });
  }, []);

  const playQuestionAudio = useCallback(
    (question: EarQuestion, mode: 'default' | 'slow_melodic' | 'harmonic') => {
      metronomeEngine.stop();
      clearPlayTimer();
      setIsPlayingAudio(true);
      setRhythmCountInBeat(-1);
      setRhythmPatternBeat(-1);
      setActiveMeasureNoteIndex(-1);

      let durationMs = 1200;

      if (question.kind === 'time_signature' && question.timeSignatureData) {
        const bpm =
          mode === 'slow_melodic'
            ? Math.round(question.timeSignatureData.bpm * 0.75)
            : question.timeSignatureData.bpm;
        const events = buildMeasurePlaybackEvents(question.timeSignatureData);
        durationMs = pianoSynth.playRhythmMeasure(events, bpm, {
          onNoteIndex: (idx) => setActiveMeasureNoteIndex(idx),
        });
      } else if (question.kind === 'rhythm' && question.rhythm) {
        const bpm = mode === 'slow_melodic' ? Math.round(question.rhythm.bpm * 0.76) : question.rhythm.bpm;
        durationMs = pianoSynth.playRhythmPattern(
          question.rhythm.beatsPerMeasure,
          question.rhythm.hitBeats,
          bpm,
          {
            withCountIn: true,
            onCountInBeat: (b) => setRhythmCountInBeat(b),
            onPatternBeat: (b) => {
              setRhythmCountInBeat(-1);
              setRhythmPatternBeat(b);
            },
            onPatternHit: (idx) => setActiveMeasureNoteIndex(idx),
          }
        );
      } else if (
        (question.kind === 'cadence' || question.kind === 'progression') &&
        question.progression
      ) {
        const slowMelodic = mode === 'slow_melodic';
        durationMs = pianoSynth.playProgression(question.progression, {
          slowMelodic,
          chordStepSec: slowMelodic ? 1.32 : 0.94,
          onChordHighlight: (midis, idx) => {
            setPlayingNotes(midis);
            setActiveChordIndex(idx);
          },
        });
      } else if (question.kind === 'dynamics_articulation' && question.expressivePhrase) {
        durationMs = pianoSynth.playExpressivePhrase(question.expressivePhrase.events, {
          speedScale: mode === 'slow_melodic' ? 1.32 : 1,
          onHighlight: (midis) => setPlayingNotes(midis),
        });
      } else if (question.kind === 'scale') {
        const stepSec = mode === 'slow_melodic' ? 0.56 : 0.34;
        const noteDur = mode === 'slow_melodic' ? 0.92 : 0.54;
        durationMs = pianoSynth.playMelodic(question.notes, {
          stepSec,
          noteDurationSec: noteDur,
          onHighlight: (midis) => setPlayingNotes(midis),
        });
      } else if (question.kind === 'key_signature') {
        if (mode === 'harmonic') {
          durationMs = pianoSynth.playHarmonic(question.notes, {
            durationSec: 1.85,
            onHighlight: (midis) => setPlayingNotes(midis),
          });
        } else {
          durationMs = pianoSynth.playMelodic(question.notes, {
            stepSec: mode === 'slow_melodic' ? 0.52 : 0.28,
            noteDurationSec: mode === 'slow_melodic' ? 1.05 : 0.72,
            onHighlight: (midis) => setPlayingNotes(midis),
          });
        }
      } else if (
        question.kind === 'note_reading' &&
        question.notes.length === 0 &&
        question.referenceMidi !== undefined
      ) {
        durationMs = pianoSynth.playMelodic([question.referenceMidi], {
          stepSec: 0.5,
          noteDurationSec: 1.05,
          onHighlight: (midis) => setPlayingNotes(midis),
        });
      } else if (question.kind === 'abrsm_theory' && question.notes.length === 0) {
        setIsPlayingAudio(false);
        return;
      } else if (
        question.kind === 'dictation' ||
        mode === 'slow_melodic' ||
        (mode === 'default' && question.defaultPlayback === 'melodic')
      ) {
        const stepSec = mode === 'slow_melodic' ? 0.76 : question.kind === 'dictation' ? 0.58 : 0.48;
        const noteDur = mode === 'slow_melodic' ? 1.35 : 1.05;
        durationMs = pianoSynth.playMelodic(question.notes, {
          stepSec,
          noteDurationSec: noteDur,
          onHighlight: (midis) => setPlayingNotes(midis),
        });
      } else {
        durationMs = pianoSynth.playHarmonic(question.notes, {
          durationSec: 1.9,
          onHighlight: (midis) => setPlayingNotes(midis),
        });
      }

      playEndTimerRef.current = window.setTimeout(() => {
        setIsPlayingAudio(false);
        setPlayingNotes([]);
        setActiveChordIndex(-1);
        setRhythmCountInBeat(-1);
        setRhythmPatternBeat(-1);
        setActiveMeasureNoteIndex(-1);
        playEndTimerRef.current = null;
      }, durationMs + 60);
    },
    [clearPlayTimer]
  );

  const loadNewQuestion = useCallback(
    (levelId: LevelId, nextIdx: number, previousAnswerId?: string, autoPlay = true) => {
      const currentLang = getLanguage();
      const q = curriculumRepository.generateQuestion(levelId, nextIdx, previousAnswerId, currentLang);
      setCurrentQuestion(q);
      setQuestionIndex(nextIdx);
      setSelectedNotes([]);
      setDictationNotes(
        q.kind === 'dictation' ? Array.from({ length: q.targetNoteCount ?? 3 }, () => null) : []
      );
      setFeedback(null);
      setQuestionRetryNonce(0);
      setMiyoMood('idle');
      setMiyoSpeech(getQuestionPromptBubble(q, currentLang));

      clearPlayTimer();
      const skipAutoPlay =
        q.kind === 'note_reading' ||
        q.kind === 'time_signature' ||
        q.kind === 'key_signature' ||
        q.kind === 'abrsm_theory' ||
        (q.kind === 'interval' && Boolean(q.visualOnly)) ||
        (q.kind === 'dynamics_articulation' && Boolean(q.expressivePhrase?.visualOnly));
      if (autoPlay && !skipAutoPlay) {
        autoPlayTimerRef.current = window.setTimeout(() => {
          autoPlayTimerRef.current = null;
          playQuestionAudio(q, 'default');
        }, 200);
      }
    },
    [clearPlayTimer, playQuestionAudio]
  );

  // React immediately when user toggles TR | EN mid-session
  useEffect(() => {
    if (prevLangRef.current === lang) return;
    prevLangRef.current = lang;

    if (activeTab === 'home') {
      setMiyoSpeech(getHomeGreetingSpeech(lang, profileName));
      return;
    }

    if (activeTab === 'exercise') {
      if (examSummary) {
        const pct = examSummary.percentage;
        const nextId = examSummary.newlyUnlockedLevel;
        if (examSummary.passed) {
          setMiyoSpeech(
            lang === 'en'
              ? nextId
                ? `Congratulations! You passed with ${pct}% and unlocked Level ${String(nextId).padStart(2, '0')}!`
                : `Bravo! You mastered this level with ${pct}% accuracy.`
              : nextId
                ? `Tebrikler! %${pct} başarıyla Bölüm Sonu Testini geçtin ve Seviye ${String(nextId).padStart(2, '0')} açıldı!`
                : `Harika! %${pct} başarıyla bölümü ustalıkla tamamladın.`
          );
        } else {
          setMiyoSpeech(
            lang === 'en'
              ? `You scored ${pct}% on this run. You need 80% to pass — let’s practice a little more and try again!`
              : `Bu denemede %${pct} yaptın. Başarı için %80 gerekiyor; biraz pratik yapıp tekrar deneyelim!`
          );
        }
      } else if (showLevelIntro) {
        const def = curriculumRepository.getLevel(activeLevelId, lang);
        setMiyoSpeech(def.miyoIntroLines.join(' '));
      } else if (currentQuestion && !feedback) {
        loadNewQuestion(activeLevelId, questionIndex, undefined, false);
      }
    }
  }, [activeLevelId, activeTab, currentQuestion, examSummary, feedback, lang, loadNewQuestion, questionIndex, showLevelIntro]);

  const startLevel = useCallback(
    (levelId: LevelId, mode: ExerciseMode, skipIntro?: boolean) => {
      const levelDef = curriculumRepository.getLevel(levelId);
      if (!hasOwnerTestUnlock && !levelDef.alwaysUnlocked && levelId > progress.unlockedLevel) return;

      pianoSynth.stopAll();
      pianoSynth.stopCrowdReaction();
      clearPlayTimer();
      setIsPlayingAudio(false);
      setPlayingNotes([]);
      setActiveChordIndex(-1);
      setRhythmCountInBeat(-1);
      setRhythmPatternBeat(-1);
      setActiveMeasureNoteIndex(-1);

      setActiveLevelId(levelId);
      setExerciseMode(mode);
      setExamSummary(null);
      setSessionCorrectCount(0);
      setFeedback(null);
      setSelectedNotes([]);
      setDictationNotes([]);
      setActiveTab('exercise');

      const shouldSkipIntro = skipIntro !== undefined ? skipIntro : !getShowTheoryGuides();

      if (shouldSkipIntro) {
        setShowLevelIntro(false);
        loadNewQuestion(levelId, 0, undefined, true);
      } else {
        setShowLevelIntro(true);
        setCurrentQuestion(null);
        setMiyoMood('talking');
        setMiyoSpeech(levelDef.miyoIntroLines.join(' '));
      }
    },
    [hasOwnerTestUnlock, progress.unlockedLevel, clearPlayTimer, loadNewQuestion]
  );

  const beginQuestionsFromIntro = useCallback(() => {
    setShowLevelIntro(false);
    loadNewQuestion(activeLevelId, 0, undefined, true);
  }, [activeLevelId, loadNewQuestion]);

  const navigateTab = useCallback(
    (tab: AppTab) => {
      pianoSynth.stopAll();
      pianoSynth.stopCrowdReaction();
      if (tab !== 'metronome') {
        metronomeEngine.stop();
      }
      clearPlayTimer();
      setIsPlayingAudio(false);
      setPlayingNotes([]);
      setActiveChordIndex(-1);
      setRhythmCountInBeat(-1);
      setRhythmPatternBeat(-1);
      setActiveMeasureNoteIndex(-1);
      setActiveTab(tab);

      if (tab === 'exercise') {
        if (!currentQuestion && !showLevelIntro) {
          startLevel(activeLevelId, exerciseMode);
        } else if (showLevelIntro) {
          const activeDef = curriculumRepository.getLevel(activeLevelId, getLanguage());
          setMiyoMood('talking');
          setMiyoSpeech(activeDef.miyoIntroLines.join(' '));
        } else if (currentQuestion && !feedback) {
          setMiyoMood('idle');
          setMiyoSpeech(getQuestionPromptBubble(currentQuestion, getLanguage()));
        }
      } else if (tab === 'home') {
        setMiyoMood('idle');
        setMiyoSpeech(getHomeGreetingSpeech(getLanguage(), profileName));
      }
    },
    [
      activeLevelId,
      clearPlayTimer,
      currentQuestion,
      exerciseMode,
      feedback,
      profileName,
      showLevelIntro,
      startLevel,
    ]
  );

  const recordAttempt = useCallback(
    (levelId: LevelId, category: SkillCategory, isCorrect: boolean, mode: ExerciseMode) => {
      setLiveAnswerStreak((prev) => {
        const nextStreak = isCorrect ? prev + 1 : 0;
        setProgress((old) => {
          const { streak: dailyStreak, today } = computeNextStreak(old.lastActiveDate, old.currentStreakDays);
          const lvl = old.levels[levelId];
          const cat = old.categories[category];

          return {
            ...old,
            totalAnswered: old.totalAnswered + 1,
            totalCorrect: old.totalCorrect + (isCorrect ? 1 : 0),
            currentStreakDays: dailyStreak,
            lastActiveDate: today,
            bestAnswerStreak: Math.max(old.bestAnswerStreak, nextStreak),
            levels: {
              ...old.levels,
              [levelId]: {
                ...lvl,
                practicedCount: mode === 'practice' ? lvl.practicedCount + 1 : lvl.practicedCount,
                practiceCorrect: mode === 'practice' && isCorrect ? lvl.practiceCorrect + 1 : lvl.practiceCorrect,
              },
            },
            categories: {
              ...old.categories,
              [category]: {
                attempts: cat.attempts + 1,
                correct: cat.correct + (isCorrect ? 1 : 0),
              },
            },
          };
        });
        return nextStreak;
      });
      markProgressDirty(false);
    },
    [markProgressDirty]
  );

  const recordExamCompletion = useCallback(
    (levelId: LevelId, score: number, total: number): { passed: boolean; newlyUnlockedLevel: LevelId | null } => {
      const levelDef = curriculumRepository.getLevel(levelId);
      const passed = total > 0 && score / total >= levelDef.examPassThreshold;
      let newlyUnlockedLevel: LevelId | null = null;
      if (passed && levelId < MAX_LEVEL_ID && progress.unlockedLevel <= levelId) {
        newlyUnlockedLevel = (levelId + 1) as LevelId;
      }

      setProgress((old) => {
        const oldLvl = old.levels[levelId];
        const nextUnlocked =
          passed && levelId < MAX_LEVEL_ID
            ? (Math.max(old.unlockedLevel, levelId + 1) as LevelId)
            : old.unlockedLevel;

        return {
          ...old,
          unlockedLevel: nextUnlocked,
          levels: {
            ...old.levels,
            [levelId]: {
              ...oldLvl,
              examAttempts: oldLvl.examAttempts + 1,
              bestExamScore: Math.max(oldLvl.bestExamScore, score),
              examPassed: oldLvl.examPassed || passed,
            },
          },
        };
      });
      markProgressDirty(true);

      return { passed, newlyUnlockedLevel };
    },
    [markProgressDirty, progress.unlockedLevel]
  );

  const submitMultipleChoice = useCallback(
    (optionId: string) => {
      if (!currentQuestion || feedback) return;

      const isCorrect = optionId === currentQuestion.correctOptionId;
      recordAttempt(currentQuestion.levelId, currentQuestion.category, isCorrect, exerciseMode);

      const en = getLanguage() === 'en';
      if (isCorrect) {
        setSessionCorrectCount((c) => c + 1);
        setMiyoMood('happy');
        setMiyoSpeech(
          en
            ? currentQuestion.kind === 'note_reading' ||
              currentQuestion.kind === 'key_signature' ||
              currentQuestion.kind === 'dynamics_articulation'
              ? `Purrfect theory reading! ${currentQuestion.answerTitle} is spot on.`
              : currentQuestion.kind === 'time_signature'
                ? `Spot-on rhythm math! ${currentQuestion.answerTitle} is right.`
                : `Great ear! ${currentQuestion.answerTitle} is the right answer.`
            : currentQuestion.kind === 'note_reading' ||
                currentQuestion.kind === 'key_signature' ||
                currentQuestion.kind === 'dynamics_articulation'
              ? `Miyav! Harika okuma! ${currentQuestion.answerTitle} doğru cevap.`
              : currentQuestion.kind === 'time_signature'
                ? `Miyav! Harika ritim hesabı! ${currentQuestion.answerTitle} doğru cevap.`
                : `Miyav! Harika kulak! ${currentQuestion.answerTitle} doğru cevap.`
        );
        setFeedback({
          isCorrect: true,
          selectedOptionId: optionId,
          headline: `${en ? 'Correct' : 'Doğru'} · ${currentQuestion.answerTitle}`,
          detail: currentQuestion.theoryDetail,
        });
        if (currentQuestion.kind === 'note_reading') {
          const playMidi = currentQuestion.notes[0] ?? currentQuestion.referenceMidi;
          if (playMidi !== undefined) {
            pianoSynth.playNote(playMidi, 0.95, 0, 0.58);
            pianoSynth.playCrowdApplause(0.14);
          } else {
            pianoSynth.playCrowdApplause(0.02);
          }
        } else {
          pianoSynth.playCrowdApplause(0.02);
        }
        triggerCorrectCelebration(false);
      } else {
        setMiyoMood('hint');
        setMiyoSpeech(buildWrongChoiceExplanation(currentQuestion, optionId));
        setFeedback({
          isCorrect: false,
          selectedOptionId: optionId,
          headline: `${en ? 'Answer:' : 'Doğrusu:'} ${currentQuestion.answerTitle}`,
          detail: currentQuestion.theoryDetail,
        });
        triggerWrongFeedback();
        wrongReplayCancelRef.current?.();
        const replayQuestion = currentQuestion;
        wrongReplayCancelRef.current = pianoSynth.playCrowdAww(0.02, () => {
          wrongReplayCancelRef.current = null;
          playQuestionAudio(
            replayQuestion,
            replayQuestion.kind === 'consonance_dissonance'
              ? 'harmonic'
              : replayQuestion.kind === 'dynamics_articulation'
                ? 'default'
                : 'slow_melodic'
          );
        });
      }
    },
    [currentQuestion, exerciseMode, feedback, playQuestionAudio, recordAttempt, triggerCorrectCelebration, triggerWrongFeedback]
  );

  const togglePianoSelectionNote = useCallback(
    (midi: number) => {
      if (!currentQuestion || currentQuestion.kind !== 'multi_note' || feedback) return;
      pianoSynth.playNote(midi, 0.9, 0, 0.65);

      const maxCount = currentQuestion.targetNoteCount ?? 2;
      setSelectedNotes((prev) => {
        if (prev.includes(midi)) {
          return prev.filter((n) => n !== midi);
        }
        if (prev.length >= maxCount) {
          return [...prev.slice(1), midi].sort((a, b) => a - b);
        }
        return [...prev, midi].sort((a, b) => a - b);
      });
    },
    [currentQuestion, feedback]
  );

  const clearSelectedNotes = useCallback(() => {
    if (feedback) return;
    setSelectedNotes([]);
  }, [feedback]);

  const submitMultiNoteAnswer = useCallback(() => {
    if (!currentQuestion || currentQuestion.kind !== 'multi_note' || feedback) return;
    const targetSorted = [...currentQuestion.notes].sort((a, b) => a - b);
    const userSorted = [...selectedNotes].sort((a, b) => a - b);

    const isCorrect =
      targetSorted.length === userSorted.length &&
      targetSorted.every((midi, i) => midi === userSorted[i]);

    recordAttempt(currentQuestion.levelId, currentQuestion.category, isCorrect, exerciseMode);

    const en = getLanguage() === 'en';
    if (isCorrect) {
      setSessionCorrectCount((c) => c + 1);
      setMiyoMood('happy');
      setMiyoSpeech(
        en
          ? `Bravo! You nailed every single pitch (${currentQuestion.answerTitle}).`
          : `Mükemmel! Tüm sesleri (${currentQuestion.answerTitle}) eksiksiz yakaladın.`
      );
      setFeedback({
        isCorrect: true,
        selectedNotes: userSorted,
        headline: `${en ? 'Correct' : 'Doğru'} · ${currentQuestion.answerTitle}`,
        detail: currentQuestion.theoryDetail,
      });
      pianoSynth.playCrowdApplause(0.02);
      triggerCorrectCelebration(false);
    } else {
      setMiyoMood('hint');
      setMiyoSpeech(buildWrongMultiNoteExplanation(userSorted, targetSorted, true));
      setFeedback({
        isCorrect: false,
        selectedNotes: userSorted,
        headline: `${en ? 'Target Notes:' : 'Doğru Sesler:'} ${currentQuestion.answerTitle}`,
        detail: currentQuestion.theoryDetail,
      });
      triggerWrongFeedback();
      wrongReplayCancelRef.current?.();
      const replayQuestion = currentQuestion;
      wrongReplayCancelRef.current = pianoSynth.playCrowdAww(0.02, () => {
        wrongReplayCancelRef.current = null;
        playQuestionAudio(replayQuestion, 'slow_melodic');
      });
    }
  }, [currentQuestion, exerciseMode, feedback, playQuestionAudio, recordAttempt, selectedNotes, triggerCorrectCelebration, triggerWrongFeedback]);

  // Level 6: Interactive Dictation Handlers
  const placeDictationNote = useCallback(
    (slotIndex: number, midi: number) => {
      if (!currentQuestion || currentQuestion.kind !== 'dictation' || feedback) return;
      setDictationNotes((prev) => {
        const next = [...prev];
        next[slotIndex] = midi;
        return next;
      });
    },
    [currentQuestion, feedback]
  );

  const clearDictationNotes = useCallback(() => {
    if (!currentQuestion || feedback) return;
    setDictationNotes(Array.from({ length: currentQuestion.targetNoteCount ?? 3 }, () => null));
  }, [currentQuestion, feedback]);

  const playUserDictation = useCallback(() => {
    const valid = dictationNotes.filter((n): n is number => n !== null);
    if (valid.length === 0) return;
    clearPlayTimer();
    setIsPlayingAudio(true);
    const ms = pianoSynth.playMelodic(valid, {
      stepSec: 0.56,
      noteDurationSec: 1.0,
      onHighlight: (midis) => setPlayingNotes(midis),
    });
    playEndTimerRef.current = window.setTimeout(() => {
      setIsPlayingAudio(false);
      setPlayingNotes([]);
    }, ms + 60);
  }, [clearPlayTimer, dictationNotes]);

  const submitDictationAnswer = useCallback(() => {
    if (!currentQuestion || currentQuestion.kind !== 'dictation' || feedback) return;
    if (dictationNotes.some((n) => n === null)) return;

    const userSeq = dictationNotes as number[];
    const isCorrect =
      userSeq.length === currentQuestion.notes.length &&
      userSeq.every((midi, idx) => midi === currentQuestion.notes[idx]);

    recordAttempt(currentQuestion.levelId, currentQuestion.category, isCorrect, exerciseMode);

    const en = getLanguage() === 'en';
    if (isCorrect) {
      setSessionCorrectCount((c) => c + 1);
      setMiyoMood('happy');
      setMiyoSpeech(
        en
          ? `Flawless dictation! You wrote ${currentQuestion.answerTitle} cleanly onto the stave.`
          : `Kusursuz dikte! ${currentQuestion.answerTitle} ezgisini dizeğe eksiksiz yazdın.`
      );
      setFeedback({
        isCorrect: true,
        selectedNotes: userSeq,
        headline: `${en ? 'Exact Dictation' : 'Doğru Dikte'} · ${currentQuestion.answerTitle}`,
        detail: currentQuestion.theoryDetail,
      });
      pianoSynth.playCrowdApplause(0.02);
      triggerCorrectCelebration(false);
    } else {
      setMiyoMood('hint');
      setMiyoSpeech(buildWrongDictationExplanation(userSeq, currentQuestion.notes, true));
      setFeedback({
        isCorrect: false,
        selectedNotes: userSeq,
        headline: `${en ? 'Melody:' : 'Doğru Ezgi:'} ${currentQuestion.answerTitle}`,
        detail: currentQuestion.theoryDetail,
      });
      triggerWrongFeedback();
      wrongReplayCancelRef.current?.();
      const replayQuestion = currentQuestion;
      wrongReplayCancelRef.current = pianoSynth.playCrowdAww(0.02, () => {
        wrongReplayCancelRef.current = null;
        playQuestionAudio(replayQuestion, 'slow_melodic');
      });
    }
  }, [currentQuestion, dictationNotes, exerciseMode, feedback, playQuestionAudio, recordAttempt, triggerCorrectCelebration, triggerWrongFeedback]);

  // Level 7: Rhythm Repetition Evaluation Handler
  const submitRhythmEvaluation = useCallback(
    (result: RhythmEvaluationResult) => {
      if (!currentQuestion || currentQuestion.kind !== 'rhythm' || feedback) return;

      recordAttempt(currentQuestion.levelId, currentQuestion.category, result.isCorrect, exerciseMode);

      const en = getLanguage() === 'en';
      if (result.isCorrect) {
        setSessionCorrectCount((c) => c + 1);
        setMiyoMood('happy');
        setMiyoSpeech(
          en
            ? `Awesome groove! You locked in ${currentQuestion.answerTitle} with ${result.accuracyPercent}% timing accuracy.`
            : `Harika ritim duygusu! %${result.accuracyPercent} zamanlama uyumuyla ${currentQuestion.answerTitle} tartımını yakaladın.`
        );
        setFeedback({
          isCorrect: true,
          headline: en
            ? `Correct · ${result.accuracyPercent}% Timing Match`
            : `Doğru · %${result.accuracyPercent} Zamanlama Uyumu`,
          detail: currentQuestion.theoryDetail,
        });
        pianoSynth.playCrowdApplause(0.02);
        triggerCorrectCelebration(false);
      } else {
        setMiyoMood('hint');
        setMiyoSpeech(
          buildWrongRhythmExplanation(
            currentQuestion,
            result.userBeats.length,
            result.matchedCount,
            result.expectedCount,
            result.accuracyPercent
          )
        );
        setFeedback({
          isCorrect: false,
          headline: en
            ? `${result.accuracyPercent}% Match (${result.matchedCount}/${result.expectedCount} hits) · ${currentQuestion.answerTitle}`
            : `%${result.accuracyPercent} Uyum (${result.matchedCount}/${result.expectedCount} vuruş) · ${currentQuestion.answerTitle}`,
          detail: currentQuestion.theoryDetail,
        });
        triggerWrongFeedback();
        wrongReplayCancelRef.current?.();
        const replayQuestion = currentQuestion;
        wrongReplayCancelRef.current = pianoSynth.playCrowdAww(0.02, () => {
          wrongReplayCancelRef.current = null;
          playQuestionAudio(replayQuestion, 'slow_melodic');
        });
      }
    },
    [currentQuestion, exerciseMode, feedback, playQuestionAudio, recordAttempt, triggerCorrectCelebration, triggerWrongFeedback]
  );

  const advanceToNextQuestionInternal = useCallback(() => {
    if (!currentQuestion) return;
    const levelDef = curriculumRepository.getLevel(activeLevelId);

    if (exerciseMode === 'exam' && questionIndex + 1 >= levelDef.examQuestionCount) {
      const score = sessionCorrectCount;
      const total = levelDef.examQuestionCount;
      const percentage = Math.round((score / total) * 100);
      const passed = score / total >= levelDef.examPassThreshold;

      let newlyUnlockedLevel: LevelId | null = null;
      if (passed && activeLevelId < MAX_LEVEL_ID && progress.unlockedLevel <= activeLevelId) {
        newlyUnlockedLevel = (activeLevelId + 1) as LevelId;
      }

      setProgress((old) => {
        const oldLvl = old.levels[activeLevelId];
        const nextUnlocked =
          passed && activeLevelId < MAX_LEVEL_ID
            ? (Math.max(old.unlockedLevel, activeLevelId + 1) as LevelId)
            : old.unlockedLevel;

        return {
          ...old,
          unlockedLevel: nextUnlocked,
          levels: {
            ...old.levels,
            [activeLevelId]: {
              ...oldLvl,
              examAttempts: oldLvl.examAttempts + 1,
              bestExamScore: Math.max(oldLvl.bestExamScore, score),
              examPassed: oldLvl.examPassed || passed,
            },
          },
        };
      });
      markProgressDirty(true);

      setExamSummary({
        levelId: activeLevelId,
        score,
        total,
        percentage,
        passed,
        newlyUnlockedLevel,
      });

      const en = getLanguage() === 'en';
      if (passed) {
        setMiyoMood('happy');
        setMiyoSpeech(
          en
            ? newlyUnlockedLevel
              ? `Congratulations! You passed the Level Exam with ${percentage}% and unlocked Level ${String(newlyUnlockedLevel).padStart(2, '0')}!`
              : `Bravo! You mastered this level with ${percentage}% accuracy.`
            : newlyUnlockedLevel
              ? `Tebrikler! %${percentage} başarıyla Bölüm Sonu Testini geçtin ve Seviye ${String(newlyUnlockedLevel).padStart(2, '0')} açıldı!`
              : `Harika! %${percentage} başarıyla bölümü ustalıkla tamamladın.`
        );
        pianoSynth.playCrowdApplause(0.02);
        triggerCorrectCelebration(true);
      } else {
        setMiyoMood('hint');
        setMiyoSpeech(
          en
            ? `You scored ${percentage}% on this attempt. You need 80% to pass — let’s practice a bit and give it another go!`
            : `Bu denemede %${percentage} yaptın. Başarı için %80 gerekiyor; biraz pratik yapıp tekrar deneyelim!`
        );
        pianoSynth.playCrowdAww(0.02);
      }
      return;
    }

    const prevKey = currentQuestion.correctOptionId;
    loadNewQuestion(activeLevelId, questionIndex + 1, prevKey, true);
  }, [
    activeLevelId,
    currentQuestion,
    exerciseMode,
    loadNewQuestion,
    markProgressDirty,
    progress.unlockedLevel,
    questionIndex,
    sessionCorrectCount,
    triggerCorrectCelebration,
  ]);

  useEffect(() => {
    advanceToNextQuestionRef.current = advanceToNextQuestionInternal;
  }, [advanceToNextQuestionInternal]);

  const goToNextQuestion = useCallback(() => {
    if (!currentQuestion) return;
    // Cancel any pending wrong-answer slow replay so it never overlaps the next question
    if (wrongReplayCancelRef.current) {
      wrongReplayCancelRef.current();
      wrongReplayCancelRef.current = null;
    }
    // If already queued to advance once applause/aww ends, ignore duplicate clicks
    if (pendingNextCancelRef.current) return;

    if (pianoSynth.isCrowdReactionPlaying()) {
      pendingNextCancelRef.current = pianoSynth.whenCrowdReactionEnds(() => {
        pendingNextCancelRef.current = null;
        advanceToNextQuestionRef.current();
      });
      return;
    }
    advanceToNextQuestionInternal();
  }, [advanceToNextQuestionInternal, currentQuestion]);

  const skipCurrentQuestion = useCallback(() => {
    // Strictly allowed only in visual reading Practice mode before answering (never in Exam mode)
    if (exerciseMode !== 'practice' || !currentQuestion || feedback) return;
    const isSkippable =
      currentQuestion.kind === 'note_reading' ||
      currentQuestion.kind === 'key_signature' ||
      (currentQuestion.kind === 'dynamics_articulation' &&
        Boolean(currentQuestion.expressivePhrase?.visualOnly));
    if (!isSkippable) return;

    pianoSynth.stopAll();
    clearPlayTimer();
    setIsPlayingAudio(false);
    setPlayingNotes([]);
    const prevKey = currentQuestion.correctOptionId;
    loadNewQuestion(activeLevelId, questionIndex + 1, prevKey, true);
  }, [
    activeLevelId,
    clearPlayTimer,
    currentQuestion,
    exerciseMode,
    feedback,
    loadNewQuestion,
    questionIndex,
  ]);

  const retryCurrentQuestion = useCallback(() => {
    // Strictly allowed only in Ritim & Ölçü Practice mode after answering (never in Exam mode)
    if (exerciseMode !== 'practice' || !currentQuestion || !feedback) return;
    if (currentQuestion.kind !== 'rhythm' && currentQuestion.kind !== 'time_signature') return;

    pianoSynth.stopAll();
    pianoSynth.stopCrowdReaction();
    clearPlayTimer();
    setIsPlayingAudio(false);
    setPlayingNotes([]);
    setRhythmCountInBeat(-1);
    setRhythmPatternBeat(-1);
    setActiveMeasureNoteIndex(-1);
    setFeedback(null);
    setQuestionRetryNonce((n) => n + 1);
    setMiyoMood('idle');
    const en = getLanguage() === 'en';
    setMiyoSpeech(
      en
        ? currentQuestion.kind === 'rhythm'
          ? 'Let’s try that same rhythm again! Listen once more or jump straight into “Repeat Rhythm”.'
          : 'Let’s try this bar again! Add up the note values and pick 2/4, 3/4, or 4/4.'
        : currentQuestion.kind === 'rhythm'
          ? 'Haydi aynı tartımı tekrar deneyelim! İstersen önce dinle, istersen hemen Tartımı Tekrarla’ya bas.'
          : 'Haydi aynı ölçüyü tekrar deneyelim! Nota değerlerini toplayıp 2/4, 3/4 veya 4/4 seç.'
    );
  }, [clearPlayTimer, currentQuestion, exerciseMode, feedback]);

  const playReferencePitch = useCallback((midi: number) => {
    pianoSynth.playNote(midi, 1.35, 0, 0.72);
    setPlayingNotes([midi]);
    window.setTimeout(() => setPlayingNotes([]), 900);
  }, []);

  const resetProgress = useCallback(() => {
    pianoSynth.stopAll();
    pianoSynth.stopCrowdReaction();
    clearPlayTimer();
    const fresh = createInitialProgress();
    setProgress(fresh);
    markProgressDirty(true);
    setActiveLevelId(1);
    setExerciseMode('practice');
    setExamSummary(null);
    setCurrentQuestion(null);
    setShowLevelIntro(true);
    setLiveAnswerStreak(0);
    setMiyoMood('talking');
    setMiyoSpeech(
      getLanguage() === 'en'
        ? 'Your progress has been reset. Ready for a fresh conservatory start!'
        : 'Tüm ilerlemen sıfırlandı. Taze bir başlangıç yapmaya hazırız!'
    );
  }, [clearPlayTimer, markProgressDirty]);

  return {
    authReady,
    authBusy,
    authError,
    profileName,
    activeProfileKey,
    isCloudSynced,
    pendingGoogleUser,
    localProfiles,
    activeLocalProfileId: localRegistry.activeProfileId,
    createAndActivateLocalProfile,
    selectLocalProfile,
    removeLocalProfile,
    signInWithGoogle,
    completeGoogleProfileSetup,
    cancelGooglePending,
    renameActiveProfile,
    switchToProfileSelection,

    activeTab,
    navigateTab,
    isMuted,
    toggleMute,
    levels,
    progress: effectiveProgress,
    resetProgress,

    activeLevelId,
    activeLevel,
    exerciseMode,
    showLevelIntro,
    currentQuestion,
    questionIndex,
    sessionCorrectCount,
    liveAnswerStreak,
    selectedNotes,
    dictationNotes,
    feedback,
    questionRetryNonce,
    examSummary,
    celebrationEvent,
    startLevel,
    beginQuestionsFromIntro,
    playQuestionAudio,
    stopAudioPlayback,
    playReferencePitch,
    submitMultipleChoice,
    togglePianoSelectionNote,
    clearSelectedNotes,
    submitMultiNoteAnswer,
    placeDictationNote,
    clearDictationNotes,
    playUserDictation,
    submitDictationAnswer,
    submitRhythmEvaluation,
    goToNextQuestion,
    skipCurrentQuestion,
    retryCurrentQuestion,
    recordAttempt,
    recordExamCompletion,

    miyoMood,
    setMiyoMood,
    miyoSpeech,
    setMiyoSpeech,
    playingNotes,
    activeChordIndex,
    rhythmCountInBeat,
    rhythmPatternBeat,
    activeMeasureNoteIndex,
    isPlayingAudio,
  };
}
