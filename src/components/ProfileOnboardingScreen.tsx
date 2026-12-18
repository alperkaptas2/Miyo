import React, { useEffect, useState } from 'react';
import { ArrowRight, Cloud, Loader2, Lock, Sparkles, Trash2, UserPlus } from 'lucide-react';
import {
  isValidProfileName,
  PROFILE_NAME_MAX_LENGTH,
  PROFILE_NAME_MIN_LENGTH,
  sanitizeProfileName,
} from '../firebase';
import { formatPercent, setLanguage, useLanguage } from '../i18n';
import { getProfileInitials, LocalStudentProfile } from '../store/profileStore';
import { MAX_LEVEL_ID } from '../types/music';
import { MiyoCatMascot } from './MiyoCatMascot';
import { TrebleClefIcon } from './TrebleClefIcon';

interface ProfileOnboardingScreenProps {
  /** True when user signed in with Google for the first time and needs to choose a MİYO profile name */
  pendingGoogleUser: {
    uid: string;
    suggestedName: string;
  } | null;
  authBusy: boolean;
  authError: string | null;
  localProfiles: LocalStudentProfile[];
  onCreateLocalProfile: (name: string) => void;
  onSelectLocalProfile: (profileId: string) => void;
  onDeleteLocalProfile: (profileId: string) => void;
  onGoogleSignIn: () => void;
  onCompleteGoogleProfile: (name: string) => void;
  onCancelGooglePending: () => void;
}

export const ProfileOnboardingScreen: React.FC<ProfileOnboardingScreenProps> = ({
  pendingGoogleUser,
  authBusy,
  authError,
  localProfiles,
  onCreateLocalProfile,
  onSelectLocalProfile,
  onDeleteLocalProfile,
  onGoogleSignIn,
  onCompleteGoogleProfile,
  onCancelGooglePending,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const [nameInput, setNameInput] = useState<string>(pendingGoogleUser?.suggestedName ?? '');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (pendingGoogleUser?.suggestedName) {
      setNameInput(sanitizeProfileName(pendingGoogleUser.suggestedName));
      setValidationError(null);
    }
  }, [pendingGoogleUser]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeProfileName(nameInput);
    if (!isValidProfileName(cleaned)) {
      setValidationError(
        en
          ? `Please enter a profile name (${PROFILE_NAME_MIN_LENGTH}–${PROFILE_NAME_MAX_LENGTH} characters).`
          : `Lütfen en az ${PROFILE_NAME_MIN_LENGTH}, en fazla ${PROFILE_NAME_MAX_LENGTH} karakterlik bir profil ismi gir.`
      );
      return;
    }
    setValidationError(null);
    if (pendingGoogleUser) {
      onCompleteGoogleProfile(cleaned);
    } else {
      onCreateLocalProfile(cleaned);
    }
  };

  const miyoGreeting = pendingGoogleUser
    ? en
      ? 'You are connected with Google! Choose your conservatory profile name below — you will start fresh and all the locked levels you unlock will stay synced across your devices.'
      : 'Google hesabınla bağlandın! Aşağıya profil ismini yaz; sıfırdan başlayıp ilerledikçe açtığın tüm bölümler cihazların arasında güvenle saklanacak.'
    : en
      ? 'Welcome! I’m Miyo, your conservatory guide. Enter your profile name to start fresh, track your ear-training progress, and unlock locked levels step by step.'
      : 'Hoş geldin! Ben Miyo, konservatuvar rehberin. Sıfırdan başlayıp kendi ilerlemeni görmek ve ilerledikçe kapalı bölümleri açmak için profil ismini gir.';

  return (
    <div className="min-h-[100dvh] w-full bg-[#0F172A] text-[#F8F6F1] flex flex-col overflow-y-auto">
      {/* Compact Header with Brand & TR | EN Language Switcher */}
      <header className="shrink-0 pt-safe border-b border-[#F8F6F1]/8 bg-[#0B1221]/92 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/35 flex items-center justify-center text-[#FBBF24] shrink-0">
              <TrebleClefIcon className="w-4 h-5" />
            </span>
            <div className="leading-tight min-w-0">
              <div className="font-editorial text-lg font-semibold tracking-tight text-[#F8F6F1]">
                MİYO
              </div>
              <div className="text-[11px] text-[#94A3B8] truncate">
                {en
                  ? 'Musical Ear Training, Writing & Sight-Reading'
                  : 'Müzikal İşitme, Yazma, Okuma'}
              </div>
            </div>
          </div>

          <div
            role="group"
            aria-label={en ? 'Language selector' : 'Dil seçici'}
            className="inline-flex items-center p-0.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/10 shrink-0"
          >
            <button
              type="button"
              onClick={() => setLanguage('tr')}
              aria-pressed={lang === 'tr'}
              className={`min-h-[28px] px-2 rounded-[9px] text-[11px] font-mono font-semibold tracking-wide transition-all ${
                lang === 'tr'
                  ? 'bg-[#F59E0B]/24 text-[#FCD34D] shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]'
                  : 'text-[#94A3B8] hover:text-[#F8F6F1]'
              }`}
            >
              TR
            </button>
            <span aria-hidden="true" className="text-[#475569] text-[10px] select-none px-0.5">
              |
            </span>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={lang === 'en'}
              className={`min-h-[28px] px-2 rounded-[9px] text-[11px] font-mono font-semibold tracking-wide transition-all ${
                lang === 'en'
                  ? 'bg-[#F59E0B]/24 text-[#FCD34D] shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]'
                  : 'text-[#94A3B8] hover:text-[#F8F6F1]'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Onboarding Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-xl space-y-5">
          <section className="card-atelier rounded-[26px] p-5 sm:p-7 space-y-5 border border-[#F59E0B]/20 shadow-[0_24px_64px_rgba(2,6,23,0.55)]">
            <MiyoCatMascot
              mood="talking"
              speech={miyoGreeting}
              size="sm"
              layout="horizontal"
              accentLabel={
                pendingGoogleUser
                  ? en
                    ? 'Cloud Profile Setup'
                    : 'Bulut Profil Kurulumu'
                  : en
                    ? 'Miyo · Conservatory Guide'
                    : 'Miyo · Konservatuvar Rehberi'
              }
            />

            <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
              <div className="space-y-1.5">
                <label
                  htmlFor="miyo-profile-name-input"
                  className="block text-xs font-medium tracking-wide text-[#CBD5E1]"
                >
                  {pendingGoogleUser
                    ? en
                      ? 'Your Conservatory Profile Name'
                      : 'Konservatuvar Profil İsmin'
                    : en
                      ? 'Profile Name'
                      : 'Profil İsmi'}
                </label>
                <div className="relative">
                  <input
                    id="miyo-profile-name-input"
                    type="text"
                    value={nameInput}
                    maxLength={PROFILE_NAME_MAX_LENGTH}
                    autoFocus
                    disabled={authBusy}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder={en ? 'e.g. Emma, Lucas, Alper…' : 'Örn: Zeynep, Mert, Alper…'}
                    className="w-full min-h-[48px] px-4 pr-14 rounded-xl bg-[#0B1221] border border-[#F8F6F1]/14 text-[#F8F6F1] placeholder:text-[#64748B] text-base focus:outline-none focus:border-[#F59E0B]/70 focus:ring-2 focus:ring-[#F59E0B]/20 transition-all select-text"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono tabular-nums text-[#64748B]">
                    {sanitizeProfileName(nameInput).length}/{PROFILE_NAME_MAX_LENGTH}
                  </span>
                </div>

                {validationError && (
                  <p className="text-xs text-[#FB7185]">{validationError}</p>
                )}
                {authError && (
                  <p className="text-xs text-[#FB7185]">{authError}</p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  disabled={authBusy}
                  className="btn-gold flex-1 min-h-[48px] px-5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {authBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  <span>
                    {pendingGoogleUser
                      ? en
                        ? 'Save Profile & Start'
                        : 'Profili Kaydet ve Başla'
                      : en
                        ? 'Start Learning'
                        : 'Eğitime Başla'}
                  </span>
                  {!authBusy && <ArrowRight className="w-4 h-4" />}
                </button>

                {pendingGoogleUser && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onCancelGooglePending}
                    className="btn-surface min-h-[48px] px-4 rounded-xl text-xs font-medium text-[#CBD5E1]"
                  >
                    {en ? 'Back' : 'Geri Dön'}
                  </button>
                )}
              </div>
            </form>

            {/* Cloud Sync Option via Google Auth */}
            {!pendingGoogleUser && (
              <div className="pt-2 border-t border-[#F8F6F1]/8 space-y-2.5">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onGoogleSignIn}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#152036] hover:bg-[#1A2942] border border-[#F8F6F1]/12 hover:border-[#F59E0B]/35 text-sm font-medium text-[#F8F6F1] inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-60"
                >
                  {authBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#F59E0B]" />
                  ) : (
                    <Cloud className="w-4 h-4 text-[#38BDF8]" />
                  )}
                  <span>
                    {en
                      ? 'Continue with Google (Sync Across Devices)'
                      : 'Google ile Giriş Yap (Cihazlar Arası Bulut Kaydı)'}
                  </span>
                </button>

                <div className="flex items-center justify-center gap-4 text-[11px] text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#F59E0B]" />
                    {en ? 'Personal progress report' : 'Kişisel gelişim karnesi'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[#34D399]" />
                    {en ? 'Unlock levels step by step' : 'Bölümleri testle aç'}
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Existing Local Profiles on This Device */}
          {!pendingGoogleUser && localProfiles.length > 0 && (
            <section className="card-atelier rounded-[22px] p-4 sm:p-5 space-y-3 border border-[#F8F6F1]/8">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold tracking-wide uppercase text-[#94A3B8]">
                  {en ? 'Continue an Existing Profile' : 'Kayıtlı Profilden Devam Et'}
                </h2>
                <span className="text-[11px] font-mono text-[#64748B]">
                  {localProfiles.length}
                </span>
              </div>

              <div className="space-y-2">
                {localProfiles.map((prof) => {
                  const acc =
                    prof.progress.totalAnswered > 0
                      ? Math.round((prof.progress.totalCorrect / prof.progress.totalAnswered) * 100)
                      : null;
                  const passedCount = Object.values(prof.progress.levels).filter(
                    (l) => l.examPassed
                  ).length;

                  return (
                    <div
                      key={prof.id}
                      className="flex items-center gap-2 rounded-xl bg-[#0B1221]/80 border border-[#F8F6F1]/8 hover:border-[#F59E0B]/35 transition-colors p-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectLocalProfile(prof.id)}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left"
                      >
                        <span className="w-9 h-9 rounded-xl bg-[#F59E0B]/16 border border-[#F59E0B]/30 text-[#FCD34D] text-xs font-mono font-bold flex items-center justify-center shrink-0">
                          {getProfileInitials(prof.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#F8F6F1] truncate">
                            {prof.name}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums flex items-center gap-2">
                            <span>
                              {en
                                ? `Level ${prof.progress.unlockedLevel}/${MAX_LEVEL_ID}`
                                : `Seviye ${prof.progress.unlockedLevel}/${MAX_LEVEL_ID}`}
                            </span>
                            {passedCount > 0 && (
                              <span className="text-[#34D399]">
                                · {passedCount} {en ? 'passed' : 'geçildi'}
                              </span>
                            )}
                            {acc !== null && <span>· {formatPercent(acc, lang)}</span>}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#F59E0B] shrink-0" />
                      </button>

                      {confirmDeleteId === prof.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteLocalProfile(prof.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#F43F5E]/20 border border-[#F43F5E]/40 text-[11px] font-semibold text-[#FDA4AF] shrink-0"
                        >
                          {en ? 'Remove' : 'Sil'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(prof.id)}
                          aria-label={en ? `Remove ${prof.name}` : `${prof.name} profilini sil`}
                          className="w-8 h-8 rounded-lg hover:bg-[#F43F5E]/12 text-[#64748B] hover:text-[#FB7185] flex items-center justify-center shrink-0 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
