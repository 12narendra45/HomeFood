/**
 * src/data/fallbackServiceData.js
 * ----------------------------------------------------
 * Fallback sample zones & delivery slots when backend is offline,
 * plus date/cutoff time formatting helpers aligned with backend checkout rules.
 */

export const FALLBACK_AREAS = [
  {
    id: 1,
    area_name: 'Benz Circle',
    pincode: '520010',
    delivery_fee: 0,
    min_order_amount: 50,
    is_active: true,
  },
  {
    id: 2,
    area_name: 'Siddhartha Nagar',
    pincode: '520010',
    delivery_fee: 0,
    min_order_amount: 50,
    is_active: true,
  },
  {
    id: 3,
    area_name: 'MG Road / Patamata',
    pincode: '520014',
    delivery_fee: 10,
    min_order_amount: 50,
    is_active: true,
  },
];

export const FALLBACK_SLOTS = [
  {
    id: 1,
    name: 'Breakfast (7:30 AM - 9:00 AM)',
    slot_type: 'breakfast',
    start_time: '07:30:00',
    end_time: '09:00:00',
    cutoff_time: '06:30:00',
    max_capacity: 40,
    is_active: true,
  },
  {
    id: 2,
    name: 'Lunch (12:00 PM - 1:30 PM)',
    slot_type: 'lunch',
    start_time: '12:00:00',
    end_time: '13:30:00',
    cutoff_time: '10:30:00',
    max_capacity: 50,
    is_active: true,
  },
  {
    id: 3,
    name: 'Dinner (7:30 PM - 9:00 PM)',
    slot_type: 'dinner',
    start_time: '19:30:00',
    end_time: '21:00:00',
    cutoff_time: '18:00:00',
    max_capacity: 50,
    is_active: true,
  },
];

export const FALLBACK_PLANS = [
  {
    id: 1,
    name: 'Weekly Trial Pack (6 Days)',
    description: '6 fresh lunch meals for hostel students & professionals testing our kitchen.',
    meals_count: 6,
    meals_per_day: 1,
    validity_days: 7,
    price: 390,
    is_active: true,
  },
  {
    id: 2,
    name: 'Monthly Lunch Plan (26 Days)',
    description: 'One fresh Andhra homestyle meal every day for 26 days (excluding Sundays).',
    meals_count: 26,
    meals_per_day: 1,
    validity_days: 30,
    price: 1690,
    is_active: true,
  },
  {
    id: 3,
    name: 'Lunch & Dinner Saver (26 Days)',
    description: 'Two hot homemade meals daily (Lunch + Dinner) for 26 working days.',
    meals_count: 52,
    meals_per_day: 2,
    validity_days: 30,
    price: 3200,
    is_active: true,
  },
];

export function toLocalIsoDate(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayIsoDate() {
  return toLocalIsoDate(new Date());
}

export function getTomorrowIsoDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toLocalIsoDate(d);
}

export function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const [hRaw, mRaw = '00'] = timeStr.split(':');
  const hour = parseInt(hRaw, 10);
  if (Number.isNaN(hour)) return timeStr;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12}:${mRaw.padStart(2, '0')} ${suffix}`;
}

export function isSlotCutoffPassed(slot, deliveryDate) {
  if (!slot || !slot.cutoff_time) return false;
  if (deliveryDate !== getTodayIsoDate()) return false;

  const [cutoffHour, cutoffMinute] = slot.cutoff_time.split(':').map(Number);
  const now = new Date();
  const cutoff = new Date();
  cutoff.setHours(cutoffHour || 0, cutoffMinute || 0, 0, 0);
  return now > cutoff;
}

export function pickInitialSchedule(slots) {
  const today = getTodayIsoDate();
  const openToday = slots.find((s) => !isSlotCutoffPassed(s, today));
  if (openToday) {
    return { deliveryDate: today, slotId: openToday.id };
  }
  return {
    deliveryDate: getTomorrowIsoDate(),
    slotId: slots[0]?.id || null,
  };
}

