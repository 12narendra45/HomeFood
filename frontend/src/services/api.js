/**
 * src/services/api.js
 * ----------------------------------------------------
 * Clean API client communicating with the HomeFood Express backend.
 */

import { FALLBACK_MENU } from '../data/fallbackMenu';
import { FALLBACK_AREAS, FALLBACK_PLANS, FALLBACK_SLOTS } from '../data/fallbackServiceData';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/**
 * Resolves stored dish image URLs cleanly across local presets (/menu/...)
 * and uploaded backend assets (/uploads/...).
 */
export function resolveMediaUrl(url) {
  if (!url) return '/menu/1.png';
  if (url.startsWith('/uploads/')) return `${API_BASE_URL}${url}`;
  return url;
}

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
    err.errors = Array.isArray(payload.errors) ? payload.errors : null;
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
    if (payload.success && Array.isArray(payload.menu)) {
      const normalized = payload.menu.map((item, idx) => ({
        ...item,
        imageUrl: resolveMediaUrl(
          item.imageUrl ||
            `/menu/${((item.menuItemId ? item.menuItemId - 1 : idx) % 6) + 1}.png`
        ),
        isHot: inferIsHot(item),
      }));

      return {
        items: normalized,
        tableSpecialIds: Array.isArray(payload.tableSpecialIds) ? payload.tableSpecialIds : [],
        source: 'live',
      };
    }

    return { items: FALLBACK_MENU, tableSpecialIds: [], source: 'preview' };
  } catch {
    return { items: FALLBACK_MENU, tableSpecialIds: [], source: 'preview' };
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

/* ============================================================================
   Service Areas & Delivery Slots (/service-areas/* & /delivery-slots/*)
   ============================================================================ */

export async function fetchServiceAreas() {
  try {
    const payload = await apiRequest('/service-areas');
    if (Array.isArray(payload.areas)) {
      return { areas: payload.areas, source: 'live' };
    }
    return { areas: FALLBACK_AREAS, source: 'preview' };
  } catch {
    return { areas: FALLBACK_AREAS, source: 'preview' };
  }
}

export async function checkServiceArea({ pincode, area }) {
  const params = new URLSearchParams();
  if (pincode) params.set('pincode', pincode.trim());
  if (area) params.set('area', area.trim());

  try {
    return await apiRequest(`/service-areas/check?${params.toString()}`);
  } catch (err) {
    // Offline fallback check against preview clusters if backend isn't reachable
    if (err.message?.includes('Unable to reach')) {
      const match = FALLBACK_AREAS.find((a) => {
        if (pincode && a.pincode === pincode.trim()) return true;
        if (area && a.area_name.toLowerCase().includes(area.trim().toLowerCase())) return true;
        return false;
      });
      return {
        success: true,
        is_serviceable: Boolean(match),
        area_details: match || null,
        message: match
          ? 'Great news! We deliver fresh homemade meals to your zone.'
          : 'Sorry, we do not deliver to this pincode yet. Expandable zones coming soon!',
        source: 'preview',
      };
    }
    throw err;
  }
}

export async function fetchDeliverySlots() {
  try {
    const payload = await apiRequest('/delivery-slots');
    if (Array.isArray(payload.slots) && payload.slots.length > 0) {
      return { slots: payload.slots, source: 'live' };
    }
    return { slots: FALLBACK_SLOTS, source: 'preview' };
  } catch {
    return { slots: FALLBACK_SLOTS, source: 'preview' };
  }
}

/* ============================================================================
   Checkout, Orders & Payments (/checkout/*, /orders/*, /payments/*)
   ============================================================================ */

export function getCheckoutQuote({ addressId, deliveryDate, slotId, items }) {
  return apiRequest('/checkout/quote', {
    method: 'POST',
    body: { addressId, deliveryDate, slotId, items },
  });
}

export function validateCheckout({ addressId, deliveryDate, slotId, items }) {
  return apiRequest('/checkout/validate', {
    method: 'POST',
    body: { addressId, deliveryDate, slotId, items },
  });
}

export function placeOrder(token, orderPayload) {
  return apiRequest('/orders', {
    method: 'POST',
    token,
    body: orderPayload,
  });
}

export function createPaymentOrder(token, { orderId, method }) {
  return apiRequest('/payments/create-order', {
    method: 'POST',
    token,
    body: { orderId, method },
  });
}

export function verifyPayment(token, { paymentId, gatewayPaymentId, gatewaySignature }) {
  return apiRequest('/payments/verify', {
    method: 'POST',
    token,
    body: { paymentId, gatewayPaymentId, gatewaySignature },
  });
}

/* ============================================================================
   Customer Orders & Live Tracking (/orders/*)
   ============================================================================ */

export function fetchMyOrders(token) {
  return apiRequest('/orders', { token });
}

export function fetchOrderTracking(orderId) {
  return apiRequest(`/orders/${orderId}/tracking`);
}

export function cancelMyOrder(token, orderId, reason) {
  return apiRequest(`/orders/${orderId}/cancel`, {
    method: 'POST',
    token,
    body: { reason },
  });
}

/* ============================================================================
   Admin Task 1: Dashboard Summary, Settings & Menu CRUD (/admin/*)
   ============================================================================ */

export function fetchAdminDashboard(token) {
  return apiRequest('/admin/dashboard/summary', { token });
}

export function fetchAdminSettings(token) {
  return apiRequest('/admin/settings', { token });
}

export function updateAdminSetting(token, { setting_key, setting_value }) {
  return apiRequest('/admin/settings', {
    method: 'PATCH',
    token,
    body: { setting_key, setting_value },
  });
}

export function fetchAdminMenuCatalog(token) {
  return apiRequest('/admin/menu', { token });
}

export function createAdminMenuItem(token, payload) {
  return apiRequest('/admin/menu', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateAdminMenuItem(token, id, updates) {
  return apiRequest(`/admin/menu/${id}`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function deleteAdminMenuItem(token, id, permanent = false) {
  const query = permanent ? '?permanent=true' : '';
  return apiRequest(`/admin/menu/${id}${query}`, {
    method: 'DELETE',
    token,
  });
}

export function uploadAdminMenuImage(token, dataUrl, fileName) {
  return apiRequest('/admin/menu/upload-image', {
    method: 'POST',
    token,
    body: { dataUrl, fileName },
  });
}

export function fetchScheduledMenuForDate(dateStr) {
  const query = dateStr ? `?date=${encodeURIComponent(dateStr)}` : '';
  return apiRequest(`/menu${query}`);
}

export function scheduleMenuAvailability(token, payload) {
  return apiRequest('/admin/menu/availability', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateMenuAvailability(token, availabilityId, updates) {
  return apiRequest(`/admin/menu/availability/${availabilityId}`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function removeMenuAvailability(token, availabilityId) {
  return apiRequest(`/admin/menu/availability/${availabilityId}`, {
    method: 'DELETE',
    token,
  });
}

/* ============================================================================
   Admin Task 2: Orders Queue, Status, Refunds & Driver Assignments
   ============================================================================ */

export function fetchAdminTodayOrders(token) {
  return apiRequest('/admin/orders/today', { token });
}

export function fetchAdminOrders(token, { date, status } = {}) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (status && status !== 'all') params.set('status', status);
  const query = params.toString() ? `?${params.toString()}` : '';
  return apiRequest(`/admin/orders${query}`, { token });
}

export function updateAdminOrderStatus(token, orderId, updates) {
  return apiRequest(`/admin/orders/${orderId}/status`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function cancelAdminOrder(token, orderId, reason) {
  return apiRequest(`/admin/orders/${orderId}/cancel`, {
    method: 'POST',
    token,
    body: { reason },
  });
}

export function refundAdminPayment(token, paymentId, { amount, reason } = {}) {
  return apiRequest(`/admin/payments/${paymentId}/refund`, {
    method: 'POST',
    token,
    body: { ...(amount !== undefined ? { amount } : {}), ...(reason ? { reason } : {}) },
  });
}

export function fetchDeliveryDrivers(token) {
  return apiRequest('/admin/customers?role=delivery_staff', { token });
}

export function fetchAdminAssignments(token) {
  return apiRequest('/admin/delivery/assignments', { token });
}

export function assignAdminDelivery(token, { orderId, deliveryStaffId, notes }) {
  return apiRequest('/admin/delivery/assignments', {
    method: 'POST',
    token,
    body: { orderId, deliveryStaffId, notes },
  });
}

export function updateOrderDeliveryLocation(token, orderId, { latitude, longitude }) {
  return apiRequest(`/delivery/orders/${orderId}/location`, {
    method: 'PATCH',
    token,
    body: { latitude, longitude },
  });
}

/* ============================================================================
   Admin Task 3: Service Areas, Delivery Slots & Subscriptions
   ============================================================================ */

export function createAdminServiceArea(token, payload) {
  return apiRequest('/admin/service-areas', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateAdminServiceArea(token, id, updates) {
  return apiRequest(`/admin/service-areas/${id}`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function deleteAdminServiceArea(token, id) {
  return apiRequest(`/admin/service-areas/${id}`, {
    method: 'DELETE',
    token,
  });
}

export function createAdminDeliverySlot(token, payload) {
  return apiRequest('/admin/delivery-slots', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateAdminDeliverySlot(token, id, updates) {
  return apiRequest(`/admin/delivery-slots/${id}`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function deleteAdminDeliverySlot(token, id) {
  return apiRequest(`/admin/delivery-slots/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function fetchSubscriptionPlans() {
  try {
    const payload = await apiRequest('/subscription-plans');
    if (Array.isArray(payload.plans)) {
      return payload;
    }
    return { success: true, plans: FALLBACK_PLANS, source: 'preview' };
  } catch {
    return { success: true, plans: FALLBACK_PLANS, source: 'preview' };
  }
}

export function fetchMySubscriptions(token) {
  return apiRequest('/subscriptions/my', { token });
}

export function purchaseSubscription(token, payload) {
  return apiRequest('/subscriptions', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function pauseSubscription(token, subId, reason) {
  return apiRequest(`/subscriptions/${subId}/pause`, {
    method: 'POST',
    token,
    body: { reason },
  });
}

export function resumeSubscription(token, subId) {
  return apiRequest(`/subscriptions/${subId}/resume`, {
    method: 'POST',
    token,
  });
}

export function skipSubscriptionMeal(token, subId, { skipDate, notes }) {
  return apiRequest(`/subscriptions/${subId}/skip`, {
    method: 'POST',
    token,
    body: { skipDate, notes },
  });
}

export function fetchSubscriptionHistory(token, subId) {
  return apiRequest(`/subscriptions/${subId}/history`, { token });
}

export function createAdminSubscriptionPlan(token, payload) {
  return apiRequest('/admin/subscription-plans', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateAdminSubscriptionPlan(token, id, updates) {
  return apiRequest(`/admin/subscription-plans/${id}`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function fetchAdminSubscriptions(token, status) {
  const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest(`/admin/subscriptions${query}`, { token });
}

export function updateAdminSubscriptionStatus(token, id, updates) {
  return apiRequest(`/admin/subscriptions/${id}/status`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

/* ============================================================================
   Admin Task 4: Users/Roles, Customer Details, Reports & Kitchen Expenses
   ============================================================================ */

export function fetchAdminUsers(token, role = 'all') {
  const query = role ? `?role=${encodeURIComponent(role)}` : '';
  return apiRequest(`/admin/customers${query}`, { token });
}

export function fetchAdminCustomerDetails(token, userId) {
  return apiRequest(`/admin/customers/${userId}`, { token });
}

export function updateAdminUserRole(token, userId, role) {
  return apiRequest(`/admin/users/${userId}/role`, {
    method: 'PATCH',
    token,
    body: { role },
  });
}

export function fetchAdminSalesReport(token, { startDate, endDate } = {}) {
  const params = new URLSearchParams();
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  const query = params.toString() ? `?${params.toString()}` : '';
  return apiRequest(`/admin/reports/sales${query}`, { token });
}

export function fetchAdminProductReport(token) {
  return apiRequest('/admin/reports/products', { token });
}

export function fetchAdminExpenses(token) {
  return apiRequest('/admin/expenses', { token });
}

export function addAdminExpense(token, payload) {
  return apiRequest('/admin/expenses', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateAdminExpense(token, id, updates) {
  return apiRequest(`/admin/expenses/${id}`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function deleteAdminExpense(token, id) {
  return apiRequest(`/admin/expenses/${id}`, {
    method: 'DELETE',
    token,
  });
}
