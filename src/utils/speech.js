export const LANG_LOCALE_MAP = {
  English: 'en-IN',
  Japanese: 'ja-JP',
  French: 'fr-FR',
  German: 'de-DE',
};

export function speakText(text, languageName = 'English') {
  try {
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance !== 'undefined'
    ) {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = LANG_LOCALE_MAP[languageName] || 'en-US';
      utterance.rate = 0.92;
      window.speechSynthesis.speak(utterance);
      return true;
    }
  } catch {
    // Graceful fallback when speech synthesis is unavailable
  }
  return false;
}

export function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionConstructor());
}

export async function requestMicrophoneAccess() {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      error:
        'Microphone access is unavailable in this browser or requires a secure HTTPS / localhost origin.',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true, error: '' };
  } catch (err) {
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        ok: false,
        error:
          'Microphone permission was denied. Please allow microphone access in your browser site settings and try again.',
      };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return {
        ok: false,
        error:
          'No microphone device was found. Please connect a microphone or type your sentence below.',
      };
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return {
        ok: false,
        error:
          'Your microphone is currently in use by another application or could not be started.',
      };
    }
    return {
      ok: false,
      error: 'Unable to access the microphone right now. Please type your message instead.',
    };
  }
}

export function mapSpeechError(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was blocked. Enable microphone permissions in your browser settings to use voice input.';
    case 'audio-capture':
      return 'No working microphone was detected. Check your microphone connection and try again.';
    case 'no-speech':
      return 'No speech was detected. Speak clearly near your microphone and try again.';
    case 'network':
      return 'Speech recognition network error. Check your internet connection or type your message below.';
    case 'language-not-supported':
      return 'Speech recognition for this language is not supported by your current browser.';
    default:
      return 'Voice recording stopped unexpectedly. You can edit the text below or try recording again.';
  }
}

export function createSpeechRecognizer({
  languageName = 'English',
  initialText = '',
  onTranscript,
  onError,
  onEnd,
}) {
  const RecognitionCtor = getSpeechRecognitionConstructor();
  if (!RecognitionCtor) {
    return null;
  }

  const recognition = new RecognitionCtor();
  recognition.lang = LANG_LOCALE_MAP[languageName] || 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  const prefix = initialText.trim();
  let finalSegment = '';
  let stoppedManually = false;

  recognition.onresult = (event) => {
    let interim = '';
    let latestFinal = '';
    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result[0]?.transcript || '';
      if (result.isFinal) {
        latestFinal += `${text} `;
      } else {
        interim += text;
      }
    }
    finalSegment = latestFinal.trim();
    const spoken = [finalSegment, interim.trim()].filter(Boolean).join(' ').trim();
    const combined = [prefix, spoken].filter(Boolean).join(' ').trim();
    if (onTranscript) {
      onTranscript(combined, Boolean(interim));
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'aborted' && stoppedManually) return;
    if (onError) {
      onError(mapSpeechError(event.error), event.error);
    }
  };

  recognition.onend = () => {
    if (onEnd) {
      onEnd();
    }
  };

  return {
    start: () => {
      stoppedManually = false;
      recognition.start();
    },
    stop: () => {
      stoppedManually = true;
      recognition.stop();
    },
    abort: () => {
      stoppedManually = true;
      recognition.abort();
    },
  };
}

export const MAX_AUDIO_RECORDING_BYTES = 10 * 1024 * 1024;

const PREFERRED_RECORDER_MIMES = [
  { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
  { mimeType: 'audio/webm', ext: 'webm' },
  { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
  { mimeType: 'audio/mp4', ext: 'mp4' },
];

export function isMediaRecorderSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

export function pickSupportedAudioMimeType() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return null;
  }
  if (typeof window.MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: 'audio/webm', ext: 'webm' };
  }
  for (const candidate of PREFERRED_RECORDER_MIMES) {
    if (window.MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

export function validateAudioBlobForUpload(blob) {
  if (!blob || blob.size <= 0) {
    return {
      valid: false,
      error: 'The recording was empty. Please speak near your microphone and try again.',
    };
  }
  if (blob.size > MAX_AUDIO_RECORDING_BYTES) {
    return {
      valid: false,
      error: 'Audio recording exceeds the 10 MB upload limit. Please keep voice clips concise.',
    };
  }
  const baseMime = String(blob.type || '').split(';')[0].trim().toLowerCase();
  const allowed = new Set([
    '',
    'audio/webm',
    'video/webm',
    'audio/ogg',
    'application/ogg',
    'audio/opus',
    'audio/mp4',
    'audio/m4a',
    'audio/x-m4a',
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/aac',
    'audio/flac',
  ]);
  if (!allowed.has(baseMime)) {
    return {
      valid: false,
      error: `Unsupported audio format (${baseMime}). Please use browser voice recording.`,
    };
  }
  return { valid: true, error: '' };
}

export async function startAudioClipRecorder({ onStop, onError }) {
  if (!isMediaRecorderSupported()) {
    return {
      ok: false,
      error:
        'Audio recording (MediaRecorder) is unavailable in this browser or requires an HTTPS / localhost origin.',
      recorder: null,
    };
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return {
        ok: false,
        error:
          'Microphone permission was denied. Please allow microphone access in browser settings and try again.',
        recorder: null,
      };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return {
        ok: false,
        error: 'No microphone was found. Connect a microphone or type your message below.',
        recorder: null,
      };
    }
    return {
      ok: false,
      error: 'Unable to start audio recording right now. Please type your message instead.',
      recorder: null,
    };
  }

  const picked = pickSupportedAudioMimeType();
  const chunks = [];
  let mediaRecorder;

  try {
    mediaRecorder =
      picked && picked.mimeType
        ? new window.MediaRecorder(stream, { mimeType: picked.mimeType })
        : new window.MediaRecorder(stream);
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    return {
      ok: false,
      error: 'Browser audio recorder could not initialize for this audio codec.',
      recorder: null,
    };
  }

  let cancelled = false;

  const stopTracks = () => {
    stream.getTracks().forEach((track) => track.stop());
  };

  mediaRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  mediaRecorder.onerror = () => {
    stopTracks();
    if (!cancelled && onError) {
      onError('Audio recording encountered an error. Please try recording again.');
    }
  };

  mediaRecorder.onstop = () => {
    stopTracks();
    if (cancelled) return;
    const rawType = mediaRecorder.mimeType || picked?.mimeType || 'audio/webm';
    const baseType = rawType.split(';')[0].trim().toLowerCase();
    const ext = baseType.includes('ogg')
      ? 'ogg'
      : baseType.includes('mp4')
      ? 'mp4'
      : baseType.includes('wav')
      ? 'wav'
      : 'webm';
    const blob = new Blob(chunks, { type: rawType });
    if (onStop) {
      onStop(blob, `voice-recording.${ext}`);
    }
  };

  mediaRecorder.start(250);

  return {
    ok: true,
    error: '',
    recorder: {
      stop: () => {
        if (mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        }
      },
      cancel: () => {
        cancelled = true;
        if (mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        } else {
          stopTracks();
        }
      },
    },
  };
}
