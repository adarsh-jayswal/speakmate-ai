import { apiRequest } from './apiClient';

export function getLearnerProgress(profileId, clientDate) {
  const qs = clientDate ? `?client_date=${encodeURIComponent(clientDate)}` : '';
  return apiRequest(`/api/v1/progress/${profileId}${qs}`, {
    method: 'GET',
    auth: true,
  });
}

export function saveLessonCompletion(payload) {
  return apiRequest('/api/v1/progress/lessons', {
    method: 'POST',
    auth: true,
    body: payload,
  });
}

export function saveQuizResult(payload) {
  return apiRequest('/api/v1/progress/quizzes', {
    method: 'POST',
    auth: true,
    body: payload,
  });
}

export function recordDailyActivity(payload) {
  return apiRequest('/api/v1/progress/daily-activity', {
    method: 'POST',
    auth: true,
    body: payload,
  });
}
