import React, { useCallback, useEffect, useRef, useState } from 'react';
import AppShell from '../../layouts/AppShell';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import { SP_LANG_DATA } from '../../data/learningData';
import { ASSETS } from '../../data/assets';
import {
  LANG_LOCALE_MAP,
  createSpeechRecognizer,
  isMediaRecorderSupported,
  isSpeechRecognitionSupported,
  requestMicrophoneAccess,
  speakText,
  startAudioClipRecorder,
  validateAudioBlobForUpload,
} from '../../utils/speech';
import { sendSpeakingTurn, transcribeSpeakingAudio } from '../../services/aiService';

export default function AiSpeakingPartnerPage() {
  const { language, flag } = useLanguage();
  const { activeProfile, activeProfileId, recordPracticeCompletion } = useLearning();
  const data = SP_LANG_DATA[language] || SP_LANG_DATA.English;

  const speechSupported = isSpeechRecognitionSupported();
  const recorderSupported = isMediaRecorderSupported();

  const [showHindiMeaning, setShowHindiMeaning] = useState(true);
  const [selectedTopicIdx, setSelectedTopicIdx] = useState(0);
  const [inputText, setInputText] = useState('');
  const [extraTurns, setExtraTurns] = useState([]);
  const [clearedStarter, setClearedStarter] = useState(false);
  // voiceMode: 'speech' (Web Speech API) | 'recorder' (MediaRecorder + Gemini Audio)
  const [voiceMode, setVoiceMode] = useState(() =>
    speechSupported ? 'speech' : recorderSupported ? 'recorder' : 'speech'
  );
  // voiceState: 'idle' | 'requesting' | 'listening' | 'recording' | 'recorded' | 'transcribing'
  const [voiceState, setVoiceState] = useState('idle');
  const [hasInterimTranscript, setHasInterimTranscript] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [voiceStatusNote, setVoiceStatusNote] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedAudio, setRecordedAudio] = useState(null); // { blob, filename, url }
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState('');
  const [sessionCounter, setSessionCounter] = useState(1);

  const recognizerRef = useRef(null);
  const recorderRef = useRef(null);
  const timerRef = useRef(null);
  const inputRef = useRef(null);

  const activeTopic = data.topics[selectedTopicIdx] || data.topic;
  const conversationId = `sp-${activeProfileId || 'guest'}-${selectedTopicIdx}-${sessionCounter}`;

  const clearRecordedAudio = useCallback(() => {
    setRecordedAudio((prev) => {
      if (prev?.url) {
        try {
          URL.revokeObjectURL(prev.url);
        } catch {
          // Ignore URL cleanup errors
        }
      }
      return null;
    });
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopVoiceCapture = useCallback(
    (abort = false) => {
      stopTimer();
      if (recognizerRef.current) {
        try {
          if (abort) {
            recognizerRef.current.abort();
          } else {
            recognizerRef.current.stop();
          }
        } catch {
          // Ignore stop errors if recognition already ended
        }
        recognizerRef.current = null;
      }
      if (recorderRef.current) {
        try {
          if (abort) {
            recorderRef.current.cancel();
          } else {
            recorderRef.current.stop();
          }
        } catch {
          // Ignore MediaRecorder stop errors
        }
        recorderRef.current = null;
      }
      if (abort) {
        clearRecordedAudio();
        setRecordingSeconds(0);
      }
      setVoiceState('idle');
      setHasInterimTranscript(false);
    },
    [clearRecordedAudio, stopTimer]
  );

  // Isolate conversation history and stop recording when switching learner profiles or language
  useEffect(() => {
    stopVoiceCapture(true);
    setExtraTurns([]);
    setClearedStarter(false);
    setAiError('');
    setVoiceError('');
    setVoiceStatusNote('');
  }, [activeProfileId, language, stopVoiceCapture]);

  useEffect(() => () => stopVoiceCapture(true), [stopVoiceCapture]);

  const startMediaRecorderFlow = async () => {
    setVoiceError('');
    setVoiceStatusNote('');
    clearRecordedAudio();
    setRecordingSeconds(0);

    if (!recorderSupported) {
      setVoiceError(
        `Neither browser speech recognition nor MediaRecorder is available in this browser. You can type your ${language} sentence below.`
      );
      return;
    }

    setVoiceState('requesting');
    const started = await startAudioClipRecorder({
      onStop: (blob, filename) => {
        stopTimer();
        recorderRef.current = null;
        const check = validateAudioBlobForUpload(blob);
        if (!check.valid) {
          setVoiceError(check.error);
          setVoiceState('idle');
          return;
        }
        const url = URL.createObjectURL(blob);
        setRecordedAudio({ blob, filename, url });
        setVoiceState('recorded');
      },
      onError: (msg) => {
        stopTimer();
        recorderRef.current = null;
        setVoiceError(msg);
        setVoiceState('idle');
      },
    });

    if (!started.ok) {
      setVoiceState('idle');
      setVoiceError(started.error);
      return;
    }

    recorderRef.current = started.recorder;
    setVoiceState('recording');
    timerRef.current = setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
  };

  const handleStopMediaRecorder = () => {
    stopTimer();
    if (recorderRef.current) {
      recorderRef.current.stop();
      recorderRef.current = null;
    } else {
      setVoiceState('idle');
    }
  };

  const handleTranscribeRecordedClip = async () => {
    if (!recordedAudio?.blob || voiceState === 'transcribing') return;
    const check = validateAudioBlobForUpload(recordedAudio.blob);
    if (!check.valid) {
      setVoiceError(check.error);
      return;
    }

    setVoiceError('');
    setVoiceStatusNote('');
    setVoiceState('transcribing');
    try {
      const result = await transcribeSpeakingAudio({
        audioBlob: recordedAudio.blob,
        filename: recordedAudio.filename,
        targetLanguage: language,
        learnerProfileId: activeProfileId,
      });
      const text = (result?.transcript || '').trim();
      if (!text) {
        setVoiceError(
          result?.confidence_note ||
            'No clear speech was detected in the recording. Please try speaking closer to your mic.'
        );
        setVoiceState('recorded');
        return;
      }
      setInputText((prev) => [prev.trim(), text].filter(Boolean).join(' ').trim());
      setVoiceStatusNote(
        `Transcribed (${result.detected_language || language}) — review or edit below before sending.`
      );
      clearRecordedAudio();
      setVoiceState('idle');
      inputRef.current?.focus();
    } catch (err) {
      setVoiceError(err.message || 'Unable to transcribe the recorded audio clip.');
      setVoiceState('recorded');
    }
  };

  const toggleVoiceInput = async () => {
    if (voiceState === 'listening') {
      stopVoiceCapture(false);
      inputRef.current?.focus();
      return;
    }
    if (voiceState === 'recording') {
      handleStopMediaRecorder();
      return;
    }
    if (voiceState === 'requesting' || voiceState === 'transcribing') {
      return;
    }

    setVoiceError('');
    setVoiceStatusNote('');

    // Use MediaRecorder fallback automatically when selected or when Web Speech API is unsupported
    if (voiceMode === 'recorder' || !speechSupported) {
      if (voiceMode !== 'recorder') {
        setVoiceMode('recorder');
      }
      await startMediaRecorderFlow();
      return;
    }

    setVoiceState('requesting');
    const permission = await requestMicrophoneAccess();
    if (!permission.ok) {
      setVoiceState('idle');
      setVoiceError(permission.error);
      return;
    }

    const recognizer = createSpeechRecognizer({
      languageName: language,
      initialText: inputText,
      onTranscript: (combinedText, isInterim) => {
        setInputText(combinedText);
        setHasInterimTranscript(isInterim);
      },
      onError: (friendlyMessage) => {
        setVoiceError(friendlyMessage);
        setVoiceState('idle');
        setHasInterimTranscript(false);
        recognizerRef.current = null;
      },
      onEnd: () => {
        setVoiceState('idle');
        setHasInterimTranscript(false);
        recognizerRef.current = null;
      },
    });

    if (!recognizer) {
      if (recorderSupported) {
        setVoiceMode('recorder');
        await startMediaRecorderFlow();
        return;
      }
      setVoiceState('idle');
      setVoiceError('Speech recognition is unavailable in this browser.');
      return;
    }

    try {
      recognizerRef.current = recognizer;
      recognizer.start();
      setVoiceState('listening');
    } catch {
      recognizerRef.current = null;
      setVoiceState('idle');
      setVoiceError('Could not start microphone transcription. Try Audio Recorder mode or type below.');
    }
  };

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || loadingAi) return;

    if (voiceState === 'listening') {
      stopVoiceCapture(false);
    }

    setAiError('');
    setVoiceError('');
    setLoadingAi(true);

    const history = extraTurns.slice(-6).flatMap((turn) => [
      { role: 'user', content: turn.user },
      { role: 'assistant', content: `${turn.ai.corrected} ${turn.ai.next_prompt}` },
    ]);

    try {
      const reply = await sendSpeakingTurn({
        message: trimmed,
        topic: activeTopic,
        conversationId,
        targetLanguage: language,
        learnerProfileId: activeProfileId,
        history,
      });
      setExtraTurns((prev) => [...prev, { user: trimmed, ai: reply }]);
      recordPracticeCompletion('Speaking', 1);
      setInputText('');
    } catch (err) {
      setAiError(err.message || 'Unable to get a speaking partner response.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    sendMessage(inputText);
  };

  const handleNewConversation = () => {
    stopVoiceCapture(true);
    setExtraTurns([]);
    setClearedStarter(false);
    setAiError('');
    setVoiceError('');
    setInputText('');
    setSessionCounter((c) => c + 1);
  };

  const handleClearChat = () => {
    stopVoiceCapture(true);
    setExtraTurns([]);
    setClearedStarter(true);
    setAiError('');
    setVoiceError('');
    setInputText('');
    setSessionCounter((c) => c + 1);
  };

  return (
    <AppShell
      activeNav="speaking-partner"
      mainClassName="flex-1 flex flex-col min-h-[calc(100dvh-4rem)] lg:min-h-screen pb-24 lg:pb-0"
    >
      {/* Top Action Bar */}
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
                AI Speaking Partner
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
                {flag} {language}
              </span>
            </div>
            <p className="font-body text-body-md text-success">{data.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              add
            </span>
            <span>Start New Conversation</span>
          </button>
          <button
            type="button"
            disabled={voiceState === 'requesting' || voiceState === 'transcribing'}
            onClick={toggleVoiceInput}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label text-label-sm transition-opacity disabled:opacity-60 ${
              voiceState === 'listening' || voiceState === 'recording'
                ? 'bg-light-secondary text-light-on-secondary'
                : 'bg-secondary-soft text-light-secondary hover:opacity-90'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {voiceState === 'listening' || voiceState === 'recording'
                ? 'stop_circle'
                : 'graphic_eq'}
            </span>
            <span>
              {voiceState === 'requesting'
                ? 'Requesting Mic...'
                : voiceState === 'listening'
                ? 'Stop Listening'
                : voiceState === 'recording'
                ? `Stop Recording (${recordingSeconds}s)`
                : voiceState === 'transcribing'
                ? 'Transcribing...'
                : voiceMode === 'recorder'
                ? 'Record Voice Clip'
                : 'Voice Practice'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleClearChat}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              delete_sweep
            </span>
            <span>Clear Chat</span>
          </button>
        </div>
      </div>

      {/* Topic & History + Chat Split */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 max-w-6xl w-full mx-auto">
        {/* Left Topic & History Column (desktop) */}
        <aside className="hidden xl:flex xl:col-span-4 flex-col gap-gutter-lg p-gutter-lg border-r border-light-outline-variant/40">
          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Practice Topics
            </span>
            <div className="flex flex-col gap-gutter-xs">
              {data.topics.map((topic, idx) => {
                const active = idx === selectedTopicIdx;
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => {
                      setSelectedTopicIdx(idx);
                      setClearedStarter(false);
                    }}
                    className={`text-left px-3.5 py-2.5 rounded-md transition-colors ${
                      active
                        ? 'bg-primary-soft text-light-primary font-label text-label-lg'
                        : 'bg-light-surface-container-lowest border border-light-outline-variant/50 text-light-on-surface font-body text-body-md hover:border-light-primary'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
              Conversation History
            </span>
            <div className="flex flex-col gap-gutter-xs">
              {data.history.map((h, idx) => (
                <button
                  key={h.title}
                  type="button"
                  onClick={handleNewConversation}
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

        {/* Main Chat Stream */}
        <div className="xl:col-span-8 flex flex-col justify-between p-gutter-md md:p-gutter-lg gap-gutter-lg">
          {/* Quick Action Chips */}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setShowHindiMeaning((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:border-light-primary"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                translate
              </span>
              <span>{showHindiMeaning ? 'Hide Hindi Meaning' : 'Show Hindi Meaning'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                sendMessage(
                  inputText.trim() || 'Yesterday I went to the library.'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:border-light-primary"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                spellcheck
              </span>
              <span>Correct My Sentence</span>
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary-soft text-light-secondary font-label text-label-sm">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                forum
              </span>
              <span>Topic: {activeTopic}</span>
            </span>
            {recorderSupported && (
              <button
                type="button"
                disabled={voiceState === 'listening' || voiceState === 'recording' || voiceState === 'transcribing'}
                onClick={() => {
                  setVoiceError('');
                  setVoiceStatusNote('');
                  setVoiceMode((m) => (m === 'speech' && speechSupported ? 'recorder' : speechSupported ? 'speech' : 'recorder'));
                }}
                aria-label="Switch voice input method"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm hover:border-light-primary disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  settings_voice
                </span>
                <span>
                  {voiceMode === 'recorder'
                    ? 'Mic: Audio Clip (Gemini)'
                    : 'Mic: Live Speech'}
                </span>
              </button>
            )}
          </div>

          {voiceState === 'listening' && (
            <div
              role="status"
              aria-live="polite"
              className="p-gutter-sm rounded-lg bg-secondary-soft border border-light-secondary/20 flex flex-wrap items-center justify-between gap-gutter-sm"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-light-error animate-pulse shrink-0" />
                <span className="font-label text-label-sm text-light-secondary">
                  Listening in {language} ({LANG_LOCALE_MAP[language] || 'en-US'})...{' '}
                  {hasInterimTranscript
                    ? 'Transcribing speech...'
                    : 'Speak clearly, edit your transcript below if needed, then press Send.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopVoiceCapture(false);
                  inputRef.current?.focus();
                }}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Done Speaking
              </button>
            </div>
          )}

          {voiceState === 'recording' && (
            <div
              role="status"
              aria-live="polite"
              className="p-gutter-sm rounded-lg bg-secondary-soft border border-light-secondary/20 flex flex-wrap items-center justify-between gap-gutter-sm"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-light-error animate-pulse shrink-0" />
                <span className="font-label text-label-sm text-light-secondary tabular-nums">
                  Recording {language} voice clip ({recordingSeconds}s)... Speak naturally, then click Stop.
                </span>
              </div>
              <button
                type="button"
                onClick={handleStopMediaRecorder}
                className="px-3 py-1 rounded-full bg-light-error text-white font-label text-label-sm hover:opacity-90"
              >
                Stop Recording
              </button>
            </div>
          )}

          {(voiceState === 'recorded' || voiceState === 'transcribing') && recordedAudio && (
            <div className="p-gutter-sm rounded-lg bg-light-surface-container-lowest border border-light-primary/30 shadow-sm flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-sm flex-1 min-w-0">
                <audio
                  controls
                  src={recordedAudio.url}
                  aria-label="Recorded voice clip preview"
                  className="h-9 max-w-full"
                />
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Preview recording, then transcribe into editable text.
                </span>
              </div>
              <div className="flex items-center gap-gutter-xs shrink-0">
                <button
                  type="button"
                  disabled={voiceState === 'transcribing'}
                  onClick={handleTranscribeRecordedClip}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    transcribe
                  </span>
                  <span>
                    {voiceState === 'transcribing' ? 'Transcribing...' : 'Transcribe Audio'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={voiceState === 'transcribing'}
                  onClick={() => {
                    clearRecordedAudio();
                    setVoiceState('idle');
                  }}
                  className="px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm hover:border-light-error"
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          {voiceStatusNote && !voiceError && (
            <div
              role="status"
              aria-live="polite"
              className="p-gutter-sm rounded-lg bg-success-container/60 border border-success/20 text-on-success-container font-label text-label-sm flex items-center justify-between gap-gutter-sm"
            >
              <span>{voiceStatusNote}</span>
              <button
                type="button"
                onClick={() => setVoiceStatusNote('')}
                className="hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {voiceError && (
            <div
              role="alert"
              className="p-gutter-sm rounded-lg bg-light-error-container border border-light-error/30 text-light-on-error-container font-body text-body-md flex items-start justify-between gap-gutter-sm"
            >
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-[18px] text-light-error shrink-0 mt-0.5">
                  mic_off
                </span>
                <span>{voiceError}</span>
              </div>
              <button
                type="button"
                onClick={() => setVoiceError('')}
                className="font-label text-label-sm text-light-on-error-container hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Chat Messages */}
          <div className="flex-1 flex flex-col gap-gutter-lg">
            {clearedStarter && extraTurns.length === 0 ? (
              <div className="p-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/50 text-center flex flex-col items-center gap-gutter-sm">
                <p className="font-title text-title-md text-light-on-surface">
                  Chat cleared! Start speaking about &ldquo;{activeTopic}&rdquo;.
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Type a message below or click &ldquo;Start New Conversation&rdquo; to reload the sample dialogue.
                </p>
              </div>
            ) : (
              !clearedStarter && (
                <>
                  {/* Sample Dialogue Turn 1 (Student + AI) */}
                  <div className="flex items-start justify-end gap-gutter-sm">
                    <div className="bg-light-primary text-light-on-primary rounded-xl rounded-tr-sm p-gutter-md shadow-sm max-w-lg flex flex-col gap-1">
                      <p className="font-body text-body-lg">{data.studentDialogue}</p>
                      {data.studentDialogueSub && (
                        <p className="font-body text-label-sm opacity-90">
                          {data.studentDialogueSub}
                        </p>
                      )}
                    </div>
                    <img
                      src={ASSETS.aaravAvatar}
                      alt="Aarav"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                  </div>

                  <div className="flex items-start gap-gutter-sm max-w-2xl">
                    <img
                      src={ASSETS.aiTeacherAltUrl}
                      onError={(e) => {
                        e.currentTarget.src = ASSETS.aiTeacherAvatar;
                      }}
                      alt="AI Teacher"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="bg-light-surface-container-lowest rounded-xl rounded-tl-sm p-gutter-md border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-xs">
                      <p className="font-body text-body-lg text-light-on-surface text-pretty">
                        {data.aiDialogue}
                      </p>
                      {data.aiDialogueRomaji && (
                        <p className="font-mono text-mono-md text-light-on-surface-variant">
                          {data.aiDialogueRomaji}
                        </p>
                      )}
                      {showHindiMeaning && (
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {data.aiDialogueMeanings}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Student Mistake Message */}
                  <div className="flex items-start justify-end gap-gutter-sm">
                    <div className="bg-light-primary text-light-on-primary rounded-xl rounded-tr-sm p-gutter-md shadow-sm max-w-lg">
                      <p className="font-body text-body-lg">{data.mistakeStudent}</p>
                    </div>
                    <img
                      src={ASSETS.aaravAvatar}
                      alt="Aarav"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                  </div>

                  {/* AI Polite Correction */}
                  <div className="flex items-start gap-gutter-sm max-w-2xl">
                    <img
                      src={ASSETS.aiTeacherAltUrl}
                      onError={(e) => {
                        e.currentTarget.src = ASSETS.aiTeacherAvatar;
                      }}
                      alt="AI Teacher"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="bg-light-surface-container-lowest rounded-xl rounded-tl-sm p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                          Good try!
                        </span>
                        <button
                          type="button"
                          onClick={() => speakText(data.correctSentence, language)}
                          aria-label="Listen to AI response"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-soft text-light-primary"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            volume_up
                          </span>
                        </button>
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          The correct sentence is:
                        </p>
                        <p className="font-title text-title-md text-light-primary">
                          {data.correctSentence}
                        </p>
                        {data.correctRomaji && (
                          <p className="font-mono text-mono-md text-light-on-surface-variant">
                            {data.correctRomaji}
                          </p>
                        )}
                      </div>

                      {showHindiMeaning && (
                        <div className="p-gutter-sm rounded-md bg-secondary-soft text-light-on-secondary-container">
                          <p className="font-body text-body-md text-balance">
                            <strong>{data.correctMeaningsLabel}</strong>
                            {data.correctMeaningsText}
                          </p>
                        </div>
                      )}

                      <p className="font-body text-body-md text-light-on-surface text-pretty">
                        <strong>Why?</strong> {data.correctWhy}
                      </p>

                      <div className="p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant/40">
                        <p className="font-label text-label-lg text-light-on-surface">
                          {data.practicePrompt}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )
            )}

            {/* Extra user + Gemini AI turns */}
            {extraTurns.map((turn, idx) => (
              <React.Fragment key={idx}>
                <div className="flex items-start justify-end gap-gutter-sm">
                  <div className="bg-light-primary text-light-on-primary rounded-xl rounded-tr-sm p-gutter-md shadow-sm max-w-lg">
                    <p className="font-body text-body-lg">{turn.user}</p>
                  </div>
                  <img
                    src={activeProfile.avatar || ASSETS.aaravAvatar}
                    alt={activeProfile.name || 'Learner'}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                </div>

                <div className="flex items-start gap-gutter-sm max-w-2xl">
                  <img
                    src={ASSETS.aiTeacherAltUrl}
                    onError={(e) => {
                      e.currentTarget.src = ASSETS.aiTeacherAvatar;
                    }}
                    alt="AI Teacher"
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="bg-light-surface-container-lowest rounded-xl rounded-tl-sm p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                        {turn.ai.badge}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakText(turn.ai.corrected, language)}
                        aria-label="Listen to AI response"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-soft text-light-primary"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          volume_up
                        </span>
                      </button>
                    </div>
                    <p className="font-title text-title-md text-light-primary">
                      {turn.ai.corrected}
                    </p>
                    {Boolean(turn.ai.script) && (
                      <p className="font-body text-body-md text-light-on-surface">
                        {turn.ai.script}
                      </p>
                    )}
                    {Boolean(turn.ai.pronunciation) && (
                      <p className="font-mono text-mono-md text-light-on-surface-variant">
                        {turn.ai.pronunciation}
                      </p>
                    )}
                    {showHindiMeaning && (
                      <div className="p-gutter-sm rounded-md bg-secondary-soft text-light-on-secondary-container">
                        <p className="font-body text-body-md">{turn.ai.meaning}</p>
                      </div>
                    )}
                    <p className="font-body text-body-md text-light-on-surface">
                      {turn.ai.why}
                    </p>
                    <div className="p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant/40">
                      <p className="font-label text-label-lg text-light-on-surface">
                        {turn.ai.next_prompt}
                      </p>
                    </div>
                  </div>
                </div>
              </React.Fragment>
            ))}

            {loadingAi && (
              <div className="flex items-start gap-gutter-sm max-w-2xl">
                <img
                  src={ASSETS.aiTeacherAvatar}
                  alt="AI Teacher"
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <div className="bg-light-surface-container-lowest rounded-xl rounded-tl-sm p-gutter-md border border-light-outline-variant/50 shadow-sm flex items-center gap-gutter-sm">
                  <div className="w-4 h-4 rounded-full border-2 border-primary-soft border-t-light-primary animate-spin" />
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    AI Partner is listening and preparing feedback...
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

          {/* Composer Bar */}
          <form
            onSubmit={handleSend}
            className="sticky bottom-16 lg:static z-20 bg-light-surface-container-lowest rounded-xl p-gutter-sm border border-light-outline-variant shadow-sm flex items-center gap-gutter-sm mb-2 lg:mb-0"
          >
            <button
              type="button"
              disabled={voiceState === 'requesting' || voiceState === 'transcribing'}
              onClick={toggleVoiceInput}
              aria-label={
                voiceState === 'listening' || voiceState === 'recording'
                  ? 'Stop voice recording'
                  : 'Record voice message'
              }
              className={`inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                voiceState === 'listening' || voiceState === 'recording'
                  ? 'bg-light-error text-white animate-pulse'
                  : 'bg-secondary-soft text-light-secondary hover:opacity-90'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">
                {voiceState === 'listening' || voiceState === 'recording' ? 'stop' : 'mic'}
              </span>
            </button>

            <input
              ref={inputRef}
              type="text"
              aria-label={`Your ${language} speaking turn`}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                voiceState === 'listening' || voiceState === 'recording'
                  ? `Speak in ${language} — review or edit transcript here before sending...`
                  : data.placeholder
              }
              className="flex-1 min-w-0 border-0 bg-transparent text-light-on-surface placeholder:text-light-on-surface-variant/70 font-body text-body-lg focus:ring-0 outline-none"
            />

            <button
              type="button"
              disabled={voiceState === 'requesting' || voiceState === 'transcribing'}
              onClick={toggleVoiceInput}
              aria-label="Start live voice conversation"
              className={`hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label text-label-sm shrink-0 ${
                voiceState === 'listening' || voiceState === 'recording'
                  ? 'bg-light-secondary text-light-on-secondary'
                  : 'bg-primary-soft text-light-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {voiceState === 'listening' || voiceState === 'recording' ? 'stop_circle' : 'call'}
              </span>
              <span>
                {voiceState === 'listening' || voiceState === 'recording'
                  ? 'Stop'
                  : voiceMode === 'recorder'
                  ? 'Record'
                  : 'Voice'}
              </span>
            </button>

            <button
              type="submit"
              disabled={loadingAi}
              aria-label="Send message"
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
