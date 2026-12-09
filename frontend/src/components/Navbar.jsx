/**
 * src/components/Navbar.jsx
 * ----------------------------------------------------
 * Sticky translucent navigation bar with Account Menu & Cart summary pill.
 */

import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  LogOut,
  MapPin,
  Package,
  Repeat,
  Shield,
  ShoppingBag,
  User,
} from 'lucide-react';
import '../styles/navbar.css';

export default function Navbar({
  cartCount,
  cartTotal,
  onOpenCart,
  user,
  onOpenAuth,
  onOpenOrders,
  onOpenSubscriptions,
  onOpenProfile,
  onOpenAdmin,
  onLogout,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const displayName = user?.name?.trim() || (user?.phone ? `+91 ${user.phone.slice(-4)}` : 'Account');
  const initialLetter = (user?.name || user?.phone || 'U').charAt(0).toUpperCase();

  return (
    <header className="hf-header">
      <div className="hf-header-inner">
        {/* Brand Identity */}
        <a href="#story" className="hf-brand">
          <img
            src="/logo-crest.png"
            alt="Rama Kutumba Ruchulu Logo"
            className="hf-brand-logo"
          />
          <div className="leading-tight">
            <span className="hf-brand-name">Rama Kutumba Ruchulu</span>
            <span className="hf-brand-sub">రామ కుటుంబ రుచులు • ఇంటి వంట, ఇంటి ప్రేమ</span>
          </div>
        </a>

        {/* Navigation Links */}
        <nav className="hf-nav">
          <a href="#story" className="hf-nav-link">
            Our Kitchen
          </a>
          <a href="#full-menu" className="hf-nav-link">
            Menu
          </a>
          <a href="#plans" className="hf-nav-link">
            Meal Plans
          </a>
          <span className="hf-status-pill">
            <span className="hf-status-dot" />
            Pre-Order Open
          </span>
        </nav>

        {/* Right Actions: Admin + Account + Cart Pill */}
        <div className="hf-header-actions">
          {user?.role === 'admin' && (
            <button type="button" onClick={onOpenAdmin} className="hf-admin-btn">
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Admin Studio</span>
            </button>
          )}
          {user ? (
            <div className="hf-account-wrap" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="hf-account-btn"
              >
                <span className="hf-account-avatar">{initialLetter}</span>
                <span className="hidden sm:inline max-w-[110px] truncate">{displayName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-espresso-700" />
              </button>

              {menuOpen && (
                <div className="hf-account-menu" role="menu">
                  <div className="hf-account-meta">
                    <p className="text-xs font-bold text-espresso-900 truncate">
                      {user.name || 'Rama Kutumba Ruchulu Guest'}
                    </p>
                    <p className="text-[11px] text-espresso-700">+91 {user.phone}</p>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenOrders();
                    }}
                    className="hf-account-item"
                  >
                    <Package className="w-3.5 h-3.5 text-terracotta-500" />
                    My Orders &amp; Tracking
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenSubscriptions();
                    }}
                    className="hf-account-item"
                  >
                    <Repeat className="w-3.5 h-3.5 text-terracotta-500" />
                    My Meal Plans
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenProfile('profile');
                    }}
                    className="hf-account-item"
                  >
                    <User className="w-3.5 h-3.5 text-terracotta-500" />
                    My Profile
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenProfile('addresses');
                    }}
                    className="hf-account-item"
                  >
                    <MapPin className="w-3.5 h-3.5 text-terracotta-500" />
                    Saved PG / Addresses
                  </button>

                  {user.role === 'admin' && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAdmin();
                      }}
                      className="hf-account-item"
                    >
                      <Shield className="w-3.5 h-3.5 text-terracotta-500" />
                      Admin Studio
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="hf-account-logout"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button type="button" onClick={onOpenAuth} className="hf-signin-btn">
              <User className="w-4 h-4 text-terracotta-500" />
              <span>Sign In</span>
            </button>
          )}

          <button type="button" onClick={onOpenCart} className="hf-cart-trigger">
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="hf-cart-badge">
                {cartCount} • ₹{cartTotal}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
