/**
 * src/components/CartModal.jsx
 * ----------------------------------------------------
 * Centered 2-Column Meal Cart Modal:
 *  - Left Column: Clean scrollable list of dishes with qty controls
 *  - Right Column: Drop Address picker, Delivery Schedule, and Bill Summary
 */

import { useEffect } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatTime12h, isSlotCutoffPassed } from '../data/fallbackServiceData';
import '../styles/cartDrawer.css';

export default function CartModal({
  cart,
  cartCount,
  cartTotal,
  deliveryFee,
  isAuthenticated,
  defaultAddress,
  orderMode,
  hasOpenTodaySlot,
  deliveryDate,
  todayIso,
  tomorrowIso,
  deliverySlots,
  selectedSlotId,
  onUpdateQty,
  onClearCart,
  onSwitchOrderMode,
  onChangeDate,
  onSelectSlot,
  onChangeAddress,
  onProceedToCheckout,
  onClose,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="cart-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Your Meal Cart"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cart-panel">
        {/* Top Modal Header */}
        <div className="cart-header">
          <div className="cart-title-wrap">
            <ShoppingBag className="w-5 h-5 text-terracotta-500" />
            <h3 className="font-display text-xl font-semibold text-espresso-900">
              Your Meal Cart
            </h3>
            {cartCount > 0 && (
              <span className="cart-count-pill">
                {cartCount} {cartCount === 1 ? 'item' : 'items'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            {cart.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="cart-clear-btn"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart"
              className="cart-close-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="cart-body">
          {cart.length === 0 ? (
            <div className="cart-empty">
              <ShoppingBag className="w-10 h-10 text-terracotta-500/45" />
              <p className="font-display text-xl font-semibold text-espresso-900">
                Your cart is empty
              </p>
              <p className="text-sm max-w-sm">
                Add freshly prepared homemade bowls or tiffins from the menu to place an order.
              </p>
            </div>
          ) : (
            <div className="cart-layout-grid">
              {/* LEFT: Spacious Independently Scrollable Items List */}
              <div className="cart-items-col">
                {cart.map((item) => (
                  <div key={item.menuAvailabilityId} className="cart-item-card">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="cart-item-thumb"
                    />

                    <div className="flex-1 min-w-0">
                      <p className="font-display text-base font-semibold text-espresso-900 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-espresso-700 mt-0.5">
                        ₹{item.price} each •{' '}
                        <span className="font-bold text-terracotta-600">
                          ₹{item.price * item.quantity}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="cart-qty-pill">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.menuAvailabilityId, item.quantity - 1)
                          }
                          aria-label={`Decrease ${item.name}`}
                          className="cart-qty-btn"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold text-espresso-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.menuAvailabilityId, item.quantity + 1)
                          }
                          aria-label={`Increase ${item.name}`}
                          className="cart-qty-btn"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.menuAvailabilityId, 0)}
                        aria-label={`Remove ${item.name}`}
                        className="cart-remove-btn"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* RIGHT: Drop Address, Schedule & Bill Summary */}
              <div className="cart-summary-col">
                <div className="cart-summary-card">
                  {/* Drop Address Box */}
                  <div className="cart-schedule-box">
                    <div className="flex items-start gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        {isAuthenticated ? (
                          defaultAddress ? (
                            <>
                              <p className="font-bold text-espresso-900 truncate">
                                {defaultAddress.landmark_or_pg ||
                                  defaultAddress.label ||
                                  'Saved Address'}{' '}
                                ({defaultAddress.pincode})
                              </p>
                              <p className="text-[11px] text-espresso-700 truncate">
                                {defaultAddress.address_line}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="font-bold text-espresso-900">
                                No saved address yet
                              </p>
                              <p className="text-[11px] text-espresso-700">
                                Add your PG, Hostel, or Home drop address
                              </p>
                            </>
                          )
                        ) : (
                          <>
                            <p className="font-bold text-espresso-900">
                              Sign in for your drop address
                            </p>
                            <p className="text-[11px] text-espresso-700">
                              Quick OTP sign-in loads saved locations
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onChangeAddress}
                      className="text-xs font-bold text-terracotta-600 hover:text-terracotta-500 cursor-pointer shrink-0"
                    >
                      {isAuthenticated ? (defaultAddress ? 'Change' : 'Add') : 'Sign In'}
                    </button>
                  </div>

                  {/* Delivery Timing Selector */}
                  <div className="cart-timing-wrap">
                    <p className="cart-timing-title">When do you want this delivered?</p>
                    <div className="cart-mode-grid">
                      <button
                        type="button"
                        disabled={!hasOpenTodaySlot}
                        data-active={orderMode === 'today'}
                        onClick={() => onSwitchOrderMode('today')}
                        className="cart-mode-card"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-espresso-900">
                          <Clock className="w-3.5 h-3.5 text-terracotta-500" />
                          Order for Today
                        </div>
                        <p className="text-[11px] text-espresso-700 mt-0.5">
                          {hasOpenTodaySlot ? 'Today’s next batch' : 'Today batches closed'}
                        </p>
                      </button>

                      <button
                        type="button"
                        data-active={orderMode === 'later'}
                        onClick={() => onSwitchOrderMode('later')}
                        className="cart-mode-card"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-espresso-900">
                          <Calendar className="w-3.5 h-3.5 text-terracotta-500" />
                          Schedule for Later
                        </div>
                        <p className="text-[11px] text-espresso-700 mt-0.5">
                          Tomorrow or future date
                        </p>
                      </button>
                    </div>

                    {orderMode === 'later' && (
                      <div className="space-y-2 pt-1">
                        <input
                          id="cart-schedule-date"
                          type="date"
                          min={tomorrowIso}
                          value={deliveryDate === todayIso ? tomorrowIso : deliveryDate}
                          onChange={(e) =>
                            e.target.value && onChangeDate(e.target.value)
                          }
                          className="cart-date-input"
                        />

                        <div className="cart-slot-grid">
                          {deliverySlots.map((slot) => {
                            const closed = isSlotCutoffPassed(slot, deliveryDate);
                            const isSelected = slot.id === selectedSlotId && !closed;
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                disabled={closed}
                                data-selected={isSelected}
                                onClick={() => onSelectSlot(slot.id)}
                                className="cart-slot-chip"
                              >
                                <span className="text-xs font-bold capitalize block">
                                  {slot.slot_type}
                                </span>
                                <span className="text-[10px] opacity-80 block mt-0.5">
                                  {closed ? 'Closed' : formatTime12h(slot.start_time)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Clean Bill Summary */}
                  <div className="cart-bill-box">
                    <div className="flex items-center justify-between text-espresso-700">
                      <span>Items Subtotal ({cartCount})</span>
                      <span className="font-semibold">₹{cartTotal}</span>
                    </div>
                    <div className="flex items-center justify-between text-espresso-700">
                      <span>Delivery Drop Fee</span>
                      <span className="font-semibold text-sage-600">
                        {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-base font-semibold pt-2 border-t border-cream-200/80">
                      <span>Estimated Total</span>
                      <span className="font-display text-2xl text-espresso-900">
                        ₹{cartTotal + deliveryFee}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onProceedToCheckout}
                    className="cart-checkout-btn"
                  >
                    {isAuthenticated
                      ? `Proceed to Checkout • ₹${cartTotal + deliveryFee}`
                      : 'Sign In with OTP to Checkout'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
