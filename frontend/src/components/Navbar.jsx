/**
 * src/components/Navbar.jsx
 * ----------------------------------------------------
 * Sticky translucent navigation bar with cart summary pill.
 */

import { ShoppingBag, UtensilsCrossed } from 'lucide-react';
import '../styles/navbar.css';

export default function Navbar({ cartCount, cartTotal, onOpenCart }) {
  return (
    <header className="hf-header">
      <div className="hf-header-inner">
        {/* Brand Identity */}
        <a href="#story" className="hf-brand">
          <span className="hf-brand-badge">
            <UtensilsCrossed className="w-4 h-4" />
          </span>
          <div className="leading-tight">
            <span className="hf-brand-name">HomeFood</span>
            <span className="hf-brand-sub">Vijayawada Kitchen</span>
          </div>
        </a>

        {/* Navigation Links */}
        <nav className="hf-nav">
          <a href="#story" className="hf-nav-link">
            Our Kitchen
          </a>
          <a href="#menu" className="hf-nav-link">
            Today&apos;s Menu
          </a>
          <span className="hf-status-pill">
            <span className="hf-status-dot" />
            Pre-Order Open
          </span>
        </nav>

        {/* Cart Trigger Pill */}
        <button
          type="button"
          onClick={onOpenCart}
          className="hf-cart-trigger"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Cart</span>
          {cartCount > 0 && (
            <span className="hf-cart-badge">
              {cartCount} • ₹{cartTotal}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

