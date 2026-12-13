import React from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../../layouts/AppShell';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { PROGRESS_COMMON_MISTAKES_BY_LANG } from '../../data/multilingualCurriculum';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const BAR_COLORS = {
  Mon: 'bg-primary-soft',
  Tue: 'bg-light-primary',
  Wed: 'bg-light-primary',
  Thu: 'bg-light-secondary',
  Fri: 'bg-light-primary',
  Sat: 'bg-success',
  Sun: 'bg-accent-warm',
};

function formatMinutes(totalMinutes) {
  if (!totalMinutes || totalMinutes <= 0) return '0m';
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export default function MyProgressPage() {
  const { language } = useLanguage();
  const {
    activeProfile,
    hasProfiles,
    profilesLoading,
    progressSummary,
    progressLoading,
    progressError,
    activeLanguageProgress,
    skillProgress,
  } = useLearning();

  const totalMinutes = progressSummary?.total_minutes_practiced ?? 0;
  const lessonsCompleted = activeLanguageProgress?.lessonsCompleted ?? 0;
  const wordsLearned = progressSummary?.total_words_learned ?? 0;
  const quizzesTaken = activeLanguageProgress?.quizzesTaken ?? 0;
  const streakDays = progressSummary?.streak_days ?? activeProfile?.streak_days ?? 0;
  const quizAccuracy =
    quizzesTaken > 0
      ? Math.round(activeLanguageProgress?.averageQuizAccuracy ?? 0)
      : Math.round(skillProgress.Grammar || 0);
  const commonMistakes =
    PROGRESS_COMMON_MISTAKES_BY_LANG[language] || PROGRESS_COMMON_MISTAKES_BY_LANG.English;

  const minutesByDay = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
  if (progressSummary?.daily_activities) {
    for (const act of progressSummary.daily_activities) {
      const dt = new Date(`${act.activity_date}T00:00:00`);
      const label = DAY_LABELS[dt.getDay()];
      if (label) {
        minutesByDay[label] += act.minutes_practiced || 0;
      }
    }
  }
  const maxDayMinutes = Math.max(20, ...Object.values(minutesByDay));
  const weeklyBars = DAY_ORDER.map((day) => {
    const mins = minutesByDay[day] || 0;
    const pct = mins > 0 ? Math.max(15, Math.round((mins / maxDayMinutes) * 100)) : 8;
    return {
      day,
      minutes: mins,
      height: `${pct}%`,
      color: BAR_COLORS[day],
    };
  });

  const recentLessons = activeLanguageProgress?.recentLessons || [];
  const recentQuizzes = activeLanguageProgress?.recentQuizzes || [];

  return (
    <AppShell activeNav="progress">
      {!profilesLoading && !hasProfiles && (
        <div className="p-gutter-md rounded-xl bg-primary-soft/60 border border-light-primary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <p className="font-body text-body-md text-light-on-surface">
            Create a learner profile to start saving lessons, quizzes, and streaks.
          </p>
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

      {/* Heading & Encouraging Message */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Your {language} Learning Journey
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            {hasProfiles
              ? `Tracking progress for ${activeProfile.name} (${activeProfile.level}).`
              : 'See how much you have improved.'}
          </p>
        </div>
        <div className="px-gutter-md py-2.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm self-start">
          <span>
            {quizzesTaken > 0
              ? `Quiz average: ${quizAccuracy}% across ${quizzesTaken} attempt(s)`
              : 'Complete a lesson or quiz to grow your weekly accuracy!'}
          </span>
        </div>
      </section>

      {/* 6 Metric Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-gutter-md">
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Total Learning Time
          </span>
          <span className="font-title text-title-lg text-light-on-surface tabular-nums">
            {progressLoading ? '...' : formatMinutes(totalMinutes)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Lessons Completed
          </span>
          <span className="font-title text-title-lg text-light-primary tabular-nums">
            {progressLoading ? '...' : lessonsCompleted}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Words Learned
          </span>
          <span className="font-title text-title-lg text-success tabular-nums">
            {progressLoading ? '...' : wordsLearned}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Quizzes Completed
          </span>
          <span className="font-title text-title-lg text-light-secondary tabular-nums">
            {progressLoading ? '...' : quizzesTaken}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Learning Streak
          </span>
          <span className="font-title text-title-lg text-accent-warm tabular-nums">
            {streakDays} {streakDays === 1 ? 'Day' : 'Days'}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest rounded-lg p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Quiz Accuracy
          </span>
          <span className="font-title text-title-lg text-success tabular-nums">
            {progressLoading ? '...' : `${quizAccuracy}%`}
          </span>
        </div>
      </section>

      {/* Charts Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
        {/* Weekly Learning Activity */}
        <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Weekly Learning Activity
            </h2>
            <span className="font-label text-label-sm text-light-primary tabular-nums">
              {formatMinutes(totalMinutes)} total
            </span>
          </div>
          <div className="grid grid-cols-7 gap-gutter-sm items-end h-36 pt-gutter-md">
            {weeklyBars.map((bar) => (
              <div
                key={bar.day}
                title={`${bar.day}: ${bar.minutes} min`}
                className="flex flex-col items-center gap-1 h-full justify-end"
              >
                <div
                  className={`w-full rounded-t-sm transition-all duration-300 ${bar.color}`}
                  style={{ height: bar.height }}
                />
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {bar.day}
                </span>
              </div>
            ))}
          </div>
        </article>

        {/* Speaking, Grammar & Vocabulary Growth */}
        <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Skill Growth Breakdown
          </h2>
          <div className="flex flex-col gap-gutter-md">
            <div>
              <div className="flex justify-between font-label text-label-sm mb-1">
                <span>Speaking Practice Progress</span>
                <span className="text-light-secondary tabular-nums">
                  {skillProgress.Speaking}% mastery
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-light-surface-container">
                <div
                  className="h-2.5 rounded-full bg-light-secondary"
                  style={{ width: `${Math.min(100, skillProgress.Speaking)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-label text-label-sm mb-1">
                <span>Grammar Improvement</span>
                <span className="text-success tabular-nums">
                  {quizAccuracy}% accuracy
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-light-surface-container">
                <div
                  className="h-2.5 rounded-full bg-success"
                  style={{ width: `${Math.min(100, quizAccuracy)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-label text-label-sm mb-1">
                <span>Vocabulary Growth</span>
                <span className="text-light-primary tabular-nums">
                  {wordsLearned} / 300 words
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-light-surface-container">
                <div
                  className="h-2.5 rounded-full bg-light-primary"
                  style={{ width: `${Math.min(100, Math.round((wordsLearned / 300) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Your Common Mistakes + Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <div className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Your Common Mistakes
          </h2>
          <div className="flex flex-col gap-gutter-sm">
            {commonMistakes.map((mistake) => (
              <div
                key={mistake.incorrect}
                className="p-gutter-md rounded-lg bg-light-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs"
              >
                <span className="font-body text-body-md text-light-error">
                  Incorrect: &ldquo;{mistake.incorrect}&rdquo;
                </span>
                <span className="font-title text-title-md text-success">
                  Correct: &ldquo;{mistake.correct}&rdquo;
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Revision &amp; Recent Activity
          </h2>
          <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface-variant">
            {recentLessons.map((lesson) => (
              <li
                key={lesson.id}
                className="p-gutter-sm rounded-md bg-success-container/40 text-on-success-container"
              >
                Lesson: {lesson.lesson_title} ({lesson.progress_percent}%)
              </li>
            ))}
            {recentQuizzes.map((quiz) => (
              <li
                key={quiz.id}
                className="p-gutter-sm rounded-md bg-primary-soft/50 text-light-primary"
              >
                Quiz: {quiz.topic} — {quiz.score}/{quiz.total_questions} ({quiz.accuracy_percent}%)
              </li>
            ))}
            {recentLessons.length === 0 && recentQuizzes.length === 0 && (
              <>
                <li className="p-gutter-sm rounded-md bg-accent-warm-container/40 text-on-accent-warm-container">
                  Focus on Past Tense verbs (went, did, saw).
                </li>
                <li className="p-gutter-sm rounded-md bg-primary-soft/50 text-light-primary">
                  Practice 5-minute daily voice fluency.
                </li>
                <li className="p-gutter-sm rounded-md bg-light-surface-container-low text-light-on-surface">
                  Complete a lesson in Learn From Zero to see saved activity here.
                </li>
              </>
            )}
          </ul>
        </div>
      </section>
    </AppShell>
  );
}
