import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Cloud,
  HardDrive,
  Loader2,
  LogOut,
  Pencil,
  UserPlus,
  X,
} from 'lucide-react';
import {
  isValidProfileName,
  PROFILE_NAME_MAX_LENGTH,
  PROFILE_NAME_MIN_LENGTH,
  sanitizeProfileName,
} from '../firebase';
import { formatPercent, useLanguage } from '../i18n';
import { getProfileInitials, LocalStudentProfile } from '../store/profileStore';
import { UserProgress } from '../types/music';

interface ProfileManagerModalProps {
  open: boolean;
  onClose: () => void;
  profileName: string;
  isCloudSynced: boolean;
  progress: UserProgress;
  localProfiles: LocalStudentProfile[];
  activeLocalProfileId: string | null;
  authBusy: boolean;
  authError: string | null;
  onRenameProfile: (nextName: string) => Promise<void> | void;
  onCreateLocalProfile: (name: string) => void;
  onSelectLocalProfile: (profileId: string) => void;
  onGoogleSignIn: () => void;
  onSwitchToOnboarding: () => void;
}

export const ProfileManagerModal: React.FC<ProfileManagerModalProps> = ({
  open,
  onClose,
  profileName,
  isCloudSynced,
  progress,
  localProfiles,
  activeLocalProfileId,
  authBusy,
  authError,
  onRenameProfile,
  onCreateLocalProfile,
  onSelectLocalProfile,
  onGoogleSignIn,
  onSwitchToOnboarding,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profileName);
  const [creatingNew, setCreatingNew] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (!open) return null;

  const accuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : null;
  const passedCount = Object.values(progress.levels).filter((l) => l.examPassed).length;
  const otherLocalProfiles = localProfiles.filter((p) => p.id !== activeLocalProfileId);

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeProfileName(draftName);
    if (!isValidProfileName(cleaned)) {
      setFormError(
        en
          ? `Name must be ${PROFILE_NAME_MIN_LENGTH}–${PROFILE_NAME_MAX_LENGTH} characters.`
          : `İsim ${PROFILE_NAME_MIN_LENGTH}–${PROFILE_NAME_MAX_LENGTH} karakter olmalıdır.`
      );
      return;
    }
    setFormError(null);
    await onRenameProfile(cleaned);
    setEditingName(false);
  };

  const handleCreateNewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeProfileName(newProfileName);
    if (!isValidProfileName(cleaned)) {
      setFormError(
        en
          ? `Name must be ${PROFILE_NAME_MIN_LENGTH}–${PROFILE_NAME_MAX_LENGTH} characters.`
          : `İsim ${PROFILE_NAME_MIN_LENGTH}–${PROFILE_NAME_MAX_LENGTH} karakter olmalıdır.`
      );
      return;
    }
    setFormError(null);
    setNewProfileName('');
    setCreatingNew(false);
    onCreateLocalProfile(cleaned);
    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020617]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={en ? 'Student Profile' : 'Öğrenci Profili'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[24px] bg-[#111B30] border border-[#F8F6F1]/12 shadow-2xl p-5 space-y-4 text-[#F8F6F1] max-h-[90dvh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-editorial text-lg font-semibold text-[#F8F6F1]">
            {en ? 'Student Profile' : 'Öğrenci Profili'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={en ? 'Close' : 'Kapat'}
            className="w-8 h-8 rounded-xl bg-[#152036] border border-[#F8F6F1]/10 flex items-center justify-center text-[#94A3B8] hover:text-[#F8F6F1]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Profile Card */}
        <div className="rounded-2xl bg-[#0B1221] border border-[#F59E0B]/25 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="w-11 h-11 rounded-xl bg-[#F59E0B]/18 border border-[#F59E0B]/35 text-[#FCD34D] text-sm font-mono font-bold flex items-center justify-center shrink-0">
                {getProfileInitials(profileName)}
              </span>

              <div className="min-w-0 flex-1">
                {editingName ? (
                  <form onSubmit={handleSaveRename} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftName}
                      maxLength={PROFILE_NAME_MAX_LENGTH}
                      autoFocus
                      onChange={(e) => setDraftName(e.target.value)}
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-[#152036] border border-[#F59E0B]/50 text-sm text-[#F8F6F1] focus:outline-none select-text"
                    />
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="h-8 w-8 rounded-lg bg-[#10B981]/20 border border-[#10B981]/40 text-[#34D399] flex items-center justify-center shrink-0"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="text-base font-semibold text-[#F8F6F1] truncate">
                      {profileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(profileName);
                        setFormError(null);
                        setEditingName(true);
                      }}
                      aria-label={en ? 'Rename profile' : 'İsmi düzenle'}
                      className="p-1 rounded-lg text-[#94A3B8] hover:text-[#FCD34D]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                  {isCloudSynced ? (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span className="text-[#7DD3FC]">
                        {en ? 'Synced with Google Cloud' : 'Google Bulut ile Senkronize'}
                      </span>
                    </>
                  ) : (
                    <>
                      <HardDrive className="w-3.5 h-3.5 text-[#94A3B8]" />
                      <span>{en ? 'Saved on this device' : 'Bu cihazda kayıtlı'}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#F8F6F1]/8 text-center">
            <div>
              <div className="text-[10px] text-[#94A3B8]">
                {en ? 'Unlocked' : 'Açık Seviye'}
              </div>
              <div className="text-sm font-mono font-semibold text-[#FCD34D] tabular-nums">
                {progress.unlockedLevel}/11
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#94A3B8]">
                {en ? 'Exams Passed' : 'Geçilen Test'}
              </div>
              <div className="text-sm font-mono font-semibold text-[#34D399] tabular-nums">
                {passedCount}/11
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#94A3B8]">
                {en ? 'Accuracy' : 'Doğruluk'}
              </div>
              <div className="text-sm font-mono font-semibold text-[#F8F6F1] tabular-nums">
                {accuracy !== null ? formatPercent(accuracy, lang) : '—'}
              </div>
            </div>
          </div>
        </div>

        {(formError || authError) && (
          <p className="text-xs text-[#FB7185]">{formError || authError}</p>
        )}

        {/* Link Google Cloud Sync if currently local */}
        {!isCloudSynced && (
          <button
            type="button"
            disabled={authBusy}
            onClick={onGoogleSignIn}
            className="w-full min-h-[42px] px-4 rounded-xl bg-[#152036] hover:bg-[#1B2A47] border border-[#38BDF8]/30 text-xs font-semibold text-[#BAE6FD] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {authBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Cloud className="w-4 h-4 text-[#38BDF8]" />
            )}
            <span>
              {en
                ? 'Sign in with Google to Sync Progress'
                : 'İlerlemeyi Bulutta Saklamak için Google ile Bağlan'}
            </span>
          </button>
        )}

        {/* Quick New Profile Form (Starts Fresh at Level 01) */}
        {creatingNew ? (
          <form
            onSubmit={handleCreateNewSubmit}
            className="rounded-2xl bg-[#0B1221] border border-[#F8F6F1]/10 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-medium text-[#CBD5E1]">
              {en
                ? 'New Student Profile (Starts from Scratch)'
                : 'Yeni Öğrenci Profili (Sıfırdan Başlar)'}
            </div>
            <input
              type="text"
              value={newProfileName}
              maxLength={PROFILE_NAME_MAX_LENGTH}
              autoFocus
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder={en ? 'Enter profile name…' : 'Profil ismini gir…'}
              className="w-full h-10 px-3 rounded-xl bg-[#152036] border border-[#F8F6F1]/14 text-sm text-[#F8F6F1] placeholder:text-[#64748B] focus:outline-none focus:border-[#F59E0B]/60 select-text"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="btn-gold flex-1 h-9 rounded-xl text-xs font-semibold"
              >
                {en ? 'Create & Start' : 'Oluştur ve Başla'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingNew(false);
                  setFormError(null);
                }}
                className="btn-surface h-9 px-3 rounded-xl text-xs text-[#CBD5E1]"
              >
                {en ? 'Cancel' : 'Vazgeç'}
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setCreatingNew(true);
              setFormError(null);
            }}
            className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#152036] hover:bg-[#1A2942] border border-[#F8F6F1]/10 text-xs font-semibold text-[#F8F6F1] inline-flex items-center justify-center gap-2 transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>
              {en ? 'Add New Profile (Start from Scratch)' : 'Yeni Profil Oluştur (Sıfırdan Başla)'}
            </span>
          </button>
        )}

        {/* Other Saved Local Profiles */}
        {otherLocalProfiles.length > 0 && (
          <div className="space-y-2 pt-1 border-t border-[#F8F6F1]/8">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
              {en ? 'Switch Saved Profile' : 'Diğer Kayıtlı Profiller'}
            </div>
            <div className="space-y-1.5">
              {otherLocalProfiles.map((prof) => (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => {
                    onSelectLocalProfile(prof.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#0B1221]/75 hover:bg-[#152036] border border-[#F8F6F1]/8 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[#F59E0B]/14 text-[#FCD34D] text-[11px] font-mono font-bold flex items-center justify-center shrink-0">
                      {getProfileInitials(prof.name)}
                    </span>
                    <span className="text-sm font-medium text-[#F8F6F1] truncate">
                      {prof.name}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#94A3B8] shrink-0">
                    {en ? `Lvl ${prof.progress.unlockedLevel}/11` : `Sev. ${prof.progress.unlockedLevel}/11`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Switch / Sign Out Footer */}
        <div className="pt-2 border-t border-[#F8F6F1]/8">
          <button
            type="button"
            disabled={authBusy}
            onClick={() => {
              onSwitchToOnboarding();
              onClose();
            }}
            className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#F43F5E]/10 hover:bg-[#F43F5E]/18 border border-[#F43F5E]/25 text-xs font-semibold text-[#FDA4AF] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>
              {isCloudSynced
                ? en
                  ? 'Sign Out & Switch Profile'
                  : 'Çıkış Yap ve Profil Değiştir'
                : en
                  ? 'Back to Profile Selection'
                  : 'Profil Giriş Ekranına Dön'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
