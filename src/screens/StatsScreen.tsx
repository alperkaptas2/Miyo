import React, { useState } from 'react';
import { Award, CheckCircle2, Lock, RotateCcw } from 'lucide-react';
import { MiyoCatMascot } from '../components/MiyoCatMascot';
import { formatPercent, Language, useLanguage } from '../i18n';
import { LevelDefinition, SkillCategory, UserProgress } from '../types/music';

interface StatsScreenProps {
  profileName?: string;
  levels: LevelDefinition[];
  progress: UserProgress;
  onResetProgress: () => void;
}

function getCategoryLabels(lang: Language): Record<SkillCategory, string> {
  if (lang === 'en') {
    return {
      note_reading: 'Sight-Reading (Treble & Bass Clef)',
      rhythm: 'Rhythm Repetition & Time Signatures',
      consonance_dissonance: 'Consonance & Dissonance',
      basic_intervals: 'Basic Intervals (2nds & 3rds)',
      perfect_intervals: '4ths & 5ths Intervals',
      wide_intervals: 'Wide Intervals (6ths, 7ths & Octave)',
      key_signatures: 'Key Signatures & Circle of Fifths',
      scales: 'Scales (Major, Minor, Pentatonic & Whole-Tone)',
      modes: 'Musical Modes (7 Church Modes)',
      multi_note: 'Multi-Note Ear Training (2 & 3 Notes)',
      dictation: 'Melodic Dictation (Staff Writing)',
      multi_clef_reading: 'Four Clefs (Treble · Alto · Tenor · Bass)',
      chords: 'Chord Recognition & Inversions',
      cadences: 'Harmonic Cadences',
      dynamics_articulation: 'Dynamics & Articulation',
      bass_dictation: 'Bass Clef & Extended Dictation',
      four_note_chords: '4-Voice Multi-Note Ear Training',
      harmonic_progressions: 'Harmonic Progressions',
    };
  }
  return {
    note_reading: 'Nota Okuma (Sol & Fa Anahtarı)',
    rhythm: 'Ritim Tekrarı ve Ölçü Sayısı',
    consonance_dissonance: 'Konsonans ve Disonans',
    basic_intervals: "Temel Aralıklar (2'li & 3'lü)",
    perfect_intervals: "4'lü ve 5'li Aralıklar",
    wide_intervals: "Geniş Aralıklar (6'lı, 7'li & 8'li)",
    key_signatures: 'Donanım ve Ton Bulma',
    scales: 'Gamlar (Majör, Minör, Pentatonik & Tam Ton)',
    modes: 'Modlar (7 Kilise Modu)',
    multi_note: 'Çoklu Ses İşitme (2 ve 3 Ses)',
    dictation: 'Ezgi Diktesi (Dizeğe Yazma)',
    multi_clef_reading: 'Dört Anahtar (Sol · Alto · Tenor · Fa)',
    chords: 'Akor Tanıma ve Çevrimler',
    cadences: 'Armonik Kadanslar',
    dynamics_articulation: 'Dinamik ve Artikülasyon',
    bass_dictation: 'Fa Anahtarı & İleri Dikte',
    four_note_chords: 'Dört Sesli Çoklu İşitme',
    harmonic_progressions: 'Akor Yürüyüşleri',
  };
}

export const StatsScreen: React.FC<StatsScreenProps> = ({
  profileName,
  levels,
  progress,
  onResetProgress,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const categoryLabels = getCategoryLabels(lang);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const accuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : 0;

  const passedCount = Object.values(progress.levels).filter((l) => l.examPassed).length;

  const miyoSummarySpeech =
    progress.totalAnswered === 0
      ? en
        ? 'No questions answered yet. Once you finish your first exercise, we will track all of your musical progress right here.'
        : 'Henüz çözülmüş soru bulunmuyor. İlk egzersizini tamamladığında tüm işitsel gelişimini burada takip edeceğiz.'
      : accuracy >= 85
        ? en
          ? `You have achieved ${formatPercent(accuracy, lang)} accuracy across ${progress.totalAnswered} questions so far! Your musical ear is coming into wonderful focus.`
          : `Şu ana kadar ${progress.totalAnswered} soruda ${formatPercent(accuracy, lang)} doğruluk yakaladın! Kulağın harika bir dengeye ulaşıyor.`
        : en
          ? `You have solved ${progress.totalAnswered} questions at ${formatPercent(accuracy, lang)} accuracy. Short, steady daily practice will sharpen your ear every day.`
          : `Toplam ${progress.totalAnswered} soru çözdün ve ${formatPercent(accuracy, lang)} doğruluktayız. Düzenli kısa pratiklerle her gün daha net duyacaksın.`;

  return (
    <div className="space-y-4 sm:space-y-5 mland:space-y-3.5">
      {/* Compact Miyo Coach Summary */}
      <section className="card-atelier rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-6 mland:p-3">
        <MiyoCatMascot
          mood={accuracy >= 80 && progress.totalAnswered > 0 ? 'happy' : 'idle'}
          speech={miyoSummarySpeech}
          size="sm"
          layout="horizontal"
          accentLabel={
            profileName
              ? `${profileName} · ${en ? 'Progress Summary' : 'Gelişim Özeti'}`
              : en
                ? 'Progress Summary'
                : 'Gelişim Özeti'
          }
        />
      </section>

      {/* Responsive 2x2 (portrait) / 4-Col (landscape & desktop) Metric Cards */}
      <section className="grid grid-cols-2 mland:grid-cols-4 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="card-atelier rounded-[20px] sm:rounded-[22px] p-3.5 sm:p-4 mland:p-3">
          <div className="text-[11px] text-[#94A3B8]">
            {en ? 'Total Questions' : 'Toplam Soru'}
          </div>
          <div className="mt-1 sm:mt-1.5 text-xl sm:text-3xl mland:text-xl font-semibold font-mono tabular-nums text-[#F8F6F1]">
            {progress.totalAnswered}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5 font-mono tabular-nums">
            {progress.totalCorrect} {en ? 'correct' : 'doğru'}
          </div>
        </div>

        <div className="card-atelier rounded-[20px] sm:rounded-[22px] p-3.5 sm:p-4 mland:p-3">
          <div className="text-[11px] text-[#94A3B8]">
            {en ? 'Overall Accuracy' : 'Genel Doğruluk'}
          </div>
          <div className="mt-1 sm:mt-1.5 text-xl sm:text-3xl mland:text-xl font-semibold font-mono tabular-nums text-[#E2C07D]">
            {progress.totalAnswered > 0 ? formatPercent(accuracy, lang) : '—'}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">
            {en ? 'All levels' : 'Tüm seviyeler'}
          </div>
        </div>

        <div className="card-atelier rounded-[20px] sm:rounded-[22px] p-3.5 sm:p-4 mland:p-3">
          <div className="text-[11px] text-[#94A3B8]">
            {en ? 'Best Streak' : 'En Uzun Seri'}
          </div>
          <div className="mt-1 sm:mt-1.5 text-xl sm:text-3xl mland:text-xl font-semibold font-mono tabular-nums text-[#F8F6F1]">
            {progress.bestAnswerStreak}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">
            {en ? 'Correct in a row' : 'Arka arkaya doğru'}
          </div>
        </div>

        <div className="card-atelier rounded-[20px] sm:rounded-[22px] p-3.5 sm:p-4 mland:p-3">
          <div className="text-[11px] text-[#94A3B8]">
            {en ? 'Completed' : 'Tamamlanan'}
          </div>
          <div className="mt-1 sm:mt-1.5 text-xl sm:text-3xl mland:text-xl font-semibold font-mono tabular-nums text-[#F8F6F1]">
            {passedCount}
            <span className="text-sm text-[#64748B] font-normal"> / {levels.length}</span>
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5 font-mono tabular-nums">
            {en ? `${progress.currentStreakDays}-day streak` : `${progress.currentStreakDays} günlük seri`}
          </div>
        </div>
      </section>

      {/* Two-Column Breakdown: Category Mastery + Level Exam Table */}
      <div className="grid grid-cols-1 mland:grid-cols-2 lg:grid-cols-12 gap-4 sm:gap-6">
        <section className="lg:col-span-6 card-atelier rounded-2xl sm:rounded-3xl p-4 sm:p-6 mland:p-4 space-y-4 sm:space-y-5">
          <div>
            <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#F8F6F1]">
              {en ? 'Mastery by Topic' : 'Konu Bazlı Hakimiyet'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              {en
                ? 'Your accuracy across every ear-training and reading discipline'
                : 'Her kulak eğitimi disiplinindeki doğruluk oranların'}
            </p>
          </div>

          <div className="space-y-3.5 sm:space-y-4">
            {(Object.keys(categoryLabels) as SkillCategory[]).map((cat) => {
              const stat = progress.categories[cat];
              const pct = stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : 0;
              return (
                <div key={cat} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="text-[#F8F6F1] font-medium truncate min-w-0">
                      {categoryLabels[cat]}
                    </span>
                    <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
                      {stat.attempts > 0
                        ? `${formatPercent(pct, lang)} · ${stat.correct}/${stat.attempts}`
                        : en
                          ? 'Not yet'
                          : 'Henüz yok'}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#070B13] border border-white/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        pct >= 80
                          ? 'bg-gradient-to-r from-[#10B981] to-[#34D399]'
                          : 'bg-gradient-to-r from-[#A68342] to-[#E2C07D]'
                      }`}
                      style={{ width: `${stat.attempts > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 card-atelier rounded-2xl sm:rounded-3xl p-4 sm:p-6 mland:p-4 space-y-4 sm:space-y-5">
          <div>
            <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#F8F6F1]">
              {en ? 'Level Exam Report Card' : 'Bölüm Sonu Testi Karnesi'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              {(() => {
                const total = levels[0]?.examQuestionCount ?? 20;
                const req = Math.ceil(total * (levels[0]?.examPassThreshold ?? 0.8));
                return en
                  ? `Passing threshold to advance: ${req}/${total} (${formatPercent(80, lang)})`
                  : `Seviye geçişi için gereken baraj: ${req}/${total} (${formatPercent(80, lang)})`;
              })()}
            </p>
          </div>

          <div className="divide-y divide-[#F8F6F1]/8">
            {levels.map((lvl) => {
              const lp = progress.levels[lvl.id];
              const isUnlocked = Boolean(lvl.alwaysUnlocked) || lvl.id <= progress.unlockedLevel;
              return (
                <div
                  key={lvl.id}
                  className="py-3 sm:py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="font-mono text-[#E2C07D]">{lvl.numberLabel}</span>
                      <span aria-hidden="true" className="text-[#475569]">
                        ·
                      </span>
                      <span>
                        {lp.practicedCount} {en ? 'practiced' : 'pratik'}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[#F8F6F1] mt-0.5 truncate">{lvl.title}</div>
                  </div>

                  <div className="text-right shrink-0">
                    {lp.examPassed ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span className="font-mono tabular-nums">
                          {lp.bestExamScore}/{lvl.examQuestionCount} {en ? 'Passed' : 'Geçti'}
                        </span>
                      </div>
                    ) : isUnlocked ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#CBD5E1]">
                        {lp.examAttempts > 0 ? (
                          <>
                            <Award className="w-3.5 h-3.5 text-[#E2C07D]" />
                            <span>
                              {en ? 'Best:' : 'En iyi:'} {lp.bestExamScore}/{lvl.examQuestionCount}
                            </span>
                          </>
                        ) : (
                          <span className="text-[#94A3B8]">
                            {en ? 'Ready for exam' : 'Sınava hazır'}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                        <Lock className="w-3.5 h-3.5" />
                        <span>{en ? 'Locked' : 'Kilitli'}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Safe Two-Step Local Progress Reset */}
      <div className="divider-hairline" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-[#94A3B8]">
          {en
            ? 'All progress and exam scores are stored safely on this device only.'
            : 'Tüm ilerleme ve sınav skorların yalnızca bu cihazda güvenle saklanır.'}
        </div>

        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="btn-surface min-h-[40px] px-4 py-2 rounded-xl hover:!border-[#F43F5E]/45 text-xs text-[#94A3B8] hover:text-[#FB7185] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{en ? 'Reset Progress' : 'İlerlemeyi Sıfırla'}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#FB7185]">
              {en ? 'Are you sure?' : 'Emin misiniz?'}
            </span>
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmingReset(false);
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#F43F5E] hover:bg-[#E11D48] text-white text-xs font-semibold transition-colors"
            >
              {en ? 'Yes, Reset' : 'Evet, Sıfırla'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              className="btn-surface min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs text-[#CBD5E1]"
            >
              {en ? 'Cancel' : 'Vazgeç'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
