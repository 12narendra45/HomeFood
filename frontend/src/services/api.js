/**
 * src/services/api.js
 * ----------------------------------------------------
 * Clean API client communicating with the HomeFood Express backend.
 */

import { FALLBACK_MENU } from '../data/fallbackMenu';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/**
 * Shared JSON request helper for authenticated and public API calls.
 */
async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Unable to reach Rama Kutumba Ruchulu server. Please check if backend is running on port 5000.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const err = new Error(payload.message || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return payload;
}

/**
 * Determines whether a dish should display hot rising steam
 * or cool mist based on its name/category.
 */
const inferIsHot = (dish) => {
  if (typeof dish.isHot === 'boolean') return dish.isHot;
  const text = `${dish.name || ''} ${dish.description || ''}`.toLowerCase();
  return !text.includes('curd rice') && !text.includes('lassi') && !text.includes('buttermilk');
};

/**
 * Fetch available menu for today (or a specific YYYY-MM-DD date).
 * Gracefully falls back to seed data if backend server is offline.
 */
export async function fetchTodayMenu(dateStr) {
  const query = dateStr ? `?date=${encodeURIComponent(dateStr)}` : '';

  try {
    const response = await fetch(`${API_BASE_URL}/menu${query}`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    if (payload.success && Array.isArray(payload.menu) && payload.menu.length > 0) {
      const normalized = payload.menu.map((item, idx) => ({
        ...item,
        imageUrl:
          item.imageUrl ||
          `/menu/${((item.menuItemId ? item.menuItemId - 1 : idx) % 6) + 1}.png`,
        isHot: inferIsHot(item),
      }));

      return { items: normalized, source: 'live' };
    }

    return { items: FALLBACK_MENU, source: 'preview' };
  } catch {
    return { items: FALLBACK_MENU, source: 'preview' };
  }
}

/* ============================================================================
   Auth Endpoints (/auth/*)
   ============================================================================ */

export function sendOtp(phone) {
  return apiRequest('/auth/send-otp', {
    method: 'POST',
    body: { phone },
  });
}

export function verifyOtp({ phone, otp, name }) {
  return apiRequest('/auth/verify-otp', {
    method: 'POST',
    body: { phone, otp, ...(name ? { name } : {}) },
  });
}

export function fetchMe(token) {
  return apiRequest('/auth/me', { token });
}

export function logoutUser(token) {
  return apiRequest('/auth/logout', { method: 'POST', token });
}

/* ============================================================================
   Profile & Saved Addresses Endpoints (/users/*)
   ============================================================================ */

export function fetchProfile(token) {
  return apiRequest('/users/profile', { token });
}

export function updateProfile(token, { name, email }) {
  return apiRequest('/users/profile', {
    method: 'PATCH',
    token,
    body: { name, email },
  });
}

export function fetchAddresses(token) {
  return apiRequest('/users/addresses', { token });
}

export function createAddress(token, addressPayload) {
  return apiRequest('/users/addresses', {
    method: 'POST',
    token,
    body: addressPayload,
  });
}

export function updateAddress(token, addressId, updates) {
  return apiRequest(`/users/addresses/${addressId}`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function deleteAddress(token, addressId) {
  return apiRequest(`/users/addresses/${addressId}`, {
    method: 'DELETE',
    token,
  });
}
