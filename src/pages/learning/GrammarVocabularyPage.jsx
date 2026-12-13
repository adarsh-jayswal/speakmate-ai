import React, { useEffect, useState } from 'react';
import AppShell from '../../layouts/AppShell';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { GRAMMAR_VOCAB_BY_LANG } from '../../data/multilingualCurriculum';
import { speakText } from '../../utils/speech';

export default function GrammarVocabularyPage() {
  const { language } = useLanguage();
  const {
    hasProfiles,
    grammarTopicProgress,
    recordGrammarTopicQuiz,
    savedWords,
    toggleSavedWord,
    vocabGoalCount,
    incrementVocabGoal,
  } = useLearning();

  const langData = GRAMMAR_VOCAB_BY_LANG[language] || GRAMMAR_VOCAB_BY_LANG.English;
  const grammarTopics = langData.grammarTopics;
  const vocabCategories = langData.vocabCategories;
  const vocabByCategory = langData.vocabByCategory;

  const [selectedVocabCat, setSelectedVocabCat] = useState(vocabCategories[0]);
  const [wordIndex, setWordIndex] = useState(0);
  const [activeTopicTitle, setActiveTopicTitle] = useState(grammarTopics[0].title);
  const [selectedOption, setSelectedOption] = useState('');
  const [quizFeedback, setQuizFeedback] = useState(null);
  const [listenStatus, setListenStatus] = useState('');
  const [savingQuiz, setSavingQuiz] = useState(false);

  useEffect(() => {
    setSelectedVocabCat(vocabCategories[0]);
    setWordIndex(0);
    setActiveTopicTitle(grammarTopics[0].title);
    setSelectedOption('');
    setQuizFeedback(null);
    setListenStatus('');
  }, [language, vocabCategories, grammarTopics]);

  const deck = vocabByCategory[selectedVocabCat] || vocabByCategory[vocabCategories[0]] || [];
  const currentWord = deck[wordIndex % Math.max(1, deck.length)] || {
    word: '',
    meaning: '',
    example: '',
  };
  const isSaved = savedWords.includes(currentWord.word);

  const activeTopic =
    grammarTopics.find((t) => t.title === activeTopicTitle) || grammarTopics[0];

  const handleOpenTopic = (topicTitle) => {
    setActiveTopicTitle(topicTitle);
    setSelectedOption('');
    setQuizFeedback(null);
  };

  const handleAnswerOption = async (option) => {
    setSelectedOption(option);
    const isCorrect = option === activeTopic.quiz.answer;
    if (isCorrect) {
      setQuizFeedback({
        ok: true,
        text: `Correct! ${activeTopic.quiz.explanation}`,
      });
    } else {
      setQuizFeedback({
        ok: false,
        text: `Not quite — correct answer is "${activeTopic.quiz.answer}". ${activeTopic.quiz.explanation}`,
      });
    }

    if (hasProfiles) {
      setSavingQuiz(true);
      try {
        await recordGrammarTopicQuiz({
          topicTitle: activeTopic.title,
          language,
          isCorrect,
          currentPercent: grammarTopicProgress[activeTopic.title] ?? 0,
        });
      } catch {
        // Ignore transient quiz sync error so immediate UI feedback stays visible
      } finally {
        setSavingQuiz(false);
      }
    }
  };

  const handleListenWord = () => {
    speakText(currentWord.word, language);
    setListenStatus(`Playing "${currentWord.word}"`);
    setTimeout(() => setListenStatus(''), 1800);
  };

  const handleNextWord = async () => {
    setWordIndex((prev) => prev + 1);
    if (hasProfiles) {
      try {
        await incrementVocabGoal();
      } catch {
        // Ignore transient activity sync errors
      }
    }
  };

  return (
    <AppShell activeNav="grammar">
      <section className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
          Master {language} Grammar &amp; Vocabulary
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
          Build your {language} foundation one lesson at a time.
        </p>
      </section>

      {/* SECTION 1: GRAMMAR */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Grammar
          </h2>
          <span className="px-3 py-1 rounded-full bg-primary-soft text-light-primary font-label text-label-sm tabular-nums">
            {grammarTopics.length} Core Topics
          </span>
        </div>

        {/* Featured Grammar Lesson */}
        <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-primary/30 shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs max-w-2xl">
              <div className="flex items-center gap-gutter-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-accent-warm-container text-on-accent-warm-container font-label text-label-sm">
                  Recommended Lesson
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                  Beginner
                </span>
              </div>
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                {langData.featuredTitle}
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {langData.featuredSummary}
              </p>
              <p className="font-body text-body-md text-light-secondary">
                {langData.featuredExample}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleOpenTopic(grammarTopics[0].title)}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg shrink-0"
            >
              <span>Start Learning</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          {/* Interactive Topic Quick Check */}
          <div className="pt-gutter-md border-t border-light-outline-variant/40 flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between flex-wrap gap-gutter-xs">
              <span className="font-label text-label-sm text-light-primary">
                Quick Practice · {activeTopic.title}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Tap an answer to check
              </span>
            </div>
            <p className="font-title text-title-md text-light-on-surface">
              {activeTopic.quiz.question}
            </p>
            <div className="flex flex-wrap gap-gutter-xs">
              {activeTopic.quiz.options.map((opt) => {
                const chosen = selectedOption === opt;
                const isAnswer = opt === activeTopic.quiz.answer;
                let btnStyle =
                  'bg-light-surface-container-low border-light-outline-variant text-light-on-surface hover:border-light-primary';
                if (chosen) {
                  btnStyle = isAnswer
                    ? 'bg-success-container border-success text-on-success-container'
                    : 'bg-light-error-container border-light-error text-light-on-error-container';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={savingQuiz}
                    onClick={() => handleAnswerOption(opt)}
                    className={`px-gutter-md py-2 rounded-full border font-label text-label-sm transition-colors ${btnStyle}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {quizFeedback && (
              <p
                className={`p-gutter-sm rounded-md font-body text-body-md ${
                  quizFeedback.ok
                    ? 'bg-success-container/60 text-on-success-container'
                    : 'bg-light-error-container/60 text-light-on-error-container'
                }`}
              >
                {quizFeedback.text}
              </p>
            )}
          </div>
        </article>

        {/* Grammar Topic Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
          {grammarTopics.map((topic) => {
            const pct = grammarTopicProgress[topic.title] ?? 0;
            const isSelected = activeTopic.title === topic.title;
            return (
              <article
                key={topic.title}
                className={`h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md ${
                  isSelected
                    ? 'border-2 border-light-primary/60'
                    : 'border border-light-outline-variant/50'
                }`}
              >
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      {topic.title}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm ${topic.levelClass}`}
                    >
                      {topic.level}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {topic.desc}
                  </p>
                </div>
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex justify-between font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    <span>Progress</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-light-surface-container">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${topic.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenTopic(topic.title)}
                    className="mt-1 w-full py-2 rounded-full bg-primary-soft text-light-primary font-label text-label-lg hover:bg-light-surface-container-high"
                  >
                    Start Learning
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: VOCABULARY */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Vocabulary
          </h2>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              Daily Goal: {vocabGoalCount} / 10 Words
            </span>
            <div className="w-28 h-2 rounded-full bg-light-surface-container">
              <div
                className="h-2 rounded-full bg-accent-warm transition-all duration-300"
                style={{ width: `${Math.min(100, vocabGoalCount * 10)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 7 Vocabulary Categories */}
        <div className="flex flex-wrap gap-gutter-xs">
          {vocabCategories.map((cat) => {
            const active = selectedVocabCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedVocabCat(cat);
                  setWordIndex(0);
                }}
                className={`px-3.5 py-2 rounded-full font-label text-label-sm ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Vocabulary Learning Card */}
        <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-secondary uppercase">
                Vocabulary Card · {selectedVocabCat}
              </span>
              <h3 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                {currentWord.word}
              </h3>
              <p className="font-title text-title-md text-light-primary">
                {currentWord.meaning}
              </p>
            </div>
            <div className="p-gutter-md rounded-lg bg-light-surface-container-low max-w-md">
              <p className="font-body text-body-lg text-light-on-surface">
                {currentWord.example}
              </p>
            </div>
          </div>

          {listenStatus && (
            <p className="font-label text-label-sm text-light-primary">{listenStatus}</p>
          )}

          <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/40">
            <button
              type="button"
              onClick={handleListenWord}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full bg-primary-soft text-light-primary font-label text-label-lg hover:bg-light-surface-container-high"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                volume_up
              </span>
              <span>Listen</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSavedWord(currentWord.word)}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:border-light-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {isSaved ? 'bookmark_added' : 'bookmark'}
              </span>
              <span>
                {isSaved ? `Saved (${savedWords.length})` : 'Save Word'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleNextWord}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container ml-auto"
            >
              <span>Next Word</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </article>
      </section>
    </AppShell>
  );
}
