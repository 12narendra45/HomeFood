/**
 * src/App.jsx
 * ----------------------------------------------------
 * HomeFood Main Application Layout
 * Combines Navbar, 192-Frame ScrollStory, Live Bowl MenuShowcase,
 * and Slide-Over Cart Preview Drawer.
 */

import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import Navbar from './components/Navbar';
import ScrollStory from './components/ScrollStory';
import MenuShowcase from './components/MenuShowcase';
import AuthModal from './components/AuthModal';
import ProfileModal from './components/ProfileModal';
import { useAuth } from './hooks/useAuth';
import './styles/cartDrawer.css';

export default function App() {
  const { token, user, isAuthenticated, loginSuccess, updateUser, logout } = useAuth();
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [profileDrawer, setProfileDrawer] = useState({ open: false, tab: 'profile' });

  const handleAddToCart = (dish) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.menuAvailabilityId === dish.menuAvailabilityId);
      if (existing) {
        return prev.map((i) =>
          i.menuAvailabilityId === dish.menuAvailabilityId
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [...prev, { ...dish, quantity: 1 }];
    });
  };

  const handleUpdateQty = (menuAvailabilityId, nextQty) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.menuAvailabilityId !== menuAvailabilityId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.menuAvailabilityId === menuAvailabilityId ? { ...i, quantity: nextQty } : i
      )
    );
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="hf-app-shell">
      <Navbar
        cartCount={cartCount}
        cartTotal={cartTotal}
        onOpenCart={() => setIsCartOpen(true)}
        user={user}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenProfile={(tab) => setProfileDrawer({ open: true, tab })}
        onLogout={logout}
      />

      <main>
        {/* 192-Frame 3D Kitchen Story Hero */}
        <ScrollStory />

        {/* Unified 94-Frame Bowl Descent + Interactive Round Table Menu */}
        <MenuShowcase
          cart={cart}
          onAddToCart={handleAddToCart}
          onUpdateQty={handleUpdateQty}
        />
      </main>

      {/* Clean Minimal Footer */}
      <footer className="hf-footer">
        <img
          src="/logo-brand.png"
          alt="Rama Kutumba Ruchulu"
          className="hf-footer-logo"
        />
        <p className="hf-footer-title">
          Rama Kutumba Ruchulu • రామ కుటుంబ రుచులు
        </p>
        <p className="text-terracotta-600 font-semibold text-xs mb-1">ఇంటి వంట, ఇంటి ప్రేమ</p>
        <p>Freshly cooked after pre-order • Zero food wastage • Hygienic PG &amp; Office drops</p>
      </footer>

      {/* Slide-Over Cart Drawer */}
      {isCartOpen && (
        <div className="cart-backdrop">
          <div className="cart-panel">
            <div>
              <div className="cart-header">
                <div className="cart-title-wrap">
                  <ShoppingBag className="w-5 h-5 text-terracotta-500" />
                  <h3 className="font-display text-xl font-semibold">Your Meal Cart</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(false)}
                  aria-label="Close cart"
                  className="cart-close-btn"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="cart-empty">
                  <p className="font-medium mb-2">Your cart is empty</p>
                  <p className="text-sm">Select a warm homemade bowl from Today&apos;s Menu.</p>
                </div>
              ) : (
                <ul className="cart-list">
                  {cart.map((item) => (
                    <li key={item.menuAvailabilityId} className="cart-item-row">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="cart-item-thumb"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-espresso-900 truncate">{item.name}</p>
                        <p className="text-sm text-terracotta-600 font-semibold">
                          ₹{item.price} × {item.quantity} = ₹{item.price * item.quantity}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateQty(item.menuAvailabilityId, item.quantity - 1)
                          }
                          aria-label="Decrease item"
                          className="cart-qty-btn"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateQty(item.menuAvailabilityId, item.quantity + 1)
                          }
                          aria-label="Increase item"
                          className="cart-qty-btn"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(item.menuAvailabilityId, 0)}
                          aria-label="Remove item"
                          className="cart-remove-btn"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cart.length > 0 && (
              <div className="cart-footer">
                <div className="flex items-center justify-between text-base font-semibold">
                  <span>Estimated Subtotal</span>
                  <span className="font-display text-2xl">₹{cartTotal}</span>
                </div>
                <p className="text-xs text-espresso-700">
                  Final quote &amp; slot cut-off verification will run on checkout via{' '}
                  <code>/checkout/quote</code>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsCartOpen(false);
                    if (!isAuthenticated) {
                      setIsAuthOpen(true);
                    } else {
                      setProfileDrawer({ open: true, tab: 'addresses' });
                    }
                  }}
                  className="cart-checkout-btn"
                >
                  {isAuthenticated
                    ? 'Select Drop Address (Checkout Next Step)'
                    : 'Sign In with OTP to Checkout'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lively Kitchen OTP Login / Registration Modal */}
      {isAuthOpen && (
        <AuthModal
          isOpen={isAuthOpen}
          onClose={() => setIsAuthOpen(false)}
          onLoginSuccess={loginSuccess}
        />
      )}

      {/* Customer Profile & Saved PG/Hostel Addresses Drawer */}
      {profileDrawer.open && (
        <ProfileModal
          initialTab={profileDrawer.tab}
          token={token}
          user={user}
          onClose={() => setProfileDrawer((p) => ({ ...p, open: false }))}
          onUpdateUser={updateUser}
          onLogout={logout}
        />
      )}
    </div>
  );
}
