import React, { useEffect, useRef, useState } from 'react';
import AppShell from '../../layouts/AppShell';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { ASK_LANG_DATA } from '../../data/learningData';
import { ASSETS } from '../../data/assets';
import { askAiTeacher, askAiTeacherWithImage } from '../../services/aiService';
import {
  formatFileSize,
  validateSelectedImage,
} from '../../utils/imageValidation';

export default function AskTeacherPage() {
  const { language, flag } = useLanguage();
  const { activeProfile, activeProfileId } = useLearning();
  const data = ASK_LANG_DATA[language] || ASK_LANG_DATA.English;

  const [questionInput, setQuestionInput] = useState('');
  const [threads, setThreads] = useState([]);
  const [cleared, setCleared] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState('');
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [imageError, setImageError] = useState('');
  const inputRef = useRef(null);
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

  // Isolate chat threads per learner profile
  useEffect(() => {
    setThreads([]);
    setCleared(false);
    setAiError('');
    setSelectedImageFile(null);
    setImageError('');
  }, [activeProfileId]);

  const fillQuestion = (text) => {
    setQuestionInput(text.trim());
    inputRef.current?.focus();
  };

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

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = questionInput.trim();
    if ((!trimmed && !selectedImageFile) || loadingAi) return;

    setAiError('');
    setImageError('');
    setLoadingAi(true);

    const history = threads.slice(-4).flatMap((t) => [
      { role: 'user', content: t.question },
      { role: 'assistant', content: t.answer.correct },
    ]);

    try {
      let answer;
      let attachedPreview = '';
      let displayQuestion = trimmed;

      if (selectedImageFile) {
        attachedPreview = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(selectedImageFile);
        });
        answer = await askAiTeacherWithImage({
          file: selectedImageFile,
          question: trimmed,
          targetLanguage: language,
          learnerProfileId: activeProfileId,
        });
        displayQuestion =
          trimmed || `Uploaded study image: ${selectedImageFile.name}`;
      } else {
        answer = await askAiTeacher({
          question: trimmed,
          targetLanguage: language,
          learnerProfileId: activeProfileId,
          history,
        });
      }

      setThreads((prev) => [
        ...prev,
        { question: displayQuestion, imagePreview: attachedPreview, answer },
      ]);
      setCleared(false);
      setQuestionInput('');
      handleClearImage();
    } catch (err) {
      setAiError(err.message || 'Unable to get a response from AI Teacher right now.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleClear = () => {
    setThreads([]);
    setCleared(true);
    setAiError('');
    setQuestionInput('');
    handleClearImage();
    inputRef.current?.focus();
  };

  const hasScript = Boolean(data.script);
  const hasPronunciation = Boolean(data.pronunciation);

  const renderAnswerCard = (ans, isLiveAi = false) => (
    <div className="flex items-start gap-gutter-sm">
      <img
        src={ASSETS.aiTeacherAltUrl}
        onError={(e) => {
          e.currentTarget.src = ASSETS.aiTeacherAvatar;
        }}
        alt="SpeakMate AI Teacher"
        className="w-9 h-9 rounded-full object-cover shrink-0"
      />
      <div className="flex-1 bg-light-surface-container-lowest rounded-xl rounded-tl-sm p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-xs flex-wrap">
            <span className="inline-flex self-start px-2.5 py-0.5 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
              Correct Answer
            </span>
            {isLiveAi && (
              <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                Gemini AI{ans.model_used ? ` · ${ans.model_used}` : ''}
              </span>
            )}
          </div>
          <p className="font-body text-body-lg text-light-on-surface text-pretty">
            {ans.correct}
          </p>
        </div>

        {(Boolean(ans.script) || Boolean(ans.pronunciation)) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            {Boolean(ans.script) && (
              <div className="p-gutter-sm rounded-md bg-light-surface-container-low flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Native Script
                </span>
                <p className="font-title text-title-md text-light-on-surface">
                  {ans.script}
                </p>
              </div>
            )}
            {Boolean(ans.pronunciation) && (
              <div className="p-gutter-sm rounded-md bg-light-surface-container-low flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Pronunciation
                </span>
                <p className="font-mono text-mono-md text-light-primary">
                  {ans.pronunciation}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          <div className="p-gutter-md rounded-md bg-secondary-soft text-light-on-secondary-container flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-secondary">
              Hindi Meaning
            </span>
            <p className="font-body text-body-md text-pretty">{ans.hindi}</p>
          </div>
          <div className="p-gutter-md rounded-md bg-light-surface-container-low flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-primary">
              English Meaning
            </span>
            <p className="font-body text-body-md text-pretty text-light-on-surface">
              {ans.english}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
            Grammar Explanation
          </span>
          <p className="font-body text-body-md text-light-on-surface text-pretty">
            {ans.grammar}
          </p>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
            Examples
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            {ans.examples.map((ex) => (
              <div
                key={ex.main}
                className="p-gutter-sm rounded-md bg-light-surface-container-low"
              >
                <p className="font-title text-title-md text-light-on-surface">
                  {ex.main}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {ex.sub}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="p-gutter-md rounded-md bg-success-container/50 border border-success/20 flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-on-success-container">
            Practice Question
          </span>
          <p className="font-body text-body-md text-light-on-surface">
            {ans.practice}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <AppShell
      activeNav="ask-ai"
      mainClassName="flex-1 flex flex-col min-h-[calc(100dvh-4rem)] lg:min-h-screen pb-24 lg:pb-0"
    >
      {/* Page Header */}
      <div className="bg-light-surface-container-lowest border-b border-light-outline-variant/50 px-gutter-md md:px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <img
            src={ASSETS.aiTeacherAvatar}
            alt="SpeakMate AI Teacher"
            className="w-10 h-10 rounded-full object-cover border border-light-outline-variant/50"
          />
          <div>
            <div className="flex items-center gap-gutter-xs flex-wrap">
              <h1 className="font-headline text-title-lg text-light-on-surface">
                {data.title}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
                {flag} {language}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {data.subtitle}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              add
            </span>
            <span>New Doubt</span>
          </button>
          {(threads.length > 0 || !cleared) && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                delete_sweep
              </span>
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 max-w-6xl w-full mx-auto">
        {/* Recent Conversations & Suggested Questions (Desktop) */}
        <aside className="hidden xl:flex xl:col-span-4 flex-col gap-gutter-lg p-gutter-lg border-r border-light-outline-variant/40">
          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Suggested Questions
            </span>
            <div className="flex flex-col gap-gutter-xs">
              {data.suggested.map((q, idx) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => fillQuestion(q)}
                  className={
                    idx === 0
                      ? 'text-left p-gutter-sm rounded-md bg-primary-soft text-light-primary font-label text-label-sm hover:opacity-90'
                      : 'text-left p-gutter-sm rounded-md bg-light-surface-container-lowest border border-light-outline-variant/50 text-light-on-surface font-body text-body-md hover:border-light-primary'
                  }
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Recent Conversations
            </span>
            <div className="flex flex-col gap-gutter-xs">
              {data.history.map((h, idx) => (
                <button
                  key={h.title}
                  type="button"
                  onClick={() => {
                    setCleared(false);
                    setThreads([]);
                  }}
                  className={`text-left p-gutter-sm rounded-md ${
                    idx === 0
                      ? 'bg-light-surface-container-low'
                      : 'hover:bg-light-surface-container-low cursor-pointer'
                  }`}
                >
                  <p className="font-label text-label-sm text-light-on-surface">
                    {h.title}
                  </p>
                  <p className="font-body text-label-sm text-light-on-surface-variant">
                    {h.meta}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Chat Area */}
        <div className="xl:col-span-8 flex flex-col justify-between p-gutter-md md:p-gutter-lg gap-gutter-lg">
          {/* Mobile Suggested Chips */}
          <div className="xl:hidden flex flex-wrap gap-gutter-xs">
            {data.suggested.slice(0, 2).map((q, idx) => (
              <button
                key={q}
                type="button"
                onClick={() => fillQuestion(q)}
                className={
                  idx === 0
                    ? 'px-3 py-1.5 rounded-full bg-primary-soft text-light-primary font-label text-label-sm'
                    : 'px-3 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-sm'
                }
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat Thread */}
          <div className="flex-1 flex flex-col gap-gutter-lg">
            {cleared && threads.length === 0 ? (
              <div className="p-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/50 text-center flex flex-col gap-gutter-xs">
                <p className="font-title text-title-md text-light-on-surface">
                  Ready for your next question!
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Tap a suggested question or type anything in Hindi, English, or Hinglish below.
                </p>
              </div>
            ) : (
              !cleared && (
                <>
                  <div className="flex items-start justify-end gap-gutter-sm">
                    <div className="bg-light-primary text-light-on-primary rounded-xl rounded-tr-sm p-gutter-md shadow-sm max-w-lg">
                      <p className="font-body text-body-lg">{data.question}</p>
                    </div>
                    <img
                      src={activeProfile.avatar || ASSETS.aaravAvatar}
                      alt={activeProfile.name || 'Learner'}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                  </div>
                  {renderAnswerCard(
                    {
                      ...data,
                      script: hasScript ? data.script : '',
                      pronunciation: hasPronunciation ? data.pronunciation : '',
                    },
                    false
                  )}
                </>
              )
            )}

            {threads.map((t, idx) => (
              <React.Fragment key={idx}>
                <div className="flex items-start justify-end gap-gutter-sm">
                  <div className="bg-light-primary text-light-on-primary rounded-xl rounded-tr-sm p-gutter-md shadow-sm max-w-lg flex flex-col gap-gutter-xs">
                    {t.imagePreview && (
                      <img
                        src={t.imagePreview}
                        alt="Uploaded study attachment"
                        className="max-h-44 w-auto rounded-md object-contain bg-white/10"
                      />
                    )}
                    <p className="font-body text-body-lg">{t.question}</p>
                  </div>
                  <img
                    src={activeProfile.avatar || ASSETS.aaravAvatar}
                    alt={activeProfile.name || 'Learner'}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                </div>
                {renderAnswerCard(t.answer, true)}
              </React.Fragment>
            ))}

            {loadingAi && (
              <div className="flex items-start gap-gutter-sm">
                <img
                  src={ASSETS.aiTeacherAvatar}
                  alt="SpeakMate AI Teacher"
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <div className="bg-light-surface-container-lowest rounded-xl rounded-tl-sm p-gutter-md border border-light-outline-variant/50 shadow-sm flex items-center gap-gutter-sm">
                  <div className="w-4 h-4 rounded-full border-2 border-primary-soft border-t-light-primary animate-spin" />
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    {selectedImageFile
                      ? 'Analyzing your image and preparing explanation...'
                      : 'SpeakMate AI Teacher is preparing your explanation...'}
                  </span>
                </div>
              </div>
            )}

            {aiError && (
              <div
                role="alert"
                className="p-gutter-md rounded-lg bg-light-error-container border border-light-error/30 text-light-on-error-container font-body text-body-md flex items-start gap-gutter-xs"
              >
                <span className="material-symbols-outlined text-[20px] text-light-error shrink-0 mt-0.5">
                  error
                </span>
                <span>{aiError}</span>
              </div>
            )}
          </div>

          {imageError && (
            <div
              role="alert"
              className="p-gutter-sm rounded-md bg-light-error-container border border-light-error/30 text-light-on-error-container font-label text-label-sm flex items-center justify-between gap-gutter-sm"
            >
              <span>{imageError}</span>
              <button
                type="button"
                onClick={() => setImageError('')}
                className="hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {selectedImageFile && imagePreviewUrl && (
            <div className="p-gutter-sm rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/60 flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <img
                  src={imagePreviewUrl}
                  alt={`Preview of ${selectedImageFile.name}`}
                  className="w-14 h-14 rounded-md object-cover border border-light-outline-variant/40 shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-light-on-surface truncate">
                    {selectedImageFile.name}
                  </p>
                  <p className="font-body text-label-sm text-light-on-surface-variant">
                    {formatFileSize(selectedImageFile.size)} · Add an optional note or send directly
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearImage}
                aria-label="Remove attached image"
                className="px-3 py-1 rounded-full bg-light-error-container/60 text-light-on-error-container font-label text-label-sm shrink-0"
              >
                Remove
              </button>
            </div>
          )}

          {/* Composer with Text, Mic, Image Upload, Send */}
          <form
            onSubmit={handleSend}
            className="sticky bottom-16 lg:static z-20 bg-light-surface-container-lowest rounded-xl p-gutter-sm border border-light-outline-variant shadow-sm flex items-center gap-gutter-xs sm:gap-gutter-sm"
          >
            <input
              ref={fileRef}
              type="file"
              aria-label="Choose question image file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleSelectImageFile(file);
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Upload image of question"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-[20px]">
                add_photo_alternate
              </span>
            </button>

            <button
              type="button"
              onClick={() => fillQuestion(data.suggested[0])}
              aria-label={`Insert sample ${language} question`}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-secondary-soft text-light-secondary hover:opacity-90 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-[20px]">mic</span>
            </button>

            <input
              ref={inputRef}
              type="text"
              aria-label={`Ask AI ${language} Teacher`}
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder={data.placeholder}
              className="flex-1 min-w-0 border-0 bg-transparent text-light-on-surface placeholder:text-light-on-surface-variant/70 font-body text-body-lg focus:ring-0 outline-none"
            />

            <button
              type="submit"
              disabled={loadingAi}
              aria-label="Send question"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">send</span>
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
