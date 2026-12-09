/**
 * src/components/MySubscriptionsModal.jsx
 * ----------------------------------------------------
 * Step 5 Customer Meal Subscriptions Drawer:
 * 1. Complete a new subscription purchase (POST /subscriptions)
 * 2. View active & past tiffin plans (GET /subscriptions/my)
 * 3. Pause, Resume, Skip a Day (POST /:id/pause, /:id/resume, /:id/skip)
 * 4. Inspect subscription meal audit history (GET /:id/history)
 */

import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarOff,
  CheckCircle2,
  History,
  Loader2,
  MapPin,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Repeat,
  Utensils,
  X,
} from 'lucide-react';
import {
  fetchMySubscriptions,
  fetchSubscriptionHistory,
  pauseSubscription,
  purchaseSubscription,
  resumeSubscription,
  skipSubscriptionMeal,
} from '../services/api';
import { getTodayIsoDate, getTomorrowIsoDate } from '../data/fallbackServiceData';
import '../styles/subscriptionsModal.css';

const SLOT_OPTIONS = [
  { id: 'lunch', label: 'Lunch', hint: '12:00 - 1:30 PM' },
  { id: 'dinner', label: 'Dinner', hint: '7:30 - 9:00 PM' },
  { id: 'both', label: 'Both', hint: 'Lunch + Dinner' },
];

const STATUS_CLASS = {
  active: 'sub-status-active',
  paused: 'sub-status-paused',
  completed: 'sub-status-completed',
  cancelled: 'sub-status-cancelled',
};

function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function MySubscriptionsModal({
  token,
  initialPlan,
  addresses = [],
  onManageAddresses,
  onClearInitialPlan,
  onClose,
}) {
  const todayIso = getTodayIsoDate();
  const tomorrowIso = getTomorrowIsoDate();

  // Existing subscriptions & async status
  const [subscriptions, setSubscriptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Purchase form state (active when initialPlan is provided)
  const [startDate, setStartDate] = useState(tomorrowIso);
  const [mealSlot, setMealSlot] = useState(
    initialPlan?.plan_type === 'both' ? 'both' : 'lunch'
  );
  const [selectedAddressId, setSelectedAddressId] = useState(
    () => (addresses.find((a) => a.is_default) || addresses[0])?.id || null
  );
  const [useCustomAddress, setUseCustomAddress] = useState(addresses.length === 0);
  const [customAddressText, setCustomAddressText] = useState('');
  const [customLandmark, setCustomLandmark] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);

  // Per-subscription inline panels (skip, pause, history)
  const [busySubId, setBusySubId] = useState(null);
  const [skipForm, setSkipForm] = useState({ subId: null, skipDate: tomorrowIso, notes: '' });
  const [pauseForm, setPauseForm] = useState({ subId: null, reason: '' });
  const [historyState, setHistoryState] = useState({
    subId: null,
    loading: false,
    items: [],
  });

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    fetchMySubscriptions(token)
      .then((res) => {
        if (!active) return;
        setSubscriptions(res.subscriptions || []);
        setErrorMsg('');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err.message || 'Unable to load your subscriptions right now.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const effectiveAddr =
    addresses.find((a) => a.id === selectedAddressId) ||
    addresses.find((a) => a.is_default) ||
    addresses[0] ||
    null;

  const refreshSubscriptions = async () => {
    setIsLoading(true);
    try {
      const res = await fetchMySubscriptions(token);
      setSubscriptions(res.subscriptions || []);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to refresh subscriptions.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePurchase = async (e) => {
    e.preventDefault();
    if (!initialPlan) return;
    setErrorMsg('');
    setSuccessMsg('');

    const deliveryAddressText = useCustomAddress
      ? customAddressText.trim()
      : effectiveAddr?.address_line || '';
    const landmarkOrPg = useCustomAddress
      ? customLandmark.trim()
      : effectiveAddr?.landmark_or_pg || effectiveAddr?.label || '';

    if (!deliveryAddressText) {
      setErrorMsg('Please select a saved delivery address or enter your delivery address.');
      return;
    }

    setIsSubscribing(true);
    try {
      const res = await purchaseSubscription(token, {
        planId: initialPlan.id,
        startDate,
        mealSlot,
        deliveryAddressText,
        landmarkOrPg,
      });
      setSuccessMsg(
        res.message || `Subscribed to ${initialPlan.name}! Your tiffin schedule starts ${formatShortDate(startDate)}.`
      );
      if (onClearInitialPlan) onClearInitialPlan();
      await refreshSubscriptions();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to start subscription.');
    } finally {
      setIsSubscribing(false);
    }
  };

  const handlePauseSubmit = async (e, subId) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setBusySubId(subId);
    try {
      const res = await pauseSubscription(
        token,
        subId,
        pauseForm.reason.trim() || 'Paused by customer'
      );
      setSuccessMsg(res.message || 'Subscription paused. Resume whenever you are ready.');
      setPauseForm({ subId: null, reason: '' });
      await refreshSubscriptions();
      if (historyState.subId === subId) {
        await loadHistory(subId, true);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not pause subscription.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleResume = async (subId) => {
    setErrorMsg('');
    setSuccessMsg('');
    setBusySubId(subId);
    try {
      const res = await resumeSubscription(token, subId);
      setSuccessMsg(res.message || 'Subscription resumed! Fresh meals will arrive as scheduled.');
      await refreshSubscriptions();
      if (historyState.subId === subId) {
        await loadHistory(subId, true);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not resume subscription.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleSkipSubmit = async (e, subId) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setBusySubId(subId);
    try {
      const res = await skipSubscriptionMeal(token, subId, {
        skipDate: skipForm.skipDate,
        notes: skipForm.notes.trim() || 'Customer requested day skip',
      });
      setSuccessMsg(
        res.message || `Meal skipped for ${formatShortDate(skipForm.skipDate)} without deducting from your balance.`
      );
      setSkipForm({ subId: null, skipDate: tomorrowIso, notes: '' });
      if (historyState.subId === subId) {
        await loadHistory(subId, true);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not record meal skip.');
    } finally {
      setBusySubId(null);
    }
  };

  const loadHistory = async (subId, forceOpen = false) => {
    if (!forceOpen && historyState.subId === subId) {
      setHistoryState({ subId: null, loading: false, items: [] });
      return;
    }
    setHistoryState({ subId, loading: true, items: [] });
    try {
      const res = await fetchSubscriptionHistory(token, subId);
      setHistoryState({ subId, loading: false, items: res.history || [] });
    } catch (err) {
      setErrorMsg(err.message || 'Could not load meal history.');
      setHistoryState({ subId: null, loading: false, items: [] });
    }
  };

  return (
    <div
      className="sub-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sub-drawer">
        {/* Header */}
        <div className="sub-header">
          <div>
            <span className="sub-eyebrow">
              <Repeat className="w-3.5 h-3.5" />
              Home Tiffin Subscriptions
            </span>
            <h2 id="sub-drawer-title" className="sub-title">
              {initialPlan ? `Start ${initialPlan.name}` : 'My Meal Plans'}
            </h2>
            <p className="sub-subtitle">
              Flexible home-style daily meals — pause, resume, or skip a day anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subscriptions"
            className="sub-close-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="sub-body">
          {errorMsg && (
            <div className="sub-alert-error" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="sub-alert-success" role="status">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* New Subscription Checkout Card */}
          {initialPlan && (
            <form onSubmit={handlePurchase} className="sub-purchase-card">
              <div className="sub-purchase-head">
                <div>
                  <span className="sub-plan-badge">Selected Plan</span>
                  <h3 className="sub-purchase-title">{initialPlan.name}</h3>
                  <p className="sub-purchase-meta">
                    {initialPlan.meals_count} home-cooked meals • Valid{' '}
                    {initialPlan.duration_days} days
                  </p>
                </div>
                <div className="sub-purchase-price">
                  <div className="sub-purchase-amount">₹{initialPlan.price}</div>
                  <div className="sub-purchase-unit">
                    ₹{Math.round(initialPlan.price / initialPlan.meals_count)} / meal
                  </div>
                </div>
              </div>

              <div className="sub-form-grid">
                <div className="sub-field">
                  <label htmlFor="sub-start-date" className="sub-label">
                    Start Date
                  </label>
                  <input
                    id="sub-start-date"
                    type="date"
                    required
                    min={todayIso}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="sub-input"
                  />
                </div>

                <div className="sub-field">
                  <span className="sub-label">Preferred Meal Slot</span>
                  <div className="sub-slot-grid">
                    {SLOT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMealSlot(opt.id)}
                        className={`sub-slot-pill ${
                          mealSlot === opt.id ? 'sub-slot-pill-active' : ''
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="sub-slot-hint">{opt.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sub-field-full">
                  <div className="sub-label-row">
                    <span className="sub-label">PG / Hostel / Home Drop Address</span>
                    <div className="flex items-center gap-3">
                      {addresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setUseCustomAddress((v) => !v)}
                          className="sub-link-btn"
                        >
                          {useCustomAddress ? 'Pick Saved Address' : 'Enter Manually'}
                        </button>
                      )}
                      {onManageAddresses && (
                        <button
                          type="button"
                          onClick={onManageAddresses}
                          className="sub-link-btn"
                        >
                          + Add / Edit Saved
                        </button>
                      )}
                    </div>
                  </div>

                  {!useCustomAddress && addresses.length > 0 ? (
                    <div className="sub-address-list">
                      {addresses.map((addr) => {
                        const selected = effectiveAddr?.id === addr.id;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => setSelectedAddressId(addr.id)}
                            className={`sub-address-option ${
                              selected ? 'sub-address-option-active' : ''
                            }`}
                          >
                            <MapPin className="w-4 h-4 text-terracotta-600 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-espresso-900">
                                {addr.landmark_or_pg || addr.label} (PIN {addr.pincode})
                              </div>
                              <div className="text-xs text-espresso-700 truncate">
                                {addr.address_line}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="sub-form-grid">
                      <input
                        type="text"
                        required={useCustomAddress || addresses.length === 0}
                        placeholder="Flat / Room No, Street, Colony..."
                        value={customAddressText}
                        onChange={(e) => setCustomAddressText(e.target.value)}
                        className="sub-input"
                      />
                      <input
                        type="text"
                        placeholder="PG / Hostel / Landmark (optional)"
                        value={customLandmark}
                        onChange={(e) => setCustomLandmark(e.target.value)}
                        className="sub-input"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="sub-purchase-actions">
                <button
                  type="button"
                  onClick={() => onClearInitialPlan && onClearInitialPlan()}
                  className="sub-btn-ghost"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubscribing}
                  className="sub-btn-primary"
                >
                  {isSubscribing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Activating Plan...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Confirm &amp; Start Plan (₹{initialPlan.price})
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Active & Past Subscriptions */}
          <div className="sub-section-head">
            <h3 className="sub-section-title">
              Your Subscriptions ({subscriptions.length})
            </h3>
            <button
              type="button"
              onClick={refreshSubscriptions}
              disabled={isLoading}
              className="sub-refresh-btn"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {isLoading ? (
            <div className="sub-loading-box">
              <Loader2 className="w-6 h-6 animate-spin text-terracotta-600" />
              <p className="text-xs text-espresso-700">Loading your meal plans...</p>
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="sub-empty-box">
              <Utensils className="w-8 h-8 text-terracotta-500" />
              <h4 className="sub-empty-title">No active meal plans yet</h4>
              <p className="sub-empty-text">
                Choose a Weekly or Monthly home tiffin plan on the page to start receiving
                freshly packed meals on schedule.
              </p>
            </div>
          ) : (
            <div className="sub-cards-list">
              {subscriptions.map((sub) => {
                const isBusy = busySubId === sub.id;
                const planTitle =
                  sub.plan_name || sub.subscription_plans?.name || 'Home Meal Plan';
                const totalMeals = Math.max(1, sub.total_meals || 1);
                const remainingMeals = Math.max(0, sub.meals_remaining ?? 0);
                const statusClass =
                  STATUS_CLASS[sub.status] || 'sub-status-completed';

                return (
                  <article key={sub.id} className="sub-card">
                    <div className="sub-card-top">
                      <div>
                        <h4 className="sub-card-name">{planTitle}</h4>
                        <div className="sub-card-slot capitalize">
                          <Utensils className="w-3.5 h-3.5 text-terracotta-600" />
                          <span>
                            {sub.meal_slot === 'both'
                              ? 'Lunch + Dinner'
                              : `${sub.meal_slot} Tiffin`}
                          </span>
                        </div>
                      </div>
                      <span className={`sub-status-chip ${statusClass}`}>
                        {sub.status}
                      </span>
                    </div>

                    {/* Meal Balance Progress */}
                    <div className="sub-progress-wrap">
                      <div className="sub-progress-labels">
                        <span>Remaining Meal Credits</span>
                        <span className="sub-progress-count">
                          {remainingMeals} / {totalMeals} meals left
                        </span>
                      </div>
                      <progress
                        className="sub-progress"
                        value={remainingMeals}
                        max={totalMeals}
                      />
                    </div>

                    {/* Dates & Address */}
                    <div className="sub-meta-grid">
                      <div className="sub-meta-item">
                        <Calendar className="w-3.5 h-3.5 text-terracotta-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-espresso-900">Validity</div>
                          <div>
                            {formatShortDate(sub.start_date)} –{' '}
                            {formatShortDate(sub.end_date)}
                          </div>
                        </div>
                      </div>
                      <div className="sub-meta-item">
                        <MapPin className="w-3.5 h-3.5 text-terracotta-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="font-semibold text-espresso-900 truncate">
                            {sub.landmark_or_pg || 'Delivery Drop'}
                          </div>
                          <div className="truncate">{sub.delivery_address_text}</div>
                        </div>
                      </div>
                    </div>

                    {/* Action Controls */}
                    <div className="sub-actions-row">
                      {sub.status === 'active' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setPauseForm({ subId: null, reason: '' });
                              setSkipForm((prev) =>
                                prev.subId === sub.id
                                  ? { subId: null, skipDate: tomorrowIso, notes: '' }
                                  : { subId: sub.id, skipDate: tomorrowIso, notes: '' }
                              );
                            }}
                            className="sub-action-btn"
                          >
                            <CalendarOff className="w-3.5 h-3.5 text-terracotta-600" />
                            Skip a Day
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setSkipForm({ subId: null, skipDate: tomorrowIso, notes: '' });
                              setPauseForm((prev) =>
                                prev.subId === sub.id
                                  ? { subId: null, reason: '' }
                                  : { subId: sub.id, reason: '' }
                              );
                            }}
                            className="sub-action-btn sub-action-btn-amber"
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            Pause Plan
                          </button>
                        </>
                      )}

                      {sub.status === 'paused' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleResume(sub.id)}
                          className="sub-action-btn sub-action-btn-sage"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <PlayCircle className="w-3.5 h-3.5" />
                          )}
                          Resume Plan
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => loadHistory(sub.id)}
                        className="sub-action-btn ml-auto"
                      >
                        <History className="w-3.5 h-3.5 text-espresso-700" />
                        {historyState.subId === sub.id ? 'Hide History' : 'Meal History'}
                      </button>
                    </div>

                    {/* Skip Day Inline Panel */}
                    {skipForm.subId === sub.id && (
                      <form
                        onSubmit={(e) => handleSkipSubmit(e, sub.id)}
                        className="sub-inline-panel"
                      >
                        <div className="sub-inline-title">
                          <CalendarOff className="w-3.5 h-3.5 text-terracotta-600" />
                          Skip a delivery day (0 meal credits deducted)
                        </div>
                        <div className="sub-form-grid">
                          <input
                            type="date"
                            required
                            min={todayIso}
                            value={skipForm.skipDate}
                            onChange={(e) =>
                              setSkipForm((prev) => ({ ...prev, skipDate: e.target.value }))
                            }
                            className="sub-input"
                          />
                          <input
                            type="text"
                            placeholder="Optional note (e.g. Eating out)"
                            value={skipForm.notes}
                            onChange={(e) =>
                              setSkipForm((prev) => ({ ...prev, notes: e.target.value }))
                            }
                            className="sub-input"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSkipForm({ subId: null, skipDate: tomorrowIso, notes: '' })
                            }
                            className="sub-action-btn"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isBusy}
                            className="sub-btn-primary"
                          >
                            {isBusy ? 'Saving...' : 'Confirm Skip'}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Pause Plan Inline Panel */}
                    {pauseForm.subId === sub.id && (
                      <form
                        onSubmit={(e) => handlePauseSubmit(e, sub.id)}
                        className="sub-inline-panel"
                      >
                        <div className="sub-inline-title">
                          <PauseCircle className="w-3.5 h-3.5 text-amber-700" />
                          Pause deliveries temporarily
                        </div>
                        <input
                          type="text"
                          placeholder="Reason (optional, e.g. Out of station this week)"
                          value={pauseForm.reason}
                          onChange={(e) =>
                            setPauseForm((prev) => ({ ...prev, reason: e.target.value }))
                          }
                          className="sub-input"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setPauseForm({ subId: null, reason: '' })}
                            className="sub-action-btn"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isBusy}
                            className="sub-btn-primary"
                          >
                            {isBusy ? 'Pausing...' : 'Pause Subscription'}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Audit History Timeline */}
                    {historyState.subId === sub.id && (
                      <div className="sub-inline-panel">
                        <div className="sub-inline-title">
                          <History className="w-3.5 h-3.5 text-espresso-900" />
                          Meal &amp; Action Timeline
                        </div>
                        {historyState.loading ? (
                          <div className="flex items-center gap-2 text-xs text-espresso-700 py-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Fetching timeline...
                          </div>
                        ) : historyState.items.length === 0 ? (
                          <p className="text-xs text-espresso-700">
                            No logs recorded yet for this subscription.
                          </p>
                        ) : (
                          <div className="sub-history-list">
                            {historyState.items.map((log) => (
                              <div key={log.id} className="sub-history-item">
                                <div>
                                  <div className="sub-history-action">{log.action}</div>
                                  {log.notes && (
                                    <div className="sub-history-notes">{log.notes}</div>
                                  )}
                                </div>
                                <span className="sub-history-date">
                                  {formatShortDate(log.log_date)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
