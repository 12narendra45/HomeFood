/**
 * src/services/api.js
 * ----------------------------------------------------
 * Clean API client communicating with the HomeFood Express backend.
 */

import { FALLBACK_MENU } from '../data/fallbackMenu';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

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
