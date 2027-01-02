import { waitForBackend } from './api';

// Feature-specific API adapter. It uses the same VITE_API_URL convention as the shared API client.
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:5000');

async function request(path, { token, method = 'GET', body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const options = { method, headers, body: body === undefined ? undefined : JSON.stringify(body) };
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, options);
  } catch {
    await waitForBackend();
    response = await fetch(`${API_URL}${path}`, options);
  }
  if ([502, 503, 504].includes(response.status)) {
    await waitForBackend();
    response = await fetch(`${API_URL}${path}`, options);
  }
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; }
  catch { throw new Error('OFM returned an unexpected response. Please try again.'); }
  if (!response.ok) throw new Error(data.message || `Request failed (HTTP ${response.status}).`);
  return data;
}

export const createManagedInvitation = (token, role, email) =>
  request('/api/auth/managed/invitations', { token, method: 'POST', body: { role, email } });
export const requestInvitedEmailCode = details =>
  request('/api/auth/managed/registration/request-code', { method: 'POST', body: details });
export const verifyInvitedEmailCode = details =>
  request('/api/auth/managed/registration/verify-code', { method: 'POST', body: details });
export const registerInvitedAccount = details =>
  request('/api/auth/managed/register-invited', { method: 'POST', body: details });
export const getManagedApplications = token =>
  request('/api/auth/managed/applications', { token });
export const reviewManagedApplication = (token, id, action, reason) =>
  request(`/api/auth/managed/applications/${encodeURIComponent(id)}/review`, { token, method: 'PATCH', body: { action, reason } });
export const getMyManagedInvitations = token =>
  request('/api/auth/managed/invitations/mine', { token });
export const getMyFacilities = token =>
  request('/api/storage/facilities/mine', { token });
export const getManagedFacilities = token =>
  request('/api/storage/facilities/manage', { token });
export const submitFacility = (token, facility) =>
  request('/api/storage/facilities', { token, method: 'POST', body: facility });
export const setFacilityStatus = (token, id, status) =>
  request(`/api/storage/facilities/${encodeURIComponent(id)}`, { token, method: 'PATCH', body: { status } });
export const getStorageRequests = token =>
  request('/api/storage/requests', { token });
export const updateStorageRequest = (token, id, action, details = {}) =>
  request(`/api/storage/requests/${encodeURIComponent(id)}`, { token, method: 'PATCH', body: { action, ...details } });
