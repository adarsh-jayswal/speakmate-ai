import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../../layouts/AppShell';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { DASHBOARD_LANG_DATA } from '../../data/dashboardData';
import { ASSETS } from '../../data/assets';
import { speakText } from '../../utils/speech';

function formatMinutes(totalMinutes) {
  if (!totalMinutes || totalMinutes <= 0) return '0m';
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export default function MainStudentDashboardPage() {
  const { language, flag } = useLanguage();
  const {
    activeProfile,
    hasProfiles,
    profilesLoading,
    progressSummary,
    progressLoading,
    progressError,
    activeLanguageProgress,
    foundationCompletedIds,
    grammarTopicProgress,
    goalsDone,
    toggleGoal,
  } = useLearning();
  const data = DASHBOARD_LANG_DATA[language] || DASHBOARD_LANG_DATA.English;
  const [speakingDaily, setSpeakingDaily] = useState(false);

  const firstName = (activeProfile.name || 'Learner').split(' ')[0];
  const streakDays = progressSummary?.streak_days ?? activeProfile.streak_days ?? 0;
  const totalLessonsDone = activeLanguageProgress?.lessonsCompleted ?? 0;
  const totalMinutes =
    activeLanguageProgress?.minutesPracticed || progressSummary?.total_minutes_practiced || 0;
  const wordsLearned = progressSummary?.total_words_learned ?? 0;
  const currentLevel = hasProfiles ? activeProfile.level : data.metrics.level;
  const weeklyPct = activeLanguageProgress?.progressPct ?? 0;

  const grammarPctValues = Object.values(grammarTopicProgress || {});
  const continue1Pct =
    grammarPctValues.length > 0
      ? Math.round(grammarPctValues.reduce((s, v) => s + Number(v || 0), 0) / 9)
      : 0;
  const continue2Pct = Math.min(
    100,
    Math.round(((foundationCompletedIds?.length || 0) / 9) * 100)
  );

  const handleListenDaily = () => {
    speakText(data.dailyTerm, language);
    setSpeakingDaily(true);
    setTimeout(() => setSpeakingDaily(false), 1200);
  };

  return (
    <AppShell activeNav="dashboard">
      {!profilesLoading && !hasProfiles && (
        <div className="p-gutter-md rounded-xl bg-primary-soft/60 border border-light-primary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-light-primary text-[22px]">
              person_add
            </span>
            <p className="font-body text-body-md text-light-on-surface">
              Create a learner profile to save your lessons, streaks, and quiz scores to your account.
            </p>
          </div>
          <Link
            to="/onboarding"
            className="inline-flex items-center justify-center px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm shrink-0"
          >
            Create Profile
          </Link>
        </div>
      )}

      {progressError && (
        <div
          role="alert"
          className="p-gutter-md rounded-lg bg-light-error-container border border-light-error/30 text-light-on-error-container font-body text-body-md"
        >
          {progressError}
        </div>
      )}

      {/* Greeting & Dashboard Language Switcher */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              Hello, {firstName}!
            </h1>
            <span className="px-3 py-1 rounded-full bg-secondary-soft text-light-secondary font-label text-label-sm">
              {flag} {language} Dashboard
            </span>
          </div>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Ready to improve your {language} today?
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <LanguageSwitcher variant="header" />
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-container text-on-success-container">
            <span className="material-symbols-outlined text-[16px] icon-filled" aria-hidden="true">
              local_fire_department
            </span>
            <span className="font-label text-label-sm tabular-nums">
              {streakDays} Day Streak
            </span>
          </span>
        </div>
      </section>

      {/* 6 Key Metrics Grid */}
      <section
        aria-label="Learning Metrics"
        className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-gutter-md"
      >
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Current Level
          </span>
          <span className="font-title text-title-md text-light-primary">
            {currentLevel}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Learning Streak
          </span>
          <span className="font-title text-title-md text-accent-warm tabular-nums">
            {streakDays} {streakDays === 1 ? 'Day' : 'Days'}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Learning Time
          </span>
          <span className="font-title text-title-md text-light-on-surface tabular-nums">
            {progressLoading ? '...' : formatMinutes(totalMinutes)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Words Learned
          </span>
          <span className="font-title text-title-md text-success tabular-nums">
            {progressLoading ? '...' : wordsLearned}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Lessons Done
          </span>
          <span className="font-title text-title-md text-light-on-surface tabular-nums">
            {progressLoading ? '...' : totalLessonsDone}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Weekly Progress
          </span>
          <span className="font-title text-title-md text-light-secondary tabular-nums">
            {progressLoading ? '...' : `${weeklyPct}%`}
          </span>
        </div>
      </section>

      {/* Prominent AI Teacher Card + Daily Word */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Prominent AI Teacher Card */}
        <article className="lg:col-span-7 h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-lg">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-gutter-md">
            <img
              src={ASSETS.dashboardAiTeacherUrl}
              onError={(e) => {
                e.currentTarget.src = ASSETS.aiTeacherAvatar;
              }}
              alt="SpeakMate AI Teacher"
              className="w-20 h-20 rounded-xl object-cover shrink-0 border border-light-outline-variant/40"
            />
            <div className="flex flex-col gap-gutter-xs">
              <span className="inline-flex self-start px-2.5 py-0.5 rounded-full bg-secondary-soft text-light-secondary font-label text-label-sm">
                AI Speaking Partner
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface text-balance">
                {data.aiTitle}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {data.aiDesc}
              </p>
            </div>
          </div>

          <footer className="flex flex-wrap items-center gap-gutter-md">
            <Link
              to="/speaking-partner"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                mic
              </span>
              <span className="font-label text-label-lg">Start Conversation</span>
            </Link>
            <Link
              to="/ask-teacher"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-surface-container-low text-light-primary hover:bg-primary-soft transition-colors font-label text-label-lg"
            >
              <span>Ask a Doubt in Hindi</span>
            </Link>
          </footer>
        </article>

        {/* Daily Vocabulary Card */}
        <article className="lg:col-span-5 h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-light-secondary uppercase">
              {data.dailyLabel}
            </span>
            <button
              type="button"
              onClick={handleListenDaily}
              aria-label="Listen to pronunciation"
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors ${
                speakingDaily
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-primary-soft text-light-primary hover:bg-light-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">volume_up</span>
            </button>
          </header>

          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-baseline gap-gutter-sm flex-wrap">
              <h3 className="font-headline text-headline-md text-light-on-surface">
                {data.dailyTerm}
              </h3>
              <span className="font-mono text-mono-md text-light-on-surface-variant">
                {data.dailyPhonetic}
              </span>
            </div>
            <p className="font-title text-title-md text-light-primary">
              {data.dailyMeaning}
            </p>
          </div>

          <div className="p-gutter-md rounded-md bg-light-surface-container-low">
            <p className="font-body text-body-md text-light-on-surface text-pretty">
              {data.dailyExample}
            </p>
          </div>
        </article>
      </section>

      {/* Featured Lesson + Learning Categories */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            {data.categoriesHeading}
          </h2>
          <span className="px-3 py-1 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
            8 Modules · Beginner to Fluent
          </span>
        </div>

        {/* Featured Lesson Banner */}
        <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-primary/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="inline-flex self-start px-2.5 py-0.5 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
              {data.featuredTag}
            </span>
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              {data.featuredTitle}
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {data.featuredExample}
            </p>
          </div>
          <Link
            to="/learn-from-zero"
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors shrink-0"
          >
            <span className="font-label text-label-lg">Start Lesson</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </article>

        {/* 8 Language-Specific Categories */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
          {data.categories.map((cat) => (
            <Link
              key={cat.title}
              to={cat.to}
              className="bg-light-surface-container-lowest rounded-xl p-gutter-md border border-light-outline-variant/50 shadow-sm hover:border-light-primary transition-colors flex flex-col gap-gutter-xs"
            >
              <span
                className={`material-symbols-outlined ${cat.color} text-[22px]`}
                aria-hidden="true"
              >
                {cat.icon}
              </span>
              <span className="font-title text-title-md text-light-on-surface">
                {cat.title}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Continue Learning + Today's Learning Goals */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Continue Learning */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Continue Learning
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch">
            <Link
              to="/grammar-vocabulary"
              className="h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm hover:border-light-primary transition-colors flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-primary">
                  {data.continue1.tag}
                </span>
                <h3 className="font-title text-title-md text-light-on-surface">
                  {data.continue1.title}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {data.continue1.desc}
                </p>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex justify-between font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  <span>Progress</span>
                  <span>{continue1Pct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container">
                  <div
                    className="h-2 rounded-full bg-light-primary transition-all duration-300"
                    style={{ width: `${continue1Pct}%` }}
                  />
                </div>
              </div>
            </Link>

            <Link
              to="/speaking-partner"
              className="h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm hover:border-light-primary transition-colors flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-secondary">
                  {data.continue2.tag}
                </span>
                <h3 className="font-title text-title-md text-light-on-surface">
                  {data.continue2.title}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {data.continue2.desc}
                </p>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex justify-between font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  <span>Progress</span>
                  <span>{continue2Pct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container">
                  <div
                    className="h-2 rounded-full bg-light-secondary transition-all duration-300"
                    style={{ width: `${continue2Pct}%` }}
                  />
                </div>
              </div>
            </Link>
          </div>
        </div>

        {/* Today's Learning Goals */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Today&apos;s Learning Goals
          </h2>
          <div className="flex-1 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-sm">
            {data.goals.map((goal, idx) => {
              const checked = Boolean(goalsDone[idx]);
              return (
                <label
                  key={goal}
                  className={`flex items-center gap-gutter-sm p-gutter-sm rounded-md cursor-pointer ${
                    checked
                      ? 'bg-success-container/40'
                      : 'hover:bg-light-surface-container-low'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleGoal(idx)}
                    className={`rounded ${
                      checked
                        ? 'text-success focus:ring-success'
                        : 'text-light-primary focus:ring-light-primary'
                    }`}
                  />
                  <span
                    className={`font-body text-body-md text-light-on-surface ${
                      checked ? 'line-through' : ''
                    }`}
                  >
                    {goal}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recommended for You */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Recommended for You
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          {data.recs.map((rec) => (
            <Link
              key={rec.title}
              to={rec.to}
              className="h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm hover:border-light-primary transition-colors flex flex-col gap-gutter-xs"
            >
              <span className={`material-symbols-outlined ${rec.color} text-[24px]`}>
                {rec.icon}
              </span>
              <h3 className="font-title text-title-md text-light-on-surface">
                {rec.title}
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {rec.desc}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
