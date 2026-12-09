/**
 * src/components/AdminOperationsTab.jsx
 * ----------------------------------------------------
 * Admin Task 3: Delivery Zones, Batch Delivery Slots & Meal Subscriptions
 * Wired to /admin/service-areas, /admin/delivery-slots, /admin/subscription-plans,
 * and /admin/subscriptions.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  Trash2,
} from 'lucide-react';
import {
  createAdminDeliverySlot,
  createAdminServiceArea,
  createAdminSubscriptionPlan,
  deleteAdminDeliverySlot,
  deleteAdminServiceArea,
  fetchAdminSubscriptions,
  fetchDeliverySlots,
  fetchServiceAreas,
  fetchSubscriptionPlans,
  updateAdminDeliverySlot,
  updateAdminServiceArea,
  updateAdminSubscriptionPlan,
  updateAdminSubscriptionStatus,
} from '../services/api';
import { formatTime12h } from '../data/fallbackServiceData';
import '../styles/adminOperationsTab.css';

const EMPTY_AREA_FORM = {
  area_name: '',
  pincode: '',
  delivery_fee: '0',
  min_order_amount: '50',
};

const EMPTY_SLOT_FORM = {
  name: '',
  slot_type: 'lunch',
  start_time: '12:00',
  end_time: '13:30',
  cutoff_time: '10:30',
  max_capacity: '50',
};

const EMPTY_PLAN_FORM = {
  name: '',
  description: '',
  meals_count: '26',
  meals_per_day: '1',
  validity_days: '30',
  price: '1690',
};

const SUB_STATUSES = ['active', 'paused', 'completed', 'cancelled'];

function toInputTime(t) {
  return (t || '').slice(0, 5);
}

function toSqlTime(t) {
  if (!t) return '00:00:00';
  return t.length === 5 ? `${t}:00` : t;
}

export default function AdminOperationsTab({ token, onScheduleMutated }) {
  const [subTab, setSubTab] = useState('areas'); // 'areas' | 'slots' | 'plans'
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  const [areas, setAreas] = useState([]);
  const [slots, setSlots] = useState([]);
  const [plans, setPlans] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [subDrafts, setSubDrafts] = useState({});

  const [editAreaId, setEditAreaId] = useState(null);
  const [areaForm, setAreaForm] = useState(EMPTY_AREA_FORM);

  const [editSlotId, setEditSlotId] = useState(null);
  const [slotForm, setSlotForm] = useState(EMPTY_SLOT_FORM);

  const [editPlanId, setEditPlanId] = useState(null);
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM);

  const applyFetchedData = useCallback(([areaRes, slotRes, planRes, subsRes]) => {
    setAreas(areaRes.areas || []);
    setSlots(slotRes.slots || []);
    setPlans(planRes.plans || []);
    const subsList = subsRes.subscriptions || [];
    setSubscriptions(subsList);
    const nextDrafts = {};
    subsList.forEach((s) => {
      nextDrafts[s.id] = {
        status: s.status,
        meals_remaining: String(s.meals_remaining ?? 0),
      };
    });
    setSubDrafts(nextDrafts);
  }, []);

  const refreshOperations = useCallback(async () => {
    try {
      const results = await Promise.all([
        fetchServiceAreas(),
        fetchDeliverySlots(),
        fetchSubscriptionPlans(),
        fetchAdminSubscriptions(token),
      ]);
      setErrorMsg('');
      applyFetchedData(results);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [token, applyFetchedData]);

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;
    Promise.all([
      fetchServiceAreas(),
      fetchDeliverySlots(),
      fetchSubscriptionPlans(),
      fetchAdminSubscriptions(token),
    ])
      .then((results) => {
        if (!mounted) return;
        setErrorMsg('');
        applyFetchedData(results);
      })
      .catch((err) => {
        if (mounted) setErrorMsg(err.message);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [token, applyFetchedData]);

  /* ---------------- Service Areas Actions ---------------- */
  const handleSaveArea = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setOkMsg('');
    if (!areaForm.area_name.trim() || areaForm.pincode.trim().length < 6) {
      setErrorMsg('Area name and 6-digit pincode are required.');
      return;
    }

    setIsBusy(true);
    try {
      const payload = {
        area_name: areaForm.area_name.trim(),
        pincode: areaForm.pincode.trim(),
        delivery_fee: parseFloat(areaForm.delivery_fee) || 0,
        min_order_amount: parseFloat(areaForm.min_order_amount) || 50,
      };
      if (editAreaId) {
        await updateAdminServiceArea(token, editAreaId, payload);
        setOkMsg(`Updated zone "${payload.area_name}".`);
      } else {
        await createAdminServiceArea(token, payload);
        setOkMsg(`Added delivery zone "${payload.area_name}".`);
      }
      setEditAreaId(null);
      setAreaForm(EMPTY_AREA_FORM);
      await refreshOperations();
      onScheduleMutated?.();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeactivateArea = async (area) => {
    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await deleteAdminServiceArea(token, area.id);
      setOkMsg(`Removed "${area.area_name}" from active delivery zones.`);
      await refreshOperations();
      onScheduleMutated?.();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  /* ---------------- Delivery Slots Actions ---------------- */
  const handleSaveSlot = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setOkMsg('');
    if (!slotForm.name.trim()) {
      setErrorMsg('Slot display name is required.');
      return;
    }

    setIsBusy(true);
    try {
      const payload = {
        name: slotForm.name.trim(),
        slot_type: slotForm.slot_type,
        start_time: toSqlTime(slotForm.start_time),
        end_time: toSqlTime(slotForm.end_time),
        cutoff_time: toSqlTime(slotForm.cutoff_time),
        max_capacity: Math.max(1, parseInt(slotForm.max_capacity, 10) || 50),
      };
      if (editSlotId) {
        await updateAdminDeliverySlot(token, editSlotId, payload);
        setOkMsg(`Updated slot "${payload.name}".`);
      } else {
        await createAdminDeliverySlot(token, payload);
        setOkMsg(`Added slot "${payload.name}".`);
      }
      setEditSlotId(null);
      setSlotForm(EMPTY_SLOT_FORM);
      await refreshOperations();
      onScheduleMutated?.();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeactivateSlot = async (slot) => {
    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await deleteAdminDeliverySlot(token, slot.id);
      setOkMsg(`Deactivated "${slot.name}".`);
      await refreshOperations();
      onScheduleMutated?.();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  /* ---------------- Subscription Plans & Subscriptions Actions ---------------- */
  const handleSavePlan = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setOkMsg('');
    if (!planForm.name.trim() || !planForm.price) {
      setErrorMsg('Plan name and price are required.');
      return;
    }

    setIsBusy(true);
    try {
      const payload = {
        name: planForm.name.trim(),
        description: planForm.description.trim(),
        meals_count: Math.max(1, parseInt(planForm.meals_count, 10) || 26),
        meals_per_day: Math.max(1, parseInt(planForm.meals_per_day, 10) || 1),
        validity_days: Math.max(1, parseInt(planForm.validity_days, 10) || 30),
        price: parseFloat(planForm.price),
      };
      if (editPlanId) {
        await updateAdminSubscriptionPlan(token, editPlanId, payload);
        setOkMsg(`Updated plan "${payload.name}".`);
      } else {
        await createAdminSubscriptionPlan(token, payload);
        setOkMsg(`Created plan "${payload.name}".`);
      }
      setEditPlanId(null);
      setPlanForm(EMPTY_PLAN_FORM);
      await refreshOperations();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeactivatePlan = async (plan) => {
    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await updateAdminSubscriptionPlan(token, plan.id, { is_active: false });
      setOkMsg(`Deactivated plan "${plan.name}".`);
      await refreshOperations();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateCustomerSub = async (subId) => {
    const draft = subDrafts[subId];
    if (!draft) return;
    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await updateAdminSubscriptionStatus(token, subId, {
        status: draft.status,
        meals_remaining: Math.max(0, parseInt(draft.meals_remaining, 10) || 0),
      });
      setOkMsg('Updated customer subscription status & meal balance.');
      await refreshOperations();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {errorMsg && <div className="admin-alert-error">{errorMsg}</div>}
      {okMsg && <div className="admin-alert-ok">{okMsg}</div>}

      {/* Sub-Tabs Navigation */}
      <div className="ops-subtabs">
        <div className="ops-pill-group">
          <button
            type="button"
            data-active={subTab === 'areas'}
            onClick={() => setSubTab('areas')}
            className="ops-pill-btn"
          >
            <MapPin className="w-3.5 h-3.5" />
            Delivery Zones ({areas.length})
          </button>
          <button
            type="button"
            data-active={subTab === 'slots'}
            onClick={() => setSubTab('slots')}
            className="ops-pill-btn"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Batch Slots ({slots.length})
          </button>
          <button
            type="button"
            data-active={subTab === 'plans'}
            onClick={() => setSubTab('plans')}
            className="ops-pill-btn"
          >
            <Repeat className="w-3.5 h-3.5" />
            Plans &amp; Subscriptions ({subscriptions.length})
          </button>
        </div>

        <button
          type="button"
          disabled={isLoading || isBusy}
          onClick={() => {
            setIsLoading(true);
            refreshOperations();
          }}
          className="admin-secondary-btn"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-espresso-700">
          <Loader2 className="w-5 h-5 animate-spin text-terracotta-500" />
          Loading delivery zones, slots &amp; plans...
        </div>
      ) : subTab === 'areas' ? (
        <div className="admin-grid-2">
          <form onSubmit={handleSaveArea} className="lg:col-span-5 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">
                {editAreaId ? 'Edit Delivery Zone' : 'Add Delivery Zone'}
              </h2>
              {editAreaId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditAreaId(null);
                    setAreaForm(EMPTY_AREA_FORM);
                  }}
                  className="admin-secondary-btn"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="area-name" className="admin-label">
                  Locality / Cluster Name *
                </label>
                <input
                  id="area-name"
                  type="text"
                  value={areaForm.area_name}
                  onChange={(e) =>
                    setAreaForm((f) => ({ ...f, area_name: e.target.value }))
                  }
                  placeholder="e.g., Madhapur / Benz Circle"
                  className="admin-input"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="area-pin" className="admin-label">
                  Pincode *
                </label>
                <input
                  id="area-pin"
                  type="text"
                  maxLength={6}
                  value={areaForm.pincode}
                  onChange={(e) =>
                    setAreaForm((f) => ({
                      ...f,
                      pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                    }))
                  }
                  placeholder="520010"
                  className="admin-input"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="area-fee" className="admin-label">
                  Delivery Fee (₹)
                </label>
                <input
                  id="area-fee"
                  type="number"
                  min="0"
                  value={areaForm.delivery_fee}
                  onChange={(e) =>
                    setAreaForm((f) => ({ ...f, delivery_fee: e.target.value }))
                  }
                  className="admin-input"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="area-min" className="admin-label">
                  Min Order (₹)
                </label>
                <input
                  id="area-min"
                  type="number"
                  min="0"
                  value={areaForm.min_order_amount}
                  onChange={(e) =>
                    setAreaForm((f) => ({ ...f, min_order_amount: e.target.value }))
                  }
                  className="admin-input"
                />
              </div>
            </div>

            <button type="submit" disabled={isBusy} className="admin-primary-btn">
              {editAreaId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {editAreaId ? 'Update Zone' : 'Add Zone'}
            </button>
          </form>

          <div className="lg:col-span-7 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">Active Delivery Zones ({areas.length})</h2>
            </div>

            <div className="admin-list-scroll">
              {areas.map((area) => (
                <div key={area.id} className="ops-sub-card">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-espresso-900">{area.area_name}</p>
                      <span
                        className={
                          Number(area.delivery_fee) === 0 ? 'ops-badge-free' : 'ops-badge-fee'
                        }
                      >
                        {Number(area.delivery_fee) === 0
                          ? 'Free Delivery'
                          : `₹${Number(area.delivery_fee)}`}
                      </span>
                    </div>
                    <p className="text-xs text-espresso-700 mt-0.5">
                      PIN {area.pincode} • Min Order ₹{area.min_order_amount}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditAreaId(area.id);
                        setAreaForm({
                          area_name: area.area_name,
                          pincode: area.pincode,
                          delivery_fee: String(area.delivery_fee ?? 0),
                          min_order_amount: String(area.min_order_amount ?? 50),
                        });
                      }}
                      aria-label={`Edit ${area.area_name}`}
                      className="admin-icon-btn"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeactivateArea(area)}
                      aria-label={`Remove ${area.area_name}`}
                      className="admin-icon-btn"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : subTab === 'slots' ? (
        <div className="admin-grid-2">
          <form onSubmit={handleSaveSlot} className="lg:col-span-5 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">
                {editSlotId ? 'Edit Delivery Slot' : 'Add Delivery Batch Slot'}
              </h2>
              {editSlotId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditSlotId(null);
                    setSlotForm(EMPTY_SLOT_FORM);
                  }}
                  className="admin-secondary-btn"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="admin-field">
              <label htmlFor="slot-name" className="admin-label">
                Slot Title *
              </label>
              <input
                id="slot-name"
                type="text"
                value={slotForm.name}
                onChange={(e) => setSlotForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g., Lunch (12:00 PM - 1:30 PM)"
                className="admin-input"
              />
            </div>

            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="slot-type" className="admin-label">
                  Meal Type
                </label>
                <select
                  id="slot-type"
                  value={slotForm.slot_type}
                  onChange={(e) =>
                    setSlotForm((f) => ({ ...f, slot_type: e.target.value }))
                  }
                  className="admin-select capitalize"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                </select>
              </div>

              <div className="admin-field">
                <label htmlFor="slot-cap" className="admin-label">
                  Max Capacity
                </label>
                <input
                  id="slot-cap"
                  type="number"
                  min="1"
                  value={slotForm.max_capacity}
                  onChange={(e) =>
                    setSlotForm((f) => ({ ...f, max_capacity: e.target.value }))
                  }
                  className="admin-input"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="slot-start" className="admin-label">
                  Start Time
                </label>
                <input
                  id="slot-start"
                  type="time"
                  value={slotForm.start_time}
                  onChange={(e) =>
                    setSlotForm((f) => ({ ...f, start_time: e.target.value }))
                  }
                  className="admin-input"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="slot-end" className="admin-label">
                  End Time
                </label>
                <input
                  id="slot-end"
                  type="time"
                  value={slotForm.end_time}
                  onChange={(e) =>
                    setSlotForm((f) => ({ ...f, end_time: e.target.value }))
                  }
                  className="admin-input"
                />
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="slot-cutoff" className="admin-label">
                Order Cutoff Time (60–90 mins before batch)
              </label>
              <input
                id="slot-cutoff"
                type="time"
                value={slotForm.cutoff_time}
                onChange={(e) =>
                  setSlotForm((f) => ({ ...f, cutoff_time: e.target.value }))
                }
                className="admin-input"
              />
            </div>

            <button type="submit" disabled={isBusy} className="admin-primary-btn">
              {editSlotId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {editSlotId ? 'Update Slot' : 'Add Slot'}
            </button>
          </form>

          <div className="lg:col-span-7 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">Active Batch Slots ({slots.length})</h2>
            </div>

            <div className="admin-list-scroll">
              {slots.map((slot) => (
                <div key={slot.id} className="ops-sub-card">
                  <div>
                    <p className="text-sm font-bold text-espresso-900">{slot.name}</p>
                    <p className="text-xs text-espresso-700 mt-0.5 capitalize">
                      {slot.slot_type} • Window {formatTime12h(slot.start_time)}–
                      {formatTime12h(slot.end_time)} • Cutoff{' '}
                      <strong>{formatTime12h(slot.cutoff_time)}</strong> • Cap {slot.max_capacity}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditSlotId(slot.id);
                        setSlotForm({
                          name: slot.name,
                          slot_type: slot.slot_type,
                          start_time: toInputTime(slot.start_time),
                          end_time: toInputTime(slot.end_time),
                          cutoff_time: toInputTime(slot.cutoff_time),
                          max_capacity: String(slot.max_capacity || 50),
                        });
                      }}
                      aria-label={`Edit ${slot.name}`}
                      className="admin-icon-btn"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeactivateSlot(slot)}
                      aria-label={`Deactivate ${slot.name}`}
                      className="admin-icon-btn"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Plans & Customer Subscriptions Sub-tab */
        <div className="admin-grid-2">
          <div className="lg:col-span-5 space-y-6">
            <form onSubmit={handleSavePlan} className="admin-card">
              <div className="admin-card-head">
                <h2 className="admin-card-title">
                  {editPlanId ? 'Edit Meal Plan' : 'Create Meal Plan'}
                </h2>
                {editPlanId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditPlanId(null);
                      setPlanForm(EMPTY_PLAN_FORM);
                    }}
                    className="admin-secondary-btn"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="admin-field">
                <label htmlFor="plan-name" className="admin-label">
                  Plan Name *
                </label>
                <input
                  id="plan-name"
                  type="text"
                  value={planForm.name}
                  onChange={(e) => setPlanForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g., Monthly Lunch Plan (26 Days)"
                  className="admin-input"
                />
              </div>

              <div className="admin-field">
                <label htmlFor="plan-desc" className="admin-label">
                  Description
                </label>
                <input
                  id="plan-desc"
                  type="text"
                  value={planForm.description}
                  onChange={(e) =>
                    setPlanForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="One fresh homestyle meal daily for 26 days"
                  className="admin-input"
                />
              </div>

              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="plan-meals" className="admin-label">
                    Total Meals
                  </label>
                  <input
                    id="plan-meals"
                    type="number"
                    min="1"
                    value={planForm.meals_count}
                    onChange={(e) =>
                      setPlanForm((f) => ({ ...f, meals_count: e.target.value }))
                    }
                    className="admin-input"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="plan-per-day" className="admin-label">
                    Meals / Day
                  </label>
                  <input
                    id="plan-per-day"
                    type="number"
                    min="1"
                    max="3"
                    value={planForm.meals_per_day}
                    onChange={(e) =>
                      setPlanForm((f) => ({ ...f, meals_per_day: e.target.value }))
                    }
                    className="admin-input"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="plan-days" className="admin-label">
                    Validity (Days)
                  </label>
                  <input
                    id="plan-days"
                    type="number"
                    min="1"
                    value={planForm.validity_days}
                    onChange={(e) =>
                      setPlanForm((f) => ({ ...f, validity_days: e.target.value }))
                    }
                    className="admin-input"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="plan-price" className="admin-label">
                    Plan Price (₹) *
                  </label>
                  <input
                    id="plan-price"
                    type="number"
                    min="1"
                    value={planForm.price}
                    onChange={(e) => setPlanForm((f) => ({ ...f, price: e.target.value }))}
                    className="admin-input"
                  />
                </div>
              </div>

              <button type="submit" disabled={isBusy} className="admin-primary-btn">
                {editPlanId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {editPlanId ? 'Update Plan' : 'Create Plan'}
              </button>
            </form>

            <div className="admin-card">
              <h3 className="admin-card-title">Active Meal Plans ({plans.length})</h3>
              <div className="admin-list-scroll">
                {plans.map((plan) => (
                  <div key={plan.id} className="ops-sub-card">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-espresso-900 truncate">
                        {plan.name}
                      </p>
                      <p className="text-xs text-espresso-700">
                        {plan.meals_count} meals ({plan.meals_per_day}/day) •{' '}
                        {plan.validity_days}d validity • <strong>₹{plan.price}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditPlanId(plan.id);
                          setPlanForm({
                            name: plan.name,
                            description: plan.description || '',
                            meals_count: String(plan.meals_count),
                            meals_per_day: String(plan.meals_per_day || 1),
                            validity_days: String(plan.validity_days || 30),
                            price: String(plan.price),
                          });
                        }}
                        aria-label={`Edit ${plan.name}`}
                        className="admin-icon-btn"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeactivatePlan(plan)}
                        aria-label={`Deactivate ${plan.name}`}
                        className="admin-icon-btn"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-600" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">
                Customer Subscriptions ({subscriptions.length})
              </h2>
            </div>

            {subscriptions.length === 0 ? (
              <p className="text-xs text-espresso-700 py-8 text-center">
                No customer subscriptions purchased yet.
              </p>
            ) : (
              <div className="admin-list-scroll">
                {subscriptions.map((sub) => {
                  const draft = subDrafts[sub.id] || {
                    status: sub.status,
                    meals_remaining: String(sub.meals_remaining ?? 0),
                  };
                  return (
                    <div key={sub.id} className="ops-sub-card">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-espresso-900">
                            {sub.plan_name}
                          </span>
                          <span data-status={sub.status} className="ops-sub-status">
                            {sub.status}
                          </span>
                        </div>
                        <p className="text-xs text-espresso-700">
                          {sub.users?.name || 'Subscriber'} ({sub.users?.phone || 'N/A'}) •{' '}
                          <span className="capitalize">{sub.meal_slot}</span>
                        </p>
                        <p className="text-[11px] text-espresso-700">
                          {sub.start_date} to {sub.end_date} • Balance:{' '}
                          <strong>
                            {sub.meals_remaining}/{sub.total_meals} meals
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setSubDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, status: e.target.value },
                            }))
                          }
                          className="admin-select w-auto py-1.5 text-xs capitalize"
                        >
                          {SUB_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <input
                          type="number"
                          min="0"
                          value={draft.meals_remaining}
                          onChange={(e) =>
                            setSubDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, meals_remaining: e.target.value },
                            }))
                          }
                          aria-label="Meals remaining"
                          className="admin-inline-num w-16"
                        />

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateCustomerSub(sub.id)}
                          className="admin-primary-btn"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

