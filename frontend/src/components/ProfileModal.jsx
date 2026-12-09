/**
 * src/components/ProfileModal.jsx
 * ----------------------------------------------------
 * Slide-over Drawer for Customer Profile & Saved PG/Hostel Addresses
 * Wired to GET/PATCH /users/profile and CRUD /users/addresses.
 */

import { useEffect, useState } from 'react';
import {
  Check,
  Loader2,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  createAddress,
  deleteAddress,
  fetchAddresses,
  fetchProfile,
  updateAddress,
  updateProfile,
} from '../services/api';
import '../styles/profileModal.css';

const ADDRESS_LABELS = ['PG/Hostel', 'Office', 'Home', 'College'];

const EMPTY_FORM = {
  label: 'PG/Hostel',
  landmark_or_pg: '',
  address_line: '',
  pincode: '',
  is_default: true,
};

export default function ProfileModal({
  initialTab = 'profile',
  token,
  user,
  onClose,
  onUpdateUser,
  onAddressesChanged,
  onCheckCoverage,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [addresses, setAddresses] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(token));
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  // Add / Edit Address Form state
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [addrForm, setAddrForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;

    Promise.all([fetchProfile(token), fetchAddresses(token)])
      .then(([profileRes, addrRes]) => {
        if (!mounted) return;
        if (profileRes.profile) {
          setName(profileRes.profile.name || '');
          setEmail(profileRes.profile.email || '');
          onUpdateUser(profileRes.profile);
        }
        const nextAddresses = addrRes.addresses || [];
        setAddresses(nextAddresses);
        onAddressesChanged?.(nextAddresses);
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
  }, [token, onUpdateUser, onAddressesChanged]);

  if (!user) return null;

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setOkMsg('');
    setIsSaving(true);
    try {
      const res = await updateProfile(token, {
        name: name.trim(),
        email: email.trim(),
      });
      if (res.profile) {
        onUpdateUser(res.profile);
      }
      setOkMsg('Profile updated.');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const openNewAddressForm = () => {
    setEditingId(null);
    setAddrForm({
      ...EMPTY_FORM,
      is_default: addresses.length === 0,
    });
    setShowAddrForm(true);
    setErrorMsg('');
    setOkMsg('');
  };

  const openEditAddressForm = (addr) => {
    setEditingId(addr.id);
    setAddrForm({
      label: addr.label || 'PG/Hostel',
      landmark_or_pg: addr.landmark_or_pg || '',
      address_line: addr.address_line || '',
      pincode: addr.pincode || '',
      is_default: Boolean(addr.is_default),
    });
    setShowAddrForm(true);
    setErrorMsg('');
    setOkMsg('');
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setOkMsg('');

    if (!addrForm.address_line.trim() || addrForm.pincode.trim().length < 6) {
      setErrorMsg('Please enter your room/street address and a 6-digit pincode.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        label: addrForm.label,
        landmark_or_pg: addrForm.landmark_or_pg.trim(),
        address_line: addrForm.address_line.trim(),
        pincode: addrForm.pincode.trim(),
        is_default: addrForm.is_default,
      };

      if (editingId) {
        if (payload.is_default) {
          const prevDefault = addresses.find((a) => a.is_default && a.id !== editingId);
          if (prevDefault) {
            await updateAddress(token, prevDefault.id, { is_default: false });
          }
        }
        await updateAddress(token, editingId, payload);
        setOkMsg('Delivery address updated.');
      } else {
        await createAddress(token, payload);
        setOkMsg('Delivery address saved.');
      }

      const fresh = await fetchAddresses(token);
      const nextAddresses = fresh.addresses || [];
      setAddresses(nextAddresses);
      onAddressesChanged?.(nextAddresses);
      setShowAddrForm(false);
      setEditingId(null);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (addr) => {
    if (addr.is_default) return;
    setErrorMsg('');
    try {
      const prevDefault = addresses.find((a) => a.is_default);
      if (prevDefault) {
        await updateAddress(token, prevDefault.id, { is_default: false });
      }
      await updateAddress(token, addr.id, { is_default: true });
      const fresh = await fetchAddresses(token);
      const nextAddresses = fresh.addresses || [];
      setAddresses(nextAddresses);
      onAddressesChanged?.(nextAddresses);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    setErrorMsg('');
    try {
      await deleteAddress(token, addressId);
      setAddresses((prev) => {
        const nextAddresses = prev.filter((a) => a.id !== addressId);
        onAddressesChanged?.(nextAddresses);
        return nextAddresses;
      });
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const initialLetter = (user.name || user.phone || 'H').charAt(0).toUpperCase();

  return (
    <div
      className="profile-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Account Profile and Addresses"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="profile-drawer">
        {/* Top Header + Tabs */}
        <div className="profile-header">
          <div className="profile-header-top">
            <div className="profile-title-wrap">
              <div className="profile-avatar">{initialLetter}</div>
              <div>
                <h3 className="font-display text-lg font-semibold text-espresso-900 leading-tight">
                  {user.name || 'Rama Kutumba Ruchulu Guest'}
                </h3>
                <p className="text-xs text-espresso-700">+91 {user.phone}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account panel"
              className="profile-close-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="profile-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'profile'}
              data-active={activeTab === 'profile'}
              onClick={() => setActiveTab('profile')}
              className="profile-tab-btn"
            >
              <User className="w-3.5 h-3.5" />
              Profile
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'addresses'}
              data-active={activeTab === 'addresses'}
              onClick={() => setActiveTab('addresses')}
              className="profile-tab-btn"
            >
              <MapPin className="w-3.5 h-3.5" />
              PG / Drop Addresses ({addresses.length})
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="profile-body">
          {errorMsg && <div className="profile-alert-error">{errorMsg}</div>}
          {okMsg && <div className="profile-alert-ok">{okMsg}</div>}

          {isLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-espresso-700">
              <Loader2 className="w-4 h-4 animate-spin text-terracotta-500" />
              Loading your kitchen account...
            </div>
          ) : activeTab === 'profile' ? (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="profile-info-card">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-espresso-700/80 block">
                    Verified Mobile
                  </span>
                  <span className="text-sm font-bold text-espresso-900">+91 {user.phone}</span>
                </div>
                <span className="profile-role-pill">{user.role || 'customer'}</span>
              </div>

              <div className="profile-field">
                <label htmlFor="profile-name" className="profile-label">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="profile-input"
                />
              </div>

              <div className="profile-field">
                <label htmlFor="profile-email" className="profile-label">
                  Email (Optional — for receipts)
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="profile-input"
                />
              </div>

              <button type="submit" disabled={isSaving} className="profile-primary-btn">
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Save Profile Details
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="address-toolbar">
                <div>
                  <p className="text-xs text-espresso-700 font-medium">
                    Save your PG, Hostel, or Office drop spot for quick slot checkout.
                  </p>
                  {onCheckCoverage && (
                    <button
                      type="button"
                      onClick={onCheckCoverage}
                      className="text-[11px] font-bold text-terracotta-600 hover:text-terracotta-500 mt-0.5 cursor-pointer"
                    >
                      Check deliverable pincodes
                    </button>
                  )}
                </div>
                {!showAddrForm && (
                  <button
                    type="button"
                    onClick={openNewAddressForm}
                    className="address-add-btn shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Address
                  </button>
                )}
              </div>

              {showAddrForm && (
                <form onSubmit={handleSaveAddress} className="address-form-card">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-espresso-900">
                      {editingId ? 'Edit Delivery Address' : 'New PG / Delivery Address'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddrForm(false)}
                      className="text-xs font-semibold text-espresso-700 hover:text-espresso-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="address-label-chips">
                    {ADDRESS_LABELS.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        data-selected={addrForm.label === lbl}
                        onClick={() => setAddrForm((f) => ({ ...f, label: lbl }))}
                        className="address-chip"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="profile-field">
                    <label htmlFor="addr-landmark" className="profile-label">
                      PG / Hostel / Building Name
                    </label>
                    <input
                      id="addr-landmark"
                      type="text"
                      value={addrForm.landmark_or_pg}
                      onChange={(e) =>
                        setAddrForm((f) => ({ ...f, landmark_or_pg: e.target.value }))
                      }
                      placeholder="e.g., Sri Sai PG for Men"
                      className="profile-input"
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="addr-line" className="profile-label">
                      Room / Floor / Street Address
                    </label>
                    <input
                      id="addr-line"
                      type="text"
                      value={addrForm.address_line}
                      onChange={(e) =>
                        setAddrForm((f) => ({ ...f, address_line: e.target.value }))
                      }
                      placeholder="e.g., Room 204, 3rd Line, Benz Circle"
                      className="profile-input"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 items-end">
                    <div className="profile-field">
                      <label htmlFor="addr-pin" className="profile-label">
                        Pincode
                      </label>
                      <input
                        id="addr-pin"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={addrForm.pincode}
                        onChange={(e) =>
                          setAddrForm((f) => ({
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
                        checked={addrForm.is_default}
                        onChange={(e) =>
                          setAddrForm((f) => ({ ...f, is_default: e.target.checked }))
                        }
                        className="accent-terracotta-500 w-4 h-4"
                      />
                      Default address
                    </label>
                  </div>

                  <button type="submit" disabled={isSaving} className="profile-primary-btn">
                    {isSaving ? 'Saving Address...' : editingId ? 'Update Address' : 'Save Address'}
                  </button>
                </form>
              )}

              {addresses.length === 0 && !showAddrForm ? (
                <div className="py-10 text-center rounded-2xl border border-dashed border-cream-200 bg-white/60">
                  <MapPin className="w-6 h-6 text-terracotta-500 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-espresso-900">No saved addresses yet</p>
                  <p className="text-xs text-espresso-700 mt-1">
                    Add your PG, Hostel, or Office for fast checkout.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      data-default={Boolean(addr.is_default)}
                      className="address-card"
                    >
                      <div className="address-card-head">
                        <div className="address-badge-row">
                          <span className="address-label-pill">{addr.label || 'PG/Hostel'}</span>
                          {addr.is_default && (
                            <span className="address-default-pill">Default Drop</span>
                          )}
                          <span className="text-xs font-semibold text-espresso-700">
                            PIN {addr.pincode}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          aria-label="Delete address"
                          className="address-delete-btn"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {addr.landmark_or_pg && (
                        <p className="text-xs font-bold text-terracotta-600">
                          {addr.landmark_or_pg}
                        </p>
                      )}
                      <p className="text-sm text-espresso-900 leading-snug">{addr.address_line}</p>

                      <div className="address-actions">
                        <button
                          type="button"
                          onClick={() => openEditAddressForm(addr)}
                          className="address-action-link inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        {!addr.is_default && (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(addr)}
                            className="address-action-link"
                          >
                            • Set as Default
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Sign Out */}
        <div className="profile-footer">
          <button
            type="button"
            onClick={() => {
              onLogout();
              onClose();
            }}
            className="profile-logout-btn"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
          <button type="button" onClick={onClose} className="profile-secondary-btn">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
