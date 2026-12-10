/**
 * src/components/AddressEditorForm.jsx
 * ----------------------------------------------------
 * Shared reusable Add/Edit Address form with Swiggy-style
 * MapLocationPicker + auto-filled Pincode & Street Address.
 * Used identically inside ProfileModal and CheckoutModal.
 */

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import MapLocationPicker from './MapLocationPicker';
import { parseCoord } from '../utils/geoHelpers';

const ADDRESS_LABELS = ['PG/Hostel', 'Office', 'Home', 'College'];

export default function AddressEditorForm({
  initialAddress = null,
  defaultIsDefault = false,
  isSaving = false,
  submitLabel = 'Save Address',
  onCancel,
  onSave,
}) {
  const [form, setForm] = useState({
    label: initialAddress?.label || 'PG/Hostel',
    landmark_or_pg: initialAddress?.landmark_or_pg || '',
    address_line: initialAddress?.address_line || '',
    pincode: initialAddress?.pincode || '',
    latitude: parseCoord(initialAddress?.latitude),
    longitude: parseCoord(initialAddress?.longitude),
    is_default:
      initialAddress !== null
        ? Boolean(initialAddress.is_default)
        : Boolean(defaultIsDefault),
  });
  const [localError, setLocalError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setLocalError('');

    if (!form.address_line.trim() || form.pincode.trim().length < 6) {
      setLocalError('Please enter your street/PG address and a valid 6-digit pincode.');
      return;
    }

    onSave({
      label: form.label,
      landmark_or_pg: form.landmark_or_pg.trim(),
      address_line: form.address_line.trim(),
      pincode: form.pincode.trim(),
      latitude: form.latitude,
      longitude: form.longitude,
      is_default: form.is_default,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="address-form-card">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-espresso-900">
          {initialAddress ? 'Edit Delivery Address' : 'Pin & Save Delivery Address'}
        </span>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-semibold text-espresso-700 hover:text-espresso-900 cursor-pointer"
          >
            Cancel
          </button>
        )}
      </div>

      {localError && <div className="profile-alert-error">{localError}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Spacious Visual Map Picker + GPS */}
        <div className="lg:col-span-7">
          <MapLocationPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onLocationPicked={(picked) => {
              setForm((prev) => ({
                ...prev,
                latitude: picked.latitude,
                longitude: picked.longitude,
                pincode: picked.pincode || prev.pincode,
                address_line: picked.addressLine || prev.address_line,
                landmark_or_pg: prev.landmark_or_pg || picked.landmark || '',
              }));
            }}
          />
        </div>

        {/* Right: Address Label + Door / Floor Details */}
        <div className="lg:col-span-5 space-y-3">
          <div className="address-label-chips">
            {ADDRESS_LABELS.map((lbl) => (
              <button
                key={lbl}
                type="button"
                data-selected={form.label === lbl}
                onClick={() => setForm((f) => ({ ...f, label: lbl }))}
                className="address-chip"
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="profile-field">
            <label htmlFor="addr-landmark" className="profile-label">
              House / Flat / PG / Hostel Name
            </label>
            <input
              id="addr-landmark"
              type="text"
              value={form.landmark_or_pg}
              onChange={(e) =>
                setForm((f) => ({ ...f, landmark_or_pg: e.target.value }))
              }
              placeholder="e.g., Flat 302, Sri Sai PG"
              className="profile-input"
            />
          </div>

          <div className="profile-field">
            <label htmlFor="addr-line" className="profile-label">
              Street / Colony / Full Address *
            </label>
            <input
              id="addr-line"
              type="text"
              value={form.address_line}
              onChange={(e) =>
                setForm((f) => ({ ...f, address_line: e.target.value }))
              }
              placeholder="Auto-filled from map or type street address..."
              className="profile-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <div className="profile-field">
              <label htmlFor="addr-pin" className="profile-label">
                Pincode *
              </label>
              <input
                id="addr-pin"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={form.pincode}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                  }))
                }
                placeholder="520010"
                className="profile-input"
              />
            </div>

            <label className="flex items-center gap-2 pb-2.5 text-xs font-semibold text-espresso-900 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) =>
                  setForm((f) => ({ ...f, is_default: e.target.checked }))
                }
                className="accent-terracotta-500 w-4 h-4"
              />
              Set as default
            </label>
          </div>

          <button type="submit" disabled={isSaving} className="profile-primary-btn">
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving Address...
              </>
            ) : (
              submitLabel
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
