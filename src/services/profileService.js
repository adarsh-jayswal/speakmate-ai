import { apiRequest } from './apiClient';

export function listProfiles() {
  return apiRequest('/api/v1/profiles', {
    method: 'GET',
    auth: true,
  });
}

export function createProfile(payload) {
  return apiRequest('/api/v1/profiles', {
    method: 'POST',
    auth: true,
    body: payload,
  });
}

export function updateProfile(profileId, payload) {
  return apiRequest(`/api/v1/profiles/${profileId}`, {
    method: 'PATCH',
    auth: true,
    body: payload,
  });
}

export function deleteProfile(profileId) {
  return apiRequest(`/api/v1/profiles/${profileId}`, {
    method: 'DELETE',
    auth: true,
  });
}

export function activateProfile(profileId) {
  return apiRequest(`/api/v1/profiles/${profileId}/activate`, {
    method: 'POST',
    auth: true,
  });
}
