import { apiRequest } from './apiClient';

export function askAiTeacher({
  question,
  targetLanguage,
  explanationLanguage,
  learnerProfileId,
  history = [],
}) {
  return apiRequest('/api/v1/ai/ask-teacher', {
    method: 'POST',
    auth: true,
    body: {
      question,
      target_language: targetLanguage || undefined,
      explanation_language: explanationLanguage || undefined,
      learner_profile_id: learnerProfileId || undefined,
      history,
    },
  });
}

export function sendSpeakingTurn({
  message,
  topic,
  conversationId,
  targetLanguage,
  explanationLanguage,
  learnerProfileId,
  history = [],
}) {
  return apiRequest('/api/v1/ai/speaking-partner', {
    method: 'POST',
    auth: true,
    body: {
      message,
      topic,
      conversation_id: conversationId || undefined,
      target_language: targetLanguage || undefined,
      explanation_language: explanationLanguage || undefined,
      learner_profile_id: learnerProfileId || undefined,
      history,
    },
  });
}

export function translateWithAi({
  text,
  sourceLanguage,
  targetLanguage,
  explanationLanguage,
  learnerProfileId,
}) {
  return apiRequest('/api/v1/ai/translate', {
    method: 'POST',
    auth: true,
    body: {
      text,
      source_language: sourceLanguage,
      target_language: targetLanguage,
      explanation_language: explanationLanguage || undefined,
      learner_profile_id: learnerProfileId || undefined,
    },
  });
}

export function solveHomeworkWithAi({
  question,
  category,
  targetLanguage,
  explanationLanguage,
  learnerProfileId,
}) {
  return apiRequest('/api/v1/ai/homework', {
    method: 'POST',
    auth: true,
    body: {
      question,
      category,
      target_language: targetLanguage || undefined,
      explanation_language: explanationLanguage || undefined,
      learner_profile_id: learnerProfileId || undefined,
    },
  });
}

export function reviewWritingWithAi({
  text,
  category,
  topic,
  writingLevel,
  targetLanguage,
  explanationLanguage,
  learnerProfileId,
}) {
  return apiRequest('/api/v1/ai/writing-review', {
    method: 'POST',
    auth: true,
    body: {
      text,
      category,
      topic,
      writing_level: writingLevel,
      target_language: targetLanguage || undefined,
      explanation_language: explanationLanguage || undefined,
      learner_profile_id: learnerProfileId || undefined,
    },
  });
}

export function solveHomeworkImageWithAi({
  file,
  question = '',
  category = 'School Homework',
  targetLanguage,
  explanationLanguage,
  learnerProfileId,
}) {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('question', question || '');
  formData.append('category', category || 'School Homework');
  if (targetLanguage) formData.append('target_language', targetLanguage);
  if (explanationLanguage) formData.append('explanation_language', explanationLanguage);
  if (learnerProfileId) formData.append('learner_profile_id', String(learnerProfileId));

  return apiRequest('/api/v1/ai/homework-image', {
    method: 'POST',
    auth: true,
    body: formData,
  });
}

export function askAiTeacherWithImage({
  file,
  question = '',
  targetLanguage,
  explanationLanguage,
  learnerProfileId,
}) {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('question', question || '');
  if (targetLanguage) formData.append('target_language', targetLanguage);
  if (explanationLanguage) formData.append('explanation_language', explanationLanguage);
  if (learnerProfileId) formData.append('learner_profile_id', String(learnerProfileId));

  return apiRequest('/api/v1/ai/ask-teacher-image', {
    method: 'POST',
    auth: true,
    body: formData,
  });
}

export function transcribeSpeakingAudio({
  audioBlob,
  filename = 'voice-clip.webm',
  targetLanguage,
  learnerProfileId,
}) {
  const formData = new FormData();
  formData.append('audio', audioBlob, filename);
  if (targetLanguage) formData.append('target_language', targetLanguage);
  if (learnerProfileId) formData.append('learner_profile_id', String(learnerProfileId));

  return apiRequest('/api/v1/ai/transcribe-audio', {
    method: 'POST',
    auth: true,
    body: formData,
  });
}
