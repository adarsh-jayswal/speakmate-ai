import React, { useEffect, useRef, useState } from 'react';
import AppShell from '../../layouts/AppShell';
import { ASSETS } from '../../data/assets';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import {
  solveHomeworkImageWithAi,
  solveHomeworkWithAi,
} from '../../services/aiService';
import {
  formatFileSize,
  validateSelectedImage,
} from '../../utils/imageValidation';

const HOMEWORK_CATEGORIES = [
  'Hindi to English Translation',
  'Grammar Exercises',
  'Sentence Formation',
  'Paragraph Writing',
  'Essay Writing',
  'Letter and Application Writing',
  'School Homework',
];

const INITIAL_SOLUTION = {
  isSample: true,
  tag: 'Simple Present Tense',
  question: 'Translate: Main roz school jaata hoon.',
  answer: '"I go to school every day."',
  why: 'This sentence describes a daily routine, so we use the simple present tense.',
  steps: [
    'Identify the subject: "Main" → "I".',
    'Recognize the habitual verb ending "जाता हूँ" → Simple Present Tense ("go").',
    'Add destination & time phrase: "to school every day".',
  ],
  extra_explain:
    'Subject "I" + Base Verb "go" + "to school every day". For habitual actions in Hindi ("ता हूँ / ती हूँ"), use Simple Present.',
  examples: [
    'Main roz padhta hoon. → I study every day.',
    'Woh roz park jaati hai. → She goes to the park every day.',
  ],
  practice: 'Try translating: "Main roz subah paani peeta hoon."',
};

export default function HomeworkPage() {
  const { language } = useLanguage();
  const { activeProfileId } = useLearning();
  const [selectedCategory, setSelectedCategory] = useState('Hindi to English Translation');
  const [question, setQuestion] = useState('Translate: Main roz school jaata hoon.');
  const [solution, setSolution] = useState(INITIAL_SOLUTION);
  const [extraPanel, setExtraPanel] = useState('');
  const [solving, setSolving] = useState(false);
  const [aiError, setAiError] = useState('');
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [solvedImageUrl, setSolvedImageUrl] = useState('');
  const [imageError, setImageError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!selectedImageFile) {
      setImagePreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(selectedImageFile);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedImageFile]);

  const handleSelectImageFile = (file) => {
    if (!file) return;
    const check = validateSelectedImage(file);
    if (!check.valid) {
      setImageError(check.error);
      return;
    }
    setImageError('');
    setAiError('');
    setSelectedImageFile(file);
  };

  const handleClearImage = () => {
    setSelectedImageFile(null);
    setImageError('');
    if (fileRef.current) {
      fileRef.current.value = '';
    }
  };

  const handleAskAi = async () => {
    const trimmed = question.trim();
    if ((!trimmed && !selectedImageFile) || solving) {
      if (!trimmed && !selectedImageFile) {
        setAiError('Please type a homework question or upload an image first.');
      }
      return;
    }

    setAiError('');
    setSolving(true);
    setExtraPanel('');
    try {
      let data;
      if (selectedImageFile) {
        const snapshotPreview = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(selectedImageFile);
        });
        data = await solveHomeworkImageWithAi({
          file: selectedImageFile,
          question: trimmed,
          category: selectedCategory,
          targetLanguage: language,
          learnerProfileId: activeProfileId,
        });
        setSolvedImageUrl(snapshotPreview);
      } else {
        data = await solveHomeworkWithAi({
          question: trimmed,
          category: selectedCategory,
          targetLanguage: language,
          learnerProfileId: activeProfileId,
        });
        setSolvedImageUrl('');
      }
      setSolution({ ...data, isSample: false });
    } catch (err) {
      setAiError(err.message || 'Unable to solve homework right now.');
    } finally {
      setSolving(false);
    }
  };

  return (
    <AppShell activeNav="homework">
      {/* Heading */}
      <section className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
          Let&apos;s Solve Your Homework Together!
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant max-w-2xl text-pretty">
          Upload a question or type it in Hindi or English. Your AI teacher will explain the solution step by step.
        </p>
      </section>

      {/* Homework Categories */}
      <section className="flex flex-wrap items-center gap-gutter-xs">
        {HOMEWORK_CATEGORIES.map((cat) => {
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

      {/* Question Input + Drag & Drop Upload */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <div className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/60 shadow-sm flex flex-col justify-between gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-lg text-light-on-surface">
              Type Your Homework Question
            </span>
            <button
              type="button"
              onClick={() =>
                setQuestion('Write 5 lines on My Best Friend in simple English.')
              }
              aria-label="Speak homework question"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-secondary-soft text-light-secondary"
            >
              <span className="material-symbols-outlined text-[18px]">mic</span>
            </button>
          </div>
          <textarea
            rows={4}
            aria-label="Homework question input"
            placeholder="Type your question in Hindi, English, or Hinglish..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="w-full border-0 bg-light-surface-container-low rounded-md p-gutter-md font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:ring-2 focus:ring-light-primary/20 outline-none resize-none"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={solving}
              onClick={handleAskAi}
              className="inline-flex items-center gap-gutter-sm px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                auto_awesome
              </span>
              <span>{solving ? 'Solving with AI...' : 'Ask AI'}</span>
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

        {/* Drag & Drop Image Upload */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer?.files?.[0];
            if (dropped) {
              handleSelectImageFile(dropped);
            }
          }}
          className={`lg:col-span-5 bg-light-surface-container-lowest rounded-xl p-gutter-lg border-2 border-dashed transition-colors flex flex-col items-center justify-center text-center gap-gutter-md ${
            isDragging
              ? 'border-light-primary bg-primary-soft/30'
              : 'border-light-outline-variant'
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            aria-label="Upload homework question image"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                handleSelectImageFile(file);
              }
            }}
          />

          {selectedImageFile && imagePreviewUrl ? (
            <div className="w-full flex flex-col items-center gap-gutter-sm">
              <img
                src={imagePreviewUrl}
                alt={`Preview of ${selectedImageFile.name}`}
                className="max-h-40 w-auto rounded-lg object-contain border border-light-outline-variant/50 bg-light-surface-container-low"
              />
              <div className="flex flex-col gap-0.5">
                <p className="font-label text-label-sm text-light-on-surface truncate max-w-[240px]">
                  {selectedImageFile.name}
                </p>
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  {formatFileSize(selectedImageFile.size)} · Ready to analyze
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-gutter-md py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-primary font-label text-label-sm hover:bg-primary-soft"
                >
                  Change Image
                </button>
                <button
                  type="button"
                  onClick={handleClearImage}
                  className="px-gutter-md py-2 rounded-full bg-light-error-container/60 text-light-on-error-container font-label text-label-sm hover:opacity-90"
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <>
              <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary-soft text-light-primary">
                <span className="material-symbols-outlined text-[28px]">upload_file</span>
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Upload Homework Photo
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Drag and drop a notebook photo or worksheet image here (JPG, PNG, WEBP · max 5 MB).
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-gutter-lg py-2.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-primary font-label text-label-lg hover:bg-primary-soft"
              >
                Choose Image
              </button>
            </>
          )}

          {imageError && (
            <p
              role="alert"
              className="w-full p-gutter-sm rounded-md bg-light-error-container text-light-on-error-container font-label text-label-sm"
            >
              {imageError}
            </p>
          )}
        </div>
      </section>

      {/* Example Solved Homework Card */}
      <section className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between flex-wrap gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <img
              src={ASSETS.aiTeacherAvatar}
              alt="SpeakMate AI Teacher"
              className="w-9 h-9 rounded-full object-cover"
            />
            <span className="font-title text-title-md text-light-on-surface">
              Step-by-Step Solution
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
            {solution.tag}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div className="p-gutter-md rounded-lg bg-light-surface-container-low flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Question
            </span>
            <p className="font-title text-title-md text-light-on-surface">
              &ldquo;{solution.question}&rdquo;
            </p>
            {solvedImageUrl && (
              <img
                src={solvedImageUrl}
                alt="Uploaded homework question"
                className="mt-1 max-h-36 w-auto self-start rounded-md object-contain border border-light-outline-variant/50"
              />
            )}
          </div>
          <div className="p-gutter-md rounded-lg bg-primary-soft/60 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-primary uppercase">
              {solution.isSample ? 'Sample AI Answer' : `Gemini AI Answer${solution.model_used ? ` · ${solution.model_used}` : ''}`}
            </span>
            <p className="font-title text-title-lg text-light-primary">
              {solving ? 'Generating step-by-step solution...' : solution.answer}
            </p>
          </div>
        </div>

        <div className="p-gutter-md rounded-lg bg-secondary-soft text-light-on-secondary-container flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-secondary">
            Why this works
          </span>
          <p className="font-body text-body-lg">{solution.why}</p>
        </div>

        {Array.isArray(solution.steps) && solution.steps.length > 0 && (
          <div className="p-gutter-md rounded-lg bg-light-surface-container-low flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Step-by-Step Breakdown
            </span>
            <ol className="list-decimal list-inside flex flex-col gap-1 font-body text-body-md text-light-on-surface">
              {solution.steps.map((stepText, idx) => (
                <li key={idx}>{stepText}</li>
              ))}
            </ol>
          </div>
        )}

        {extraPanel === 'explain' && (
          <div className="p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/40">
            <p className="font-body text-body-md text-light-on-surface">
              <strong>Detailed Breakdown:</strong> {solution.extra_explain || solution.extraExplain}
            </p>
          </div>
        )}

        {extraPanel === 'examples' && (
          <div className="p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-primary">
              More Examples
            </span>
            {solution.examples.map((ex) => (
              <p key={ex} className="font-body text-body-md text-light-on-surface">
                • {ex}
              </p>
            ))}
          </div>
        )}

        {extraPanel === 'practice' && (
          <div className="p-gutter-md rounded-lg bg-success-container/40 border border-success/20">
            <p className="font-body text-body-md text-on-success-container">
              <strong>Practice Prompt:</strong> {solution.practice}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant/40">
          <button
            type="button"
            onClick={() =>
              setExtraPanel((prev) => (prev === 'explain' ? '' : 'explain'))
            }
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full bg-primary-soft text-light-primary font-label text-label-lg hover:bg-light-surface-container-high"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              lightbulb
            </span>
            <span>Explain Answer</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setExtraPanel((prev) => (prev === 'examples' ? '' : 'examples'))
            }
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:border-light-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              format_list_bulleted
            </span>
            <span>Give More Examples</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setExtraPanel((prev) => (prev === 'practice' ? '' : 'practice'))
            }
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:border-light-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              quiz
            </span>
            <span>Practice Similar Questions</span>
          </button>
        </div>
      </section>
    </AppShell>
  );
}
