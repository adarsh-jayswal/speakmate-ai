import { apiRequest } from './apiClient';

export function getCsrfSession() {
  return apiRequest('/api/v1/auth/csrf', {
    method: 'GET',
    skipUnauthorizedHandler: true,
  });
}

export function registerUser({ fullName, email, password }) {
  return apiRequest('/api/v1/auth/register', {
    method: 'POST',
    skipUnauthorizedHandler: true,
    body: {
      full_name: fullName,
      email,
      password,
    },
  });
}

export function loginUser({ email, password }) {
  return apiRequest('/api/v1/auth/login', {
    method: 'POST',
    skipUnauthorizedHandler: true,
    body: {
      email,
      password,
    },
  });
}

export function getCurrentUser(options = {}) {
  return apiRequest('/api/v1/auth/me', {
    method: 'GET',
    skipUnauthorizedHandler: Boolean(options.skipUnauthorizedHandler),
  });
}

export function verifyEmailToken(token) {
  return apiRequest('/api/v1/auth/verify-email', {
    method: 'POST',
    skipUnauthorizedHandler: true,
    body: { token },
  });
}

export function resendVerificationEmail(email) {
  return apiRequest('/api/v1/auth/resend-verification', {
    method: 'POST',
    skipUnauthorizedHandler: true,
    body: email ? { email } : {},
  });
}

export function requestPasswordReset(email) {
  return apiRequest('/api/v1/auth/forgot-password', {
    method: 'POST',
    skipUnauthorizedHandler: true,
    body: { email },
  });
}

export function resetPasswordWithToken({ token, newPassword }) {
  return apiRequest('/api/v1/auth/reset-password', {
    method: 'POST',
    skipUnauthorizedHandler: true,
    body: {
      token,
      new_password: newPassword,
    },
  });
}

export function getDevOutbox(email = '') {
  const qs = email ? `?email=${encodeURIComponent(email)}` : '';
  return apiRequest(`/api/v1/auth/dev-outbox${qs}`, {
    method: 'GET',
    skipUnauthorizedHandler: true,
  });
}

export function logoutUser() {
  return apiRequest('/api/v1/auth/logout', {
    method: 'POST',
    skipUnauthorizedHandler: true,
  });
}

export function exportAccountData() {
  return apiRequest('/api/v1/auth/export', {
    method: 'GET',
  });
}

export function deleteAccount(password) {
  return apiRequest('/api/v1/auth/me', {
    method: 'DELETE',
    body: { password },
  });
}
