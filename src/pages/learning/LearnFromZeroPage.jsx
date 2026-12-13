import React, { useEffect, useState } from 'react';
import AppShell from '../../layouts/AppShell';
import { ASSETS } from '../../data/assets';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { LEARN_FROM_ZERO_BY_LANG } from '../../data/multilingualCurriculum';
import { speakText } from '../../utils/speech';

export default function LearnFromZeroPage() {
  const { language } = useLanguage();
  const {
    activeProfile,
    hasProfiles,
    progressSummary,
    foundationCompletedIds,
    completeFoundationLesson,
  } = useLearning();
  const [mode, setMode] = useState('kids');
  const [selectedCatId, setSelectedCatId] = useState('cat-fruits');
  const [statusFeedback, setStatusFeedback] = useState('');
  const [errorFeedback, setErrorFeedback] = useState('');
  const [savingLesson, setSavingLesson] = useState(false);

  const langCurriculum =
    LEARN_FROM_ZERO_BY_LANG[language] || LEARN_FROM_ZERO_BY_LANG.English;
  const learningCategories = langCurriculum.categories;

  useEffect(() => {
    setStatusFeedback('');
    setErrorFeedback('');
  }, [language]);

  const activeCategory =
    learningCategories.find((c) => c.id === selectedCatId) ||
    learningCategories[2] ||
    learningCategories[0];

  const completedCount = foundationCompletedIds.length;
  const totalLessons = learningCategories.length;
  const progressPct = Math.min(100, Math.round((completedCount / totalLessons) * 100));
  const wordsLearned = completedCount * 5;
  const isCurrentCompleted = foundationCompletedIds.includes(activeCategory.id);
  const firstName = (activeProfile.name || 'Learner').split(' ')[0];

  const handleListen = () => {
    speakText(`${activeCategory.word}. ${activeCategory.example}`, language);
    setStatusFeedback(`Playing pronunciation for "${activeCategory.word}"`);
    setTimeout(() => setStatusFeedback(''), 2000);
  };

  const handlePractice = async () => {
    setErrorFeedback('');
    if (!hasProfiles) {
      setErrorFeedback('Please create a learner profile in Profiles / Onboarding first to save lesson progress.');
      return;
    }
    setSavingLesson(true);
    try {
      await completeFoundationLesson(activeCategory.id, {
        language,
        title: activeCategory.title,
        minutesSpent: 2,
      });
      setStatusFeedback(`Saved! Completed "${activeCategory.title}" practice.`);
    } catch (err) {
      setErrorFeedback(err.message || 'Could not save lesson completion.');
    } finally {
      setSavingLesson(false);
    }
  };

  return (
    <AppShell activeNav="learn">
      {/* Welcome Heading & Adaptive Learner Selector */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Let&apos;s Start Learning {language}!
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Hello, {firstName}! Start from alphabets or everyday words with simple Hindi meanings.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-gutter-xs p-1 rounded-full bg-light-surface-container border border-light-outline-variant/50 self-start">
          <button
            type="button"
            onClick={() => setMode('kids')}
            className={`px-3.5 py-1.5 rounded-full font-label text-label-sm ${
              mode === 'kids'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-primary'
            }`}
          >
            Visual Mode (Kids &amp; Zero)
          </button>
          <button
            type="button"
            onClick={() => setMode('older')}
            className={`px-3.5 py-1.5 rounded-full font-label text-label-sm ${
              mode === 'older'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-primary'
            }`}
          >
            Structured (Class 6+ &amp; Adults)
          </button>
        </div>
      </section>

      {/* Progress Indicator + Continue Learning + Visual Lesson Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Left: Progress & Continue Learning */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-md">
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-light-primary uppercase">
                Foundation Progress
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
                {progressPct}% Complete
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-light-surface-container">
              <div
                className="h-2.5 rounded-full bg-success transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
              {completedCount} of {totalLessons} beginner lessons completed · {wordsLearned} words learned
            </p>
          </article>

          <article className="flex-1 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="inline-flex self-start px-2.5 py-0.5 rounded-full bg-accent-warm-container text-on-accent-warm-container font-label text-label-sm">
                Continue Learning
              </span>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                {activeCategory.title}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {activeCategory.desc}
              </p>
            </div>
            <footer className="flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                disabled={savingLesson}
                onClick={handlePractice}
                className="inline-flex items-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
              >
                <span>
                  {savingLesson
                    ? 'Saving...'
                    : isCurrentCompleted
                    ? 'Lesson Completed'
                    : 'Resume Lesson'}
                </span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {isCurrentCompleted ? 'check_circle' : 'play_arrow'}
                </span>
              </button>
            </footer>
          </article>
        </div>

        {/* Right: Visual Lesson Preview Card */}
        <article className="lg:col-span-6 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-light-secondary uppercase">
              Visual Lesson Preview
            </span>
            <span className="px-2.5 py-1 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
              Word Card
            </span>
          </header>

          <div className="flex flex-col sm:flex-row items-center gap-gutter-lg">
            <img
              src={ASSETS.appleIllustrationUrl}
              loading="lazy"
              decoding="async"
              onError={(e) => {
                e.currentTarget.src = ASSETS.onboardingHero;
              }}
              alt={activeCategory.word}
              className="w-32 h-32 rounded-xl object-cover shrink-0 border border-light-outline-variant/40 bg-light-surface-container-low"
            />
            <div className="flex flex-col gap-gutter-xs text-center sm:text-left">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                {activeCategory.word}
              </h2>
              <p className="font-title text-title-md text-light-primary">
                {activeCategory.hindi}
              </p>
              <p className="font-body text-body-lg text-light-on-surface-variant">
                {activeCategory.example}
              </p>
            </div>
          </div>

          {errorFeedback && (
            <p className="px-3 py-1.5 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-sm">
              {errorFeedback}
            </p>
          )}
          {statusFeedback && (
            <p className="px-3 py-1.5 rounded-md bg-success-container/60 text-on-success-container font-label text-label-sm">
              {statusFeedback}
            </p>
          )}

          <footer className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant/40">
            <button
              type="button"
              onClick={handleListen}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full bg-primary-soft text-light-primary hover:bg-light-surface-container-high font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                volume_up
              </span>
              <span>Listen</span>
            </button>
            <button
              type="button"
              onClick={handlePractice}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full bg-light-secondary text-light-on-secondary hover:opacity-95 font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                mic
              </span>
              <span>Practice</span>
            </button>
          </footer>
        </article>
      </section>

      {/* Learning Categories Grid */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Explore Learning Categories
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {mode === 'kids'
              ? 'Tap any visual card to hear words, see Hindi meanings, and practice speaking.'
              : 'Structured modules tailored for school, college, and adult learners.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
          {learningCategories.map((cat) => {
            const isSelected = cat.id === activeCategory.id;
            const isDone = foundationCompletedIds.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCatId(cat.id);
                  setStatusFeedback('');
                }}
                className={`text-left h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg shadow-sm hover:border-light-primary transition-colors flex flex-col gap-gutter-sm ${
                  isSelected
                    ? 'border-2 border-light-primary'
                    : 'border border-light-outline-variant/50'
                }`}
              >
                <div className="w-full flex items-center justify-between">
                  <span
                    className={`inline-flex items-center justify-center w-11 h-11 rounded-md ${cat.badgeClass}`}
                  >
                    <span className="material-symbols-outlined text-[24px]">
                      {cat.icon}
                    </span>
                  </span>
                  {isDone && (
                    <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                      Done
                    </span>
                  )}
                </div>
                <h3 className="font-title text-title-md text-light-on-surface">
                  {cat.title}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {cat.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
