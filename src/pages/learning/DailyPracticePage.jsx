import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../layouts/AppShell';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { DAILY_PRACTICE_BY_LANG } from '../../data/multilingualCurriculum';
import { speakText } from '../../utils/speech';

export default function DailyPracticePage() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const {
    activeProfile,
    hasProfiles,
    progressSummary,
    dailyMinutes,
    skillProgress,
    recordQuizCompletion,
  } = useLearning();

  const langPractice = DAILY_PRACTICE_BY_LANG[language] || DAILY_PRACTICE_BY_LANG.English;
  const practiceModules = langPractice.modules;

  const [activeModuleId, setActiveModuleId] = useState('grammar-quiz');
  const [selectedOption, setSelectedOption] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [challengeActive, setChallengeActive] = useState(false);
  const [savingQuiz, setSavingQuiz] = useState(false);

  useEffect(() => {
    setSelectedOption('');
    setFeedback(null);
    setChallengeActive(false);
  }, [language]);

  const activeModule =
    practiceModules.find((m) => m.id === activeModuleId) || practiceModules[0];
  const streakDays = progressSummary?.streak_days ?? activeProfile?.streak_days ?? 0;

  const handleSelectOption = async (opt) => {
    setSelectedOption(opt);
    const isCorrect = opt === activeModule.answer;
    if (isCorrect) {
      setFeedback({
        ok: true,
        text: `Correct! +2 min added to your daily goal. ${activeModule.hint}`,
      });
    } else {
      setFeedback({
        ok: false,
        text: `Try again! Correct answer: "${activeModule.answer}". ${activeModule.hint}`,
      });
    }

    if (hasProfiles) {
      setSavingQuiz(true);
      try {
        await recordQuizCompletion({
          quizType: activeModule.id,
          topic: activeModule.title,
          language,
          score: isCorrect ? 1 : 0,
          totalQuestions: 1,
        });
      } catch {
        // Keep quiz UI feedback visible even if sync fails
      } finally {
        setSavingQuiz(false);
      }
    }
  };

  return (
    <AppShell activeNav="daily-practice">
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Your Daily {language} Practice
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Just a little practice every day makes a big difference.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-accent-warm-container text-on-accent-warm-container font-label text-label-sm tabular-nums">
            <span className="material-symbols-outlined text-[16px] icon-filled" aria-hidden="true">
              local_fire_department
            </span>
            {streakDays} Day Streak
          </span>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
            Daily Goal: {dailyMinutes} / 20 min
          </span>
        </div>
      </section>

      {/* Daily Challenge + Word & Sentence of the Day */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-6 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-primary/30 shadow-sm flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="inline-flex self-start px-2.5 py-0.5 rounded-full bg-secondary-soft text-light-secondary font-label text-label-sm">
              Daily Speaking Challenge
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface text-balance">
              {langPractice.challengePrompt}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Don&apos;t worry about mistakes — SpeakMate AI will give gentle feedback.
            </p>
          </div>
          {challengeActive && (
            <div className="p-gutter-sm rounded-md bg-primary-soft/60 flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-light-primary">
                {langPractice.mockCue}
              </span>
              <button
                type="button"
                onClick={() => navigate('/speaking-partner')}
                className="px-3 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
              >
                Open AI Partner
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                setChallengeActive((prev) => !prev);
                speakText(langPractice.challengePrompt, language);
              }}
              className="inline-flex self-start items-center gap-gutter-xs px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                mic
              </span>
              <span>{challengeActive ? 'Challenge Active' : 'Start Challenge'}</span>
            </button>
          </div>
        </article>

        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch">
          <article className="h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-primary uppercase">
                {langPractice.wordLabel}
              </span>
              <button
                type="button"
                onClick={() => speakText(`${langPractice.wordTerm}. ${langPractice.wordExample}`, language)}
                aria-label="Listen to word"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-soft text-light-primary"
              >
                <span className="material-symbols-outlined text-[16px]">volume_up</span>
              </button>
            </div>
            <div>
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                {langPractice.wordTerm}
              </h3>
              <p className="font-body text-body-md text-light-secondary">
                {langPractice.wordMeaning}
              </p>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {langPractice.wordExample}
            </p>
          </article>

          <article className="h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-secondary uppercase">
                Sentence of the Day
              </span>
              <button
                type="button"
                onClick={() => speakText(langPractice.sentenceText, language)}
                aria-label="Listen to sentence"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-secondary-soft text-light-secondary"
              >
                <span className="material-symbols-outlined text-[16px]">volume_up</span>
              </button>
            </div>
            <p className="font-title text-title-md text-light-on-surface text-pretty">
              {langPractice.sentenceText}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {langPractice.sentenceMeaning}
            </p>
          </article>
        </div>
      </section>

      {/* Practice Exercises Grid */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Quick Practice Modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          {practiceModules.map((mod) => {
            const isSelected = mod.id === activeModule.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  setActiveModuleId(mod.id);
                  setSelectedOption('');
                  setFeedback(null);
                }}
                className={`text-left h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg shadow-sm hover:border-light-primary flex flex-col gap-gutter-xs ${
                  isSelected
                    ? 'border-2 border-light-primary'
                    : 'border border-light-outline-variant/50'
                }`}
              >
                <span className={`material-symbols-outlined ${mod.color} text-[24px]`}>
                  {mod.icon}
                </span>
                <h3 className="font-title text-title-md text-light-on-surface">
                  {mod.title}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {mod.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Interactive Quiz Card for Selected Module */}
        <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between flex-wrap gap-gutter-xs">
            <span className="font-label text-label-sm text-light-primary">
              Active Exercise · {activeModule.title}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-soft text-light-secondary font-label text-label-sm">
              Skill: {activeModule.skill}
            </span>
          </div>
          <p className="font-title text-title-md text-light-on-surface">
            {activeModule.question}
          </p>
          <div className="flex flex-wrap gap-gutter-sm">
            {activeModule.options.map((opt) => {
              const isChosen = selectedOption === opt;
              const isRight = opt === activeModule.answer;
              let cls =
                'bg-light-surface-container-low border-light-outline-variant text-light-on-surface hover:border-light-primary';
              if (isChosen) {
                cls = isRight
                  ? 'bg-success-container border-success text-on-success-container'
                  : 'bg-light-error-container border-light-error text-light-on-error-container';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={savingQuiz}
                  onClick={() => handleSelectOption(opt)}
                  className={`px-gutter-md py-2 rounded-full border font-label text-label-sm transition-colors ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {feedback && (
            <p
              className={`p-gutter-sm rounded-md font-body text-body-md ${
                feedback.ok
                  ? 'bg-success-container/60 text-on-success-container'
                  : 'bg-light-error-container/60 text-light-on-error-container'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </article>
      </section>

      {/* Skill Progress + Badges & Achievements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <div className="lg:col-span-6 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Skill Progress
          </h2>
          <div className="flex flex-col gap-gutter-sm">
            {[
              { label: 'Vocabulary', pct: skillProgress.Vocabulary, bar: 'bg-light-primary' },
              { label: 'Grammar', pct: skillProgress.Grammar, bar: 'bg-light-secondary' },
              { label: 'Speaking', pct: skillProgress.Speaking, bar: 'bg-success' },
              { label: 'Writing', pct: skillProgress.Writing, bar: 'bg-accent-warm' },
            ].map((s) => (
              <div key={s.label}>
                <div className="flex justify-between font-label text-label-sm mb-1">
                  <span>{s.label}</span>
                  <span className="tabular-nums">{s.pct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container">
                  <div
                    className={`h-2 rounded-full transition-all duration-300 ${s.bar}`}
                    style={{ width: `${s.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Badges &amp; Achievements
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <div className="p-gutter-md rounded-lg bg-primary-soft/50 flex flex-col items-center text-center gap-gutter-xs">
              <span className="material-symbols-outlined text-light-primary text-[28px] icon-filled">
                workspace_premium
              </span>
              <span className="font-label text-label-sm text-light-on-surface">
                7-Day Consistent
              </span>
            </div>
            <div className="p-gutter-md rounded-lg bg-success-container/50 flex flex-col items-center text-center gap-gutter-xs">
              <span className="material-symbols-outlined text-success text-[28px] icon-filled">
                record_voice_over
              </span>
              <span className="font-label text-label-sm text-light-on-surface">
                First 10 Chats
              </span>
            </div>
            <div className="p-gutter-md rounded-lg bg-accent-warm-container/60 flex flex-col items-center text-center gap-gutter-xs">
              <span className="material-symbols-outlined text-accent-warm text-[28px] icon-filled">
                auto_stories
              </span>
              <span className="font-label text-label-sm text-light-on-surface">
                200+ Words
              </span>
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
