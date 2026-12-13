import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppShell from '../../layouts/AppShell';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { reviewWritingWithAi } from '../../services/aiService';

const WRITING_CATEGORIES = [
  'Paragraph Writing',
  'Essay Writing',
  'Letter Writing',
  'Applications',
  'Email Writing',
  'Story Writing',
  'Daily Conversations',
  'Interview Preparation',
  'Professional Communication',
  'Presentation Skills',
];

export default function WritingPage() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { activeProfileId, recordPracticeCompletion } = useLearning();

  const [selectedCategory, setSelectedCategory] = useState('Paragraph Writing');
  const [topic, setTopic] = useState('My School');
  const [level, setLevel] = useState('School Student');
  const [editorText, setEditorText] = useState(
    'My school name is Sunrise Public School. It have a big playground and many helpful teachers. I goes there every day with my friends.'
  );
  const [reviewing, setReviewing] = useState(false);
  const [aiError, setAiError] = useState('');
  const [review, setReview] = useState({
    isSample: true,
    badge: '2 Grammar Corrections',
    original:
      'My school name is Sunrise Public School. It have a big playground and many helpful teachers. I goes there every day with my friends.',
    corrected:
      'The name of my school is Sunrise Public School. It has a big playground and many helpful teachers. I go there every day with my friends.',
    mistakes_text: '"It have" → "It has" and "I goes" → "I go".',
    suggestion: 'Add one sentence about your favourite subject or teacher.',
    vocabulary_suggestions: ['spacious playground', 'supportive teachers'],
    hindi: "'It' ke saath 'has' aur 'I' ke saath verb ka base form 'go' lagta hai.",
  });

  const wordCount = editorText.trim().split(/\s+/).filter(Boolean).length;

  const handleReview = async () => {
    const trimmed = editorText.trim();
    if (!trimmed || reviewing) return;

    setAiError('');
    setReviewing(true);
    try {
      const data = await reviewWritingWithAi({
        text: trimmed,
        category: selectedCategory,
        topic,
        writingLevel: level,
        targetLanguage: language,
        learnerProfileId: activeProfileId,
      });
      setReview({ ...data, isSample: false });
      recordPracticeCompletion('Writing', 2);
    } catch (err) {
      setAiError(err.message || 'Unable to review your writing right now.');
    } finally {
      setReviewing(false);
    }
  };

  return (
    <AppShell activeNav="learn">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Improve Your {language} Writing &amp; Communication
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Learn to express your thoughts clearly and confidently.
          </p>
        </div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 self-start px-3 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary font-label text-label-sm"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Dashboard</span>
        </Link>
      </section>

      {/* 10 Category Cards */}
      <section className="flex flex-wrap gap-gutter-xs">
        {WRITING_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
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
      </section>

      {/* Writing Workspace + Communication Practice Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Writing Workspace */}
        <div className="lg:col-span-8 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <label className="sm:col-span-2 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Writing Topic
              </span>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="px-gutter-md py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary outline-none"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Writing Level
              </span>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="px-gutter-md py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary outline-none"
              >
                <option>School Student</option>
                <option>College Student</option>
                <option>Working Professional</option>
              </select>
            </label>
          </div>

          <textarea
            rows={5}
            aria-label="Your writing text to review"
            value={editorText}
            onChange={(e) => setEditorText(e.target.value)}
            className="w-full p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-lg text-light-on-surface focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </span>
            <button
              type="button"
              disabled={reviewing}
              onClick={handleReview}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                rate_review
              </span>
              <span>{reviewing ? 'Reviewing with AI...' : 'Ask AI to Review'}</span>
            </button>
          </div>
          {aiError && (
            <div
              role="alert"
              className="p-gutter-sm rounded-md bg-light-error-container border border-light-error/30 text-light-on-error-container font-body text-body-md"
            >
              {aiError}
            </div>
          )}
        </div>

        {/* Communication Practice Card */}
        <article className="lg:col-span-4 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <span className="inline-flex self-start px-2.5 py-0.5 rounded-full bg-secondary-soft text-light-secondary font-label text-label-sm">
              Communication Practice
            </span>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Practice introducing yourself in English.
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Guided prompts for school introductions, college interviews, and office meetings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/speaking-partner')}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-3 rounded-full bg-light-secondary text-light-on-secondary hover:opacity-95 font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              mic
            </span>
            <span>Start Practice</span>
          </button>
        </article>
      </section>

      {/* AI Review Feedback Card: Topic My School */}
      <section className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between flex-wrap gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            AI Review: Topic — {topic || 'My School'}
          </h2>
          <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
            {review.badge}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div className="p-gutter-md rounded-lg bg-light-surface-container-low flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Student&apos;s Written Answer
            </span>
            <p className="font-body text-body-md text-light-on-surface">
              &ldquo;{review.original}&rdquo;
            </p>
          </div>
          <div className="p-gutter-md rounded-lg bg-success-container/40 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-success-container uppercase">
              Corrected Version
            </span>
            <p className="font-body text-body-md text-light-on-surface">
              &ldquo;{review.corrected}&rdquo;
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          <div className="p-gutter-md rounded-lg bg-light-error-container/40 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-error-container">
              Grammar Mistakes
            </span>
            <p className="font-body text-body-md text-light-on-surface">
              {review.mistakes_text || review.mistakesText}
            </p>
          </div>
          <div className="p-gutter-md rounded-lg bg-primary-soft/60 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-primary">
              Suggestions for Improvement
            </span>
            <p className="font-body text-body-md text-light-on-surface">
              {review.suggestion}
            </p>
            {Array.isArray(review.vocabulary_suggestions) &&
              review.vocabulary_suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {review.vocabulary_suggestions.map((v) => (
                    <span
                      key={v}
                      className="px-2 py-0.5 rounded-full bg-light-surface-container-lowest text-light-primary font-label text-label-sm"
                    >
                      {v}
                    </span>
                  ))}
                </div>
              )}
          </div>
          <div className="p-gutter-md rounded-lg bg-secondary-soft flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-secondary">
              Hindi Explanation
            </span>
            <p className="font-body text-body-md text-light-on-surface">
              {review.hindi}
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
