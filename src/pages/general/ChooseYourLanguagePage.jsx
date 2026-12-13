import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Logo from '../../components/common/Logo';
import { ASSETS } from '../../data/assets';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';

const LANGUAGE_CARDS = [
  {
    name: 'English',
    flag: '🇬🇧',
    flagBg: 'bg-primary-soft',
    desc: 'Learn English from Beginner to Advanced.',
    barClass: 'bg-light-primary',
  },
  {
    name: 'Japanese',
    flag: '🇯🇵',
    flagBg: 'bg-secondary-soft',
    desc: 'Learn Hiragana, Katakana, Kanji, Vocabulary and Speaking.',
    barClass: 'bg-light-secondary',
  },
  {
    name: 'French',
    flag: '🇫🇷',
    flagBg: 'bg-accent-warm-container/60',
    desc: 'Learn French Vocabulary, Grammar, Pronunciation and Conversation.',
    barClass: 'bg-accent-warm',
  },
  {
    name: 'German',
    flag: '🇩🇪',
    flagBg: 'bg-primary-soft',
    desc: 'Learn German Vocabulary, Grammar, Sentence Formation and Speaking.',
    barClass: 'bg-success',
  },
];

export default function ChooseYourLanguagePage() {
  const navigate = useNavigate();
  const { language: activeLanguage, switchLanguage } = useLanguage();
  const {
    activeProfile,
    activeProfileId,
    languageProgressMap,
    updateLearnerProfile,
  } = useLearning();
  const [selectedLang, setSelectedLang] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState('Complete Beginner');
  const [savingSelection, setSavingSelection] = useState(false);

  const handleSelectLanguage = (card) => {
    switchLanguage(card.name);
    setSelectedLang(card);
  };

  const handleContinueToTeacher = async () => {
    if (activeProfileId && selectedLang) {
      setSavingSelection(true);
      try {
        await updateLearnerProfile(activeProfileId, {
          target_language: selectedLang.name,
          level: selectedLevel,
        });
      } catch {
        // Proceed to dashboard even if optional profile preference sync fails
      } finally {
        setSavingSelection(false);
      }
    }
    navigate('/dashboard');
  };

  const levelOptions = selectedLang
    ? [
        {
          title: 'Complete Beginner',
          desc: `"I don't know ${selectedLang.name}. Teach me from zero."`,
        },
        {
          title: 'Beginner',
          desc: '"I know a few basic words and greetings."',
        },
        {
          title: 'Intermediate',
          desc: '"I can read or speak a little and want to improve fluency."',
        },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
      {/* Top Header (Responsive Desktop + Sticky Mobile) */}
      <header className="sticky top-0 z-30 md:static bg-light-surface-container-lowest border-b border-light-outline-variant/50">
        <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl h-16 flex items-center justify-between gap-gutter-md">
          <Logo to="/dashboard" />

          <div className="flex items-center gap-gutter-sm">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 text-light-on-surface hover:border-light-primary font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Dashboard</span>
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                translate
              </span>
              Multi-Language Platform
            </span>
            <Link to="/profiles" aria-label="Learner profile">
              <img
                src={activeProfile?.avatar || ASSETS.aaravAvatar}
                onError={(e) => {
                  e.currentTarget.src = ASSETS.aaravAvatar;
                }}
                alt={activeProfile?.name || 'Learner profile'}
                className="w-9 h-9 rounded-full object-cover border border-light-outline-variant/50"
              />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:py-gutter-xl flex flex-col gap-gutter-lg md:gap-gutter-xl">
        {!selectedLang ? (
          <div className="flex flex-col gap-gutter-lg md:gap-gutter-xl">
            <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs max-w-2xl">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                  What Language Do You Want to Learn Today?
                </h1>
                <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant text-pretty">
                  Choose a language and start your learning journey from absolute zero.
                </p>
              </div>

              <div className="inline-flex items-center gap-gutter-xs px-3 md:px-3.5 py-2 rounded-lg md:rounded-full bg-success-container text-on-success-container self-start">
                <span className="material-symbols-outlined text-[18px] shrink-0 icon-filled" aria-hidden="true">
                  sync_saved_locally
                </span>
                <span className="font-label text-label-sm">
                  Switch languages without losing progress
                </span>
              </div>
            </section>

            {/* 4 Language Cards Grid */}
            <section
              aria-label="Available Languages"
              className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md md:gap-gutter-lg items-stretch"
            >
              {LANGUAGE_CARDS.map((card) => {
                const isActive = activeLanguage === card.name;
                const langStats = languageProgressMap?.[card.name] || {
                  lessonsCompleted: 0,
                  quizzesTaken: 0,
                  progressPct: 0,
                };
                const pct = langStats.progressPct || 0;
                const hasActivity = langStats.lessonsCompleted > 0 || langStats.quizzesTaken > 0;
                const statusLabel = isActive ? 'Active' : hasActivity ? 'In Progress' : 'New';
                const statusBadgeClass = isActive
                  ? 'bg-primary-soft text-light-primary'
                  : hasActivity
                  ? 'bg-secondary-soft text-light-secondary'
                  : 'bg-light-surface-container text-light-on-surface-variant';
                const progressText =
                  langStats.lessonsCompleted > 0
                    ? `${pct}% · ${langStats.lessonsCompleted} lesson${
                        langStats.lessonsCompleted === 1 ? '' : 's'
                      }`
                    : langStats.quizzesTaken > 0
                    ? `${pct}% · ${langStats.quizzesTaken} quiz${
                        langStats.quizzesTaken === 1 ? '' : 'zes'
                      }`
                    : '0% · Start from zero';
                return (
                <article
                  key={card.name}
                  className={`h-full bg-light-surface-container-lowest rounded-xl p-gutter-md md:p-gutter-lg ${
                    isActive
                      ? 'border-2 border-light-primary/60'
                      : 'border border-light-outline-variant/50'
                  } shadow-sm flex flex-col justify-between gap-gutter-md md:gap-gutter-lg`}
                >
                  <div className="flex flex-col gap-gutter-md">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm md:gap-gutter-md">
                        <span
                          className={`inline-flex items-center justify-center w-12 h-12 md:w-14 md:h-14 rounded-lg ${card.flagBg} text-headline-sm md:text-headline-md`}
                          aria-hidden="true"
                        >
                          {card.flag}
                        </span>
                        <div>
                          <h2 className="font-headline text-headline-sm md:text-headline-md text-light-on-surface">
                            {card.name}
                          </h2>
                          <span className="inline-flex items-center gap-1 px-2 md:px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                            Beginner-Friendly
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full font-label text-label-sm tabular-nums ${statusBadgeClass}`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant text-pretty">
                      {card.desc}
                    </p>

                    <div className="flex flex-col gap-gutter-xs md:p-gutter-md md:rounded-lg md:bg-light-surface-container-low">
                      <div className="flex justify-between font-label text-label-sm text-light-on-surface-variant tabular-nums">
                        <span>Learning Progress</span>
                        <span>{progressText}</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-light-surface-container">
                        <div
                          className={`h-2 rounded-full transition-all duration-300 ${card.barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
                    <button
                      type="button"
                      onClick={() => handleSelectLanguage(card)}
                      className="w-full inline-flex items-center justify-center gap-gutter-xs md:gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors"
                    >
                    <span className="font-label text-label-lg">
                      {isActive ? 'Continue Learning' : 'Start Learning'}
                    </span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                </footer>
              </article>
                );
              })}
            </section>
          </div>
        ) : (
          /* Adapted Onboarding Flow */
          <section className="max-w-3xl w-full mx-auto bg-light-surface-container-lowest rounded-xl p-gutter-md md:p-gutter-xl border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md md:gap-gutter-lg">
            <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm md:pb-gutter-md border-b border-light-outline-variant/40">
              <button
                type="button"
                onClick={() => setSelectedLang(null)}
                className="inline-flex items-center gap-gutter-xs text-light-primary font-label text-label-sm md:text-label-lg hover:underline"
              >
                <span className="material-symbols-outlined text-[16px] md:text-[18px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>Change Language</span>
              </button>
              <span className="inline-flex items-center gap-1.5 px-2.5 md:px-3 py-1 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
                {selectedLang.flag} Learning {selectedLang.name}
              </span>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                How Much {selectedLang.name} Do You Know?
              </h2>
              <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant text-pretty">
                Your progress in other languages stays saved. Tell us your level in this language.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {levelOptions.map((opt) => {
                const active = selectedLevel === opt.title;
                return (
                  <button
                    key={opt.title}
                    type="button"
                    onClick={() => setSelectedLevel(opt.title)}
                    className={`text-left p-gutter-md rounded-lg flex flex-col gap-1 md:gap-gutter-xs transition-colors ${
                      active
                        ? 'border-2 border-light-primary bg-primary-soft/40'
                        : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                    }`}
                  >
                    <span
                      className={`font-title text-title-md ${
                        active ? 'text-light-primary' : 'text-light-on-surface'
                      }`}
                    >
                      {opt.title}
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-gutter-sm md:pt-gutter-md md:border-t md:border-light-outline-variant/40">
              <button
                type="button"
                disabled={savingSelection}
                onClick={handleContinueToTeacher}
                className="w-full md:w-auto inline-flex items-center justify-center gap-gutter-xs md:gap-gutter-sm px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
              >
                <span>{savingSelection ? 'Saving...' : 'Continue to AI Teacher'}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
