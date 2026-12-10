/**
 * src/components/ProfileModal.jsx
 * ----------------------------------------------------
 * Slide-over Drawer for Customer Profile & Saved PG/Hostel Addresses
 * Wired to GET/PATCH /users/profile and CRUD /users/addresses.
 */

import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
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
import AddressEditorForm from './AddressEditorForm';
import { buildGoogleMapsNavUrl, parseCoord } from '../utils/geoHelpers';
import '../styles/profileModal.css';

export default function ProfileModal({
  initialTab = 'profile',
  autoOpenAddForm = false,
  selectedAddressId = null,
  onSelectAddressForOrder,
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
  const [showAddrForm, setShowAddrForm] = useState(Boolean(autoOpenAddForm));
  const [editingAddr, setEditingAddr] = useState(null);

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
    setEditingAddr(null);
    setShowAddrForm(true);
    setErrorMsg('');
    setOkMsg('');
  };

  const openEditAddressForm = (addr) => {
    setEditingAddr(addr);
    setShowAddrForm(true);
    setErrorMsg('');
    setOkMsg('');
  };

  const handleSaveAddress = async (payload) => {
    setErrorMsg('');
    setOkMsg('');
    setIsSaving(true);
    try {
      let savedAddr = null;
      if (editingAddr) {
        if (payload.is_default) {
          const prevDefault = addresses.find((a) => a.is_default && a.id !== editingAddr.id);
          if (prevDefault) {
            await updateAddress(token, prevDefault.id, { is_default: false });
          }
        }
        const updRes = await updateAddress(token, editingAddr.id, payload);
        savedAddr = updRes?.address || null;
        setOkMsg('Delivery address updated.');
      } else {
        const crtRes = await createAddress(token, payload);
        savedAddr = crtRes?.address || null;
        setOkMsg('Delivery address saved.');
      }

      const fresh = await fetchAddresses(token);
      const nextAddresses = fresh.addresses || [];
      setAddresses(nextAddresses);
      onAddressesChanged?.(nextAddresses);
      setShowAddrForm(false);
      setEditingAddr(null);

      // If opened from Cart to add/switch drop address, auto-select and return cleanly
      if (onSelectAddressForOrder) {
        const chosen = savedAddr || nextAddresses[0];
        if (chosen) {
          onSelectAddressForOrder(chosen);
          return;
        }
      }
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
                    {onSelectAddressForOrder
                      ? 'Pick a saved address below or add a new drop location for your order.'
                      : 'Save your PG, Hostel, or Office drop spot for quick slot checkout.'}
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
                    Add New Address
                  </button>
                )}
              </div>

              {showAddrForm && (
                <AddressEditorForm
                  key={editingAddr ? `edit-${editingAddr.id}` : 'new-addr'}
                  initialAddress={editingAddr}
                  defaultIsDefault={addresses.length === 0}
                  isSaving={isSaving}
                  submitLabel={
                    editingAddr
                      ? 'Update Address'
                      : onSelectAddressForOrder
                        ? 'Save & Deliver Here'
                        : 'Save Address'
                  }
                  onCancel={() => {
                    setShowAddrForm(false);
                    setEditingAddr(null);
                  }}
                  onSave={handleSaveAddress}
                />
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
                          {parseCoord(addr.latitude) !== null &&
                            parseCoord(addr.longitude) !== null && (
                              <a
                                href={buildGoogleMapsNavUrl(addr.latitude, addr.longitude)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-sage-600 hover:underline"
                              >
                                • GPS Pin
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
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
                        <div className="flex items-center gap-2">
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

                        {onSelectAddressForOrder && (
                          <button
                            type="button"
                            data-selected={addr.id === selectedAddressId}
                            onClick={() => onSelectAddressForOrder(addr)}
                            className="address-deliver-btn"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {addr.id === selectedAddressId ? 'Selected — Use This' : 'Deliver Here'}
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
