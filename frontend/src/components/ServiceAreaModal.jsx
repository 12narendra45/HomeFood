/**
 * src/components/ServiceAreaModal.jsx
 * ----------------------------------------------------
 * Modal for checking Pincode / Locality serviceability, browsing
 * active delivery clusters, and choosing a Today/Tomorrow batch slot.
 */

import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { checkServiceArea } from '../services/api';
import {
  formatTime12h,
  getTodayIsoDate,
  getTomorrowIsoDate,
  isSlotCutoffPassed,
} from '../data/fallbackServiceData';
import '../styles/serviceAreaModal.css';

export default function ServiceAreaModal({
  areas,
  slots,
  selectedArea,
  deliveryDate,
  selectedSlotId,
  onSelectArea,
  onChangeDate,
  onSelectSlot,
  onClose,
}) {
  const [queryText, setQueryText] = useState(selectedArea?.pincode || '');
  const [isChecking, setIsChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCheck = async (e) => {
    e.preventDefault();
    const trimmed = queryText.trim();
    if (!trimmed) return;

    setIsChecking(true);
    setErrorMsg('');
    setCheckResult(null);

    try {
      const isDigits = /^\d+$/.test(trimmed);
      const res = await checkServiceArea(
        isDigits ? { pincode: trimmed } : { area: trimmed }
      );
      setCheckResult(res);
      if (res.is_serviceable && res.area_details) {
        onSelectArea(res.area_details);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsChecking(false);
    }
  };

  const todayIso = getTodayIsoDate();
  const tomorrowIso = getTomorrowIsoDate();
  const isToday = deliveryDate === todayIso;

  const formatResultMessage = (res) => {
    if (!res) return '';
    if (res.is_serviceable) {
      return res.message || 'Great news! We deliver fresh homemade meals to your zone.';
    }
    return 'Sorry, we do not deliver to this area or pincode yet — new delivery zones open regularly.';
  };

  return (
    <div
      className="area-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="area-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="area-card">
        <div className="area-header">
          <div>
            <h2 id="area-modal-title" className="font-display text-xl font-semibold text-espresso-900">
              Schedule Your Food Delivery
            </h2>
            <p className="text-xs text-espresso-700 mt-0.5">
              Check your pincode and choose when you want your homemade meal delivered.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delivery schedule modal"
            className="area-close-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="area-body">
          {/* 1. Pincode / Area Serviceability Lookup */}
          <div>
            <p className="area-section-title">Verify Your Pincode or Locality</p>
            <form onSubmit={handleCheck} className="area-search-form">
              <div className="area-search-input-wrap">
                <Search className="w-4 h-4 text-espresso-700/60 shrink-0" />
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Enter 6-digit pincode (e.g., 520010) or area name"
                  className="area-search-input"
                />
              </div>
              <button
                type="submit"
                disabled={isChecking || !queryText.trim()}
                className="area-check-btn"
              >
                {isChecking ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Checking...
                  </>
                ) : (
                  'Check Availability'
                )}
              </button>
            </form>

            {errorMsg && (
              <p className="text-xs font-medium text-red-600 mt-2">{errorMsg}</p>
            )}

            {checkResult && (
              <div
                data-ok={Boolean(checkResult.is_serviceable)}
                className="area-result-box mt-3"
              >
                {checkResult.is_serviceable ? (
                  <CheckCircle2 className="w-4 h-4 text-sage-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="font-semibold">{formatResultMessage(checkResult)}</p>
                  {checkResult.area_details && (
                    <p className="text-espresso-700">
                      Zone: <strong>{checkResult.area_details.area_name}</strong> (PIN{' '}
                      {checkResult.area_details.pincode}) •{' '}
                      {Number(checkResult.area_details.delivery_fee) === 0
                        ? 'Free Delivery'
                        : `Delivery ₹${Number(checkResult.area_details.delivery_fee)}`}{' '}
                      • Min Order ₹{Number(checkResult.area_details.min_order_amount || 50)}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 2. Quick Select Active Delivery Zones */}
          <div>
            <p className="area-section-title">Active Delivery Zones</p>
            <div className="area-zones-grid">
              {areas.map((area) => {
                const isSelected = selectedArea?.id === area.id;
                const isFree = Number(area.delivery_fee) === 0;
                return (
                  <button
                    key={area.id}
                    type="button"
                    data-selected={isSelected}
                    onClick={() => onSelectArea(area)}
                    className="area-zone-card"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <MapPin className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-espresso-900 truncate">
                          {area.area_name}
                        </p>
                        <p className="text-[11px] text-espresso-700">
                          PIN {area.pincode} • Min ₹{Number(area.min_order_amount || 50)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        isFree
                          ? 'bg-sage-600/12 text-sage-600'
                          : 'bg-cream-200 text-espresso-900'
                      }`}
                    >
                      {isFree ? 'FREE' : `₹${Number(area.delivery_fee)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Delivery Day & Slot Cutoff Picker */}
          <div>
            <div className="flex items-center justify-between gap-3 mb-2.5">
              <p className="area-section-title mb-0">Choose Meal Delivery Slot</p>
              <div className="inline-flex p-1 rounded-full bg-cream-200/75">
                <button
                  type="button"
                  data-active={isToday}
                  onClick={() => onChangeDate(todayIso)}
                  className="slot-day-btn"
                >
                  Today
                </button>
                <button
                  type="button"
                  data-active={!isToday}
                  onClick={() => onChangeDate(tomorrowIso)}
                  className="slot-day-btn"
                >
                  Tomorrow
                </button>
              </div>
            </div>

            <div className="area-slots-list">
              {slots.map((slot) => {
                const closedToday = isSlotCutoffPassed(slot, deliveryDate);
                const isSelected = slot.id === selectedSlotId && !closedToday;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    data-selected={isSelected}
                    data-closed={closedToday}
                    onClick={() => onSelectSlot(slot.id)}
                    className="area-slot-card"
                  >
                    <div>
                      <p className="text-sm font-bold text-espresso-900">{slot.name}</p>
                      <p className="text-xs text-espresso-700 mt-0.5 inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-terracotta-500" />
                        Order before {formatTime12h(slot.cutoff_time)} for fresh kitchen cooking
                      </p>
                    </div>
                    <span className="slot-status-tag" data-open={!closedToday}>
                      {closedToday
                        ? 'Order for Tomorrow'
                        : isSelected
                          ? 'Selected'
                          : 'Available'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="area-footer">
          <p className="text-xs text-espresso-700">
            {isToday ? 'Delivering Today' : 'Pre-ordering for Tomorrow'}
            {selectedArea ? ` • ${selectedArea.area_name}` : ''}
          </p>
          <button type="button" onClick={onClose} className="area-done-btn">
            Confirm Schedule
          </button>
        </div>
      </div>
    </div>
  );
}

