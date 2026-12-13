import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../../layouts/AppShell';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { speakText } from '../../utils/speech';
import { translateWithAi } from '../../services/aiService';

const SAMPLE_BY_LANG = {
  English: {
    translated: 'I have to go to college today.',
    script: '',
    pronunciation: '',
    hindi_meaning: 'Hindi Meaning: मुझे आज कॉलेज जाना है।',
    structure: 'Subject + Have to + Verb + Object',
    grammar_explanation: 'Use "have to" with "I" to express necessity or obligation.',
    words: [
      { term: 'I', meaning: 'Main' },
      { term: 'Have to', meaning: 'Karna hai / Zaroorat hai' },
      { term: 'Go', meaning: 'Jaana' },
      { term: 'College', meaning: 'College' },
    ],
    alternatives: [
      '"I need to go to college today."',
      '"I\'ve got to go to college today."',
    ],
    isSample: true,
  },
  Japanese: {
    translated: '今日、大学に行かなければなりません。',
    script: '今日、大学に行かなければなりません。',
    pronunciation: 'Kyou, daigaku ni ikanakereba narimasen.',
    hindi_meaning: 'Hindi Meaning: मुझे आज कॉलेज जाना है।',
    structure: 'Time + Place + に + Verb (must)',
    grammar_explanation: 'Use 〜なければなりません (~nakereba narimasen) for "must / have to".',
    words: [
      { term: '今日 (Kyou)', meaning: 'Aaj / Today' },
      { term: '大学 (Daigaku)', meaning: 'College' },
      { term: 'に (ni)', meaning: 'To / Direction' },
      { term: '行かなければ', meaning: 'Jaana hai / Must go' },
    ],
    alternatives: ['"今日、大学へ行きます。(Kyou, daigaku e ikimasu.)"'],
    isSample: true,
  },
  French: {
    translated: "Je dois aller à l'université aujourd'hui.",
    script: '',
    pronunciation: 'Zhuh dwah zah-lay ah loo-nee-vehr-see-tay oh-zhoor-dwee',
    hindi_meaning: 'Hindi Meaning: मुझे आज कॉलेज जाना है।',
    structure: 'Sujet + Devoir + Infinitif + Lieu',
    grammar_explanation: '"Devoir" conjugated as "dois" expresses obligation before an infinitive.',
    words: [
      { term: 'Je', meaning: 'Main / I' },
      { term: 'dois', meaning: 'karna hai / must' },
      { term: 'aller', meaning: 'jaana / to go' },
      { term: "l'université", meaning: 'college' },
    ],
    alternatives: ['"Il faut que j\'aille à la fac aujourd\'hui."'],
    isSample: true,
  },
  German: {
    translated: 'Ich muss heute zur Universität gehen.',
    script: '',
    pronunciation: 'Ikh moos hoy-teh tsoor oo-nee-vehr-zee-tayt gay-en',
    hindi_meaning: 'Hindi Meaning: मुझे आज कॉलेज जाना है।',
    structure: 'Subjekt + müssen + Zeit + Ort + Infinitiv',
    grammar_explanation: 'In German modal clauses, "muss" stays in position 2 and the infinitive moves to the end.',
    words: [
      { term: 'Ich', meaning: 'Main / I' },
      { term: 'muss', meaning: 'karna hai / must' },
      { term: 'heute', meaning: 'aaj / today' },
      { term: 'gehen', meaning: 'jaana / go' },
    ],
    alternatives: ['"Ich muss heute aufs College gehen."'],
    isSample: true,
  },
};

const SAMPLE_SENTENCES = [
  {
    hindi: 'Mujhe aaj ghar jaldi jaana hai.',
    english: 'I have to go home early today.',
  },
  {
    hindi: 'Use kal office jaana hai.',
    english: 'He has to go to the office tomorrow.',
  },
  {
    hindi: 'Humein English bolna seekhna hai.',
    english: 'We have to learn to speak English.',
  },
];

export default function TranslatorPage() {
  const { language, languages } = useLanguage();
  const { activeProfileId } = useLearning();
  const [targetLang, setTargetLang] = useState(language);
  const [inputText, setInputText] = useState('Mujhe aaj college jaana hai.');
  const [swapped, setSwapped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [aiError, setAiError] = useState('');
  const [result, setResult] = useState(
    () => SAMPLE_BY_LANG[language] || SAMPLE_BY_LANG.English
  );

  const runTranslate = async (
    textVal = inputText,
    langVal = targetLang,
    isSwapped = swapped
  ) => {
    const trimmed = textVal.trim();
    if (!trimmed || translating) return;

    setAiError('');
    setTranslating(true);
    try {
      const data = await translateWithAi({
        text: trimmed,
        sourceLanguage: isSwapped ? langVal : 'Hindi / Hinglish',
        targetLanguage: isSwapped ? 'Hindi' : langVal,
        learnerProfileId: activeProfileId,
      });
      setResult({ ...data, isSample: false });
    } catch (err) {
      setAiError(err.message || 'Translation failed. Please try again.');
    } finally {
      setTranslating(false);
    }
  };

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(result.translated).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleSwap = () => {
    const nextSwapped = !swapped;
    setSwapped(nextSwapped);
    const nextInput = nextSwapped ? result.translated : 'Mujhe aaj college jaana hai.';
    setInputText(nextInput);
    runTranslate(nextInput, targetLang, nextSwapped);
  };

  return (
    <AppShell activeNav="learn">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Think in Hindi. Speak in {targetLang}.
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant max-w-2xl text-pretty">
            Convert your Hindi thoughts into natural {targetLang} and understand how sentences are formed.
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

      {/* Dual Language Panels */}
      <section className="flex flex-col gap-gutter-md">
        <div className="grid grid-cols-1 lg:grid-cols-11 gap-gutter-md items-stretch">
          {/* Left Panel: Hindi Input */}
          <div className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/60 shadow-sm flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-light-primary">
                {swapped ? `${targetLang} Input` : 'Hindi / Hinglish Input'}
              </span>
              <button
                type="button"
                onClick={() => speakText(inputText, swapped ? targetLang : 'English')}
                aria-label="Speak Hindi input"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-secondary-soft text-light-secondary"
              >
                <span className="material-symbols-outlined text-[18px]">mic</span>
              </button>
            </div>
            <textarea
              rows={4}
              aria-label="Hindi text input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="w-full border-0 bg-light-surface-container-low rounded-md p-gutter-md font-body text-body-lg text-light-on-surface focus:ring-2 focus:ring-light-primary/20 outline-none resize-none"
            />
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Gemini AI Translator
              </span>
              <button
                type="button"
                disabled={translating}
                onClick={() => runTranslate()}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
              >
                <span>{translating ? 'Translating...' : 'Translate'}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>

          {/* Center Swap Button */}
          <div className="lg:col-span-1 flex items-center justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap languages"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-primary shadow-sm hover:bg-primary-soft"
            >
              <span className="material-symbols-outlined text-[22px]">swap_horiz</span>
            </button>
          </div>

          {/* Right Panel: Target Translation */}
          <div className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/60 shadow-sm flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-xs flex-wrap">
              <div className="flex items-center gap-gutter-xs">
                <span className="font-label text-label-lg text-light-secondary">
                  {swapped ? 'Hindi Translation' : `${targetLang} Translation`}
                </span>
                {!swapped && (
                  <select
                    aria-label="Select target translation language"
                    value={targetLang}
                    onChange={(e) => {
                      const nextLang = e.target.value;
                      setTargetLang(nextLang);
                      runTranslate(inputText, nextLang, swapped);
                    }}
                    className="px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-label-sm font-label text-light-on-surface focus:border-light-primary outline-none"
                  >
                    {languages.map((l) => (
                      <option key={l.name} value={l.name}>
                        {l.flag} {l.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => speakText(result.translated, targetLang)}
                  aria-label="Listen to English translation"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary-soft text-light-primary"
                >
                  <span className="material-symbols-outlined text-[18px]">volume_up</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy translation"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {copied ? 'check' : 'content_copy'}
                  </span>
                </button>
              </div>
            </div>
            <div className="flex-1 p-gutter-md rounded-md bg-primary-soft/50 flex flex-col justify-center gap-1">
              <p className="font-headline text-headline-sm text-light-on-surface">
                {translating ? 'Translating with Gemini AI...' : result.translated}
              </p>
              {!translating && Boolean(result.script) && result.script !== result.translated && (
                <p className="font-body text-body-md text-light-on-surface">
                  {result.script}
                </p>
              )}
              {!translating && Boolean(result.pronunciation) && (
                <p className="font-mono text-mono-md text-light-primary">
                  {result.pronunciation}
                </p>
              )}
            </div>
            <div className="flex items-center justify-between text-light-on-surface-variant">
              <span className="font-body text-body-md">
                {copied ? 'Copied to clipboard!' : `Natural spoken ${swapped ? 'Hindi' : targetLang}`}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                {result.isSample ? 'Sample' : `Gemini AI${result.model_used ? ` · ${result.model_used}` : ''}`}
              </span>
            </div>
          </div>
        </div>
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
      </section>

      {/* Educational Explanation Card */}
      <section className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-light-outline-variant/40 pb-gutter-md">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">
              How This Sentence Works
            </span>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              {result.hindi_meaning || result.hindiMeaning}
            </h2>
            {Boolean(result.grammar_explanation) && (
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                {result.grammar_explanation}
              </p>
            )}
          </div>
          <div className="px-3.5 py-2 rounded-md bg-secondary-soft text-light-on-secondary-container font-mono text-mono-md shrink-0">
            {result.structure}
          </div>
        </div>

        {/* Word Explanation */}
        <div className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md text-light-on-surface">
            Word Explanation
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm">
            {result.words.map((w) => (
              <div
                key={w.term}
                className="p-gutter-md rounded-lg bg-light-surface-container-low flex flex-col gap-gutter-xs"
              >
                <span className="font-title text-title-md text-light-primary">
                  {w.term}
                </span>
                <span className="font-body text-body-md text-light-on-surface-variant">
                  {w.meaning}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Alternative Natural Translations */}
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-md text-light-on-surface">
            Alternative Natural Translations
          </h3>
          <div className="flex flex-wrap gap-gutter-sm">
            {result.alternatives.map((alt) => (
              <span
                key={alt}
                className="px-3.5 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant/50 font-body text-body-md text-light-on-surface"
              >
                {alt}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Practice Similar Sentences */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Practice Similar Sentences
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          {SAMPLE_SENTENCES.map((item) => (
            <button
              key={item.hindi}
              type="button"
              onClick={() => {
                setSwapped(false);
                setInputText(item.hindi);
                runTranslate(item.hindi, targetLang, false);
              }}
              className="text-left h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm hover:border-light-primary transition-colors flex flex-col justify-between gap-gutter-sm"
            >
              <p className="font-title text-title-md text-light-on-surface">
                &ldquo;{item.hindi}&rdquo;
              </p>
              <p className="font-body text-body-md text-light-primary">
                {item.english}
              </p>
            </button>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
