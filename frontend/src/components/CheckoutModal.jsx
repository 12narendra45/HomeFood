/**
 * src/components/CheckoutModal.jsx
 * ----------------------------------------------------
 * Step 3 Checkout Flow:
 * 1. Delivery Address & Timing confirmation
 * 2. Live Server Quote (POST /checkout/quote) & Validation (POST /checkout/validate)
 * 3. Order Placement (POST /orders) & Payment Lifecycle (POST /payments/create-order & /verify)
 */

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Calendar,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  createAddress,
  createPaymentOrder,
  fetchAddresses,
  getCheckoutQuote,
  placeOrder,
  validateCheckout,
  verifyPayment,
} from '../services/api';
import AddressEditorForm from './AddressEditorForm';
import { formatTime12h, getTodayIsoDate, getTomorrowIsoDate } from '../data/fallbackServiceData';
import '../styles/checkoutModal.css';

const PAYMENT_OPTIONS = [
  { id: 'cod', label: 'Cash on Delivery', sub: 'Pay on drop', Icon: Banknote },
  { id: 'upi', label: 'UPI Instant', sub: 'GPay / PhonePe', Icon: Smartphone },
  { id: 'online', label: 'Online Card / Net', sub: 'Instant confirm', Icon: CreditCard },
];

export default function CheckoutModal({
  token,
  cart,
  addresses,
  initialAddressId = null,
  deliveryDate,
  selectedSlot,
  fallbackDeliveryFee,
  onAddressesChanged,
  onOrderSuccess,
  onViewOrders,
  onClose,
}) {
  const defaultAddr =
    addresses.find((a) => a.id === initialAddressId) ||
    addresses.find((a) => a.is_default) ||
    addresses[0] ||
    null;
  const [selectedAddressId, setSelectedAddressId] = useState(defaultAddr?.id || null);
  const [isAddingAddress, setIsAddingAddress] = useState(addresses.length === 0);
  const [showAllAddresses, setShowAllAddresses] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [skipGateway, setSkipGateway] = useState(true);
  const [notes, setNotes] = useState('');

  // Server Quote & Validation state
  const [quote, setQuote] = useState(null);
  const [validationErrors, setValidationErrors] = useState([]);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [serverOfflineMsg, setServerOfflineMsg] = useState('');

  // Order & Payment Flow stages: 'review' | 'gateway' | 'confirmed'
  const [stage, setStage] = useState('review');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [pendingPayment, setPendingPayment] = useState(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSubmitting, onClose]);

  useEffect(() => {
    if (cart.length === 0 || stage !== 'review') return undefined;
    let mounted = true;

    const payload = {
      addressId: selectedAddressId,
      deliveryDate,
      slotId: selectedSlot?.id || null,
      items: cart.map((c) => ({
        menuAvailabilityId: c.menuAvailabilityId,
        quantity: c.quantity,
      })),
    };

    const runChecks = async () => {
      setIsLoadingQuote(true);
      setServerOfflineMsg('');
      setValidationErrors([]);
      try {
        const quoteRes = await getCheckoutQuote(payload);
        if (mounted && quoteRes.quote) {
          setQuote(quoteRes.quote);
        }
        try {
          await validateCheckout(payload);
          if (mounted) setValidationErrors([]);
        } catch (valErr) {
          if (mounted) {
            setValidationErrors(
              valErr.errors?.length ? valErr.errors : [valErr.message]
            );
          }
        }
      } catch (err) {
        if (mounted) {
          setQuote(null);
          setServerOfflineMsg(err.message);
        }
      } finally {
        if (mounted) setIsLoadingQuote(false);
      }
    };

    runChecks();
    return () => {
      mounted = false;
    };
  }, [cart, selectedAddressId, deliveryDate, selectedSlot, stage]);

  const activeAddress =
    addresses.find((a) => a.id === selectedAddressId) || defaultAddr || null;

  // Only surface the default drop + one more saved address in checkout.
  // The rest stay behind a "show all" toggle so the review step stays calm.
  const sortedAddresses = [...addresses].sort(
    (a, b) => Number(Boolean(b.is_default)) - Number(Boolean(a.is_default))
  );
  const primaryAddress = sortedAddresses[0] || null;
  const visibleAddresses = (() => {
    if (showAllAddresses) return sortedAddresses;
    const picked = [];
    const push = (addr) => {
      if (addr && !picked.some((p) => p.id === addr.id)) picked.push(addr);
    };
    push(primaryAddress);
    push(sortedAddresses.find((a) => a.id !== primaryAddress?.id));
    push(sortedAddresses.find((a) => a.id === selectedAddressId));
    return picked;
  })();

  const clientSubtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const displaySubtotal = quote ? quote.itemTotal : clientSubtotal;
  const displayDeliveryFee = quote ? quote.deliveryFee : fallbackDeliveryFee;
  const displayTotal = quote ? quote.finalAmount : clientSubtotal + fallbackDeliveryFee;

  const todayIso = getTodayIsoDate();
  const tomorrowIso = getTomorrowIsoDate();
  const timingLabel =
    deliveryDate === todayIso
      ? 'Order for Today (Next kitchen batch)'
      : `${deliveryDate === tomorrowIso ? 'Tomorrow' : deliveryDate} • ${selectedSlot
        ? `${selectedSlot.slot_type} (${formatTime12h(selectedSlot.start_time)})`
        : 'Scheduled Batch'
      }`;

  const handlePlaceOrder = async () => {
    setSubmitError('');
    if (!activeAddress) {
      setSubmitError('Please add or select a delivery address before placing your order.');
      return;
    }
    if (!selectedSlot && !skipGateway) {
      setSubmitError('No open delivery slot available for this day. Please schedule for later.');
      return;
    }

    setIsSubmitting(true);
    try {
      const orderRes = await placeOrder(token, {
        addressId: activeAddress.id,
        deliveryAddressText: activeAddress.address_line,
        landmarkOrPg: activeAddress.landmark_or_pg,
        deliveryDate,
        slotId: selectedSlot?.id || null,
        slotName: selectedSlot?.name || 'Next Kitchen Batch',
        paymentMethod,
        markAsPaid: skipGateway,
        notes: notes.trim(),
        items: cart.map((c) => ({
          menuAvailabilityId: c.menuAvailabilityId,
          quantity: c.quantity,
        })),
      });

      const createdOrder = orderRes.order;
      setConfirmedOrder(createdOrder);

      if (skipGateway) {
        setStage('confirmed');
        onOrderSuccess(createdOrder);
        return;
      }

      // Initialize payment record via /payments/create-order when gateway is enabled
      const payRes = await createPaymentOrder(token, {
        orderId: createdOrder.id,
        method: paymentMethod,
      });

      if (paymentMethod === 'cod') {
        setStage('confirmed');
        onOrderSuccess(createdOrder);
      } else {
        setPendingPayment(payRes.payment);
        setStage('gateway');
      }
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveInlineAddress = async (payload) => {
    setSubmitError('');
    setIsSavingAddress(true);
    try {
      const createdRes = await createAddress(token, payload);
      const fresh = await fetchAddresses(token);
      const nextAddresses = fresh.addresses || [];
      onAddressesChanged?.(nextAddresses);

      const createdId = createdRes?.address?.id || nextAddresses[0]?.id || null;
      if (createdId) {
        setSelectedAddressId(createdId);
      }
      setIsAddingAddress(false);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleConfirmGatewayPayment = async () => {
    if (!pendingPayment) return;
    setSubmitError('');
    setIsSubmitting(true);
    try {
      await verifyPayment(token, {
        paymentId: pendingPayment.id,
        gatewayPaymentId: `pay_rkr_${Date.now()}`,
        gatewaySignature: 'verified_client_signature',
      });
      setConfirmedOrder((prev) =>
        prev ? { ...prev, payment_status: 'paid', order_status: 'confirmed' } : prev
      );
      setStage('confirmed');
      onOrderSuccess(confirmedOrder);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="checkout-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        className="checkout-card"
        data-wide={stage === 'review' && isAddingAddress}
      >
        <div className="checkout-header">
          <div>
            <h2 id="checkout-modal-title" className="font-display text-xl font-semibold text-espresso-900">
              {stage === 'confirmed'
                ? 'Order Confirmed'
                : stage === 'gateway'
                  ? 'Complete Payment'
                  : isAddingAddress
                    ? 'Pin & Add Delivery Address'
                    : 'Review & Place Order'}
            </h2>
            <p className="text-xs text-espresso-700 mt-0.5 capitalize">
              {isAddingAddress && stage === 'review'
                ? 'Drag map or tap Use Current Location, then save to place your order'
                : timingLabel}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting || isSavingAddress}
            onClick={onClose}
            aria-label="Close checkout"
            className="checkout-close-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="checkout-body">
          {stage === 'review' && isAddingAddress ? (
            <div className="space-y-4">
              {addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsAddingAddress(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso-700 hover:text-terracotta-600 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to saved addresses
                </button>
              )}

              {submitError && <div className="checkout-error-box">{submitError}</div>}

              <AddressEditorForm
                defaultIsDefault={addresses.length === 0}
                isSaving={isSavingAddress}
                submitLabel="Save Address & Continue Order"
                onCancel={addresses.length > 0 ? () => setIsAddingAddress(false) : undefined}
                onSave={handleSaveInlineAddress}
              />
            </div>
          ) : stage === 'confirmed' && confirmedOrder ? (
            <div className="checkout-success-box">
              <div className="checkout-success-icon">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <span className="checkout-order-pill">
                  Order #{confirmedOrder.order_number}
                </span>
                <h3 className="font-display text-2xl font-semibold text-espresso-900 mt-3">
                  Your home-cooked meal is booked!
                </h3>
                <p className="text-sm text-espresso-700 mt-1">
                  Fresh cooking begins in this batch—status is{' '}
                  <strong className="capitalize">{confirmedOrder.order_status}</strong> (
                  {confirmedOrder.payment_status === 'paid'
                    ? 'Payment Done'
                    : confirmedOrder.payment_method === 'cod'
                      ? 'Pay on delivery'
                      : `Payment ${confirmedOrder.payment_status}`}
                  ).
                </p>
              </div>

              <div className="text-left p-4 rounded-2xl bg-cream-50 border border-cream-200 space-y-2 text-xs">
                <p className="font-bold text-espresso-900">
                  Deliver to: {confirmedOrder.landmark_or_pg || 'Drop Address'}
                </p>
                <p className="text-espresso-700">{confirmedOrder.delivery_address_text}</p>
                <p className="text-espresso-700">
                  Schedule: <strong>{confirmedOrder.delivery_date}</strong> •{' '}
                  {confirmedOrder.slot_name}
                </p>
                <p className="text-sm font-bold text-terracotta-600 pt-1">
                  Total: ₹{confirmedOrder.total_amount}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {onViewOrders && (
                  <button
                    type="button"
                    onClick={onViewOrders}
                    className="checkout-submit-btn"
                  >
                    Track My Order
                  </button>
                )}
                <button type="button" onClick={onClose} className="checkout-link-btn px-4 py-2">
                  Done
                </button>
              </div>
            </div>
          ) : stage === 'gateway' && pendingPayment ? (
            <div className="checkout-gateway-box">
              <div className="checkout-order-pill">
                Order #{confirmedOrder?.order_number} • {pendingPayment.method.toUpperCase()}
              </div>
              <h3 className="font-display text-2xl font-semibold text-espresso-900">
                Pay ₹{pendingPayment.amount}
              </h3>
              <p className="text-xs text-espresso-700 max-w-sm mx-auto">
                Gateway Order ID: <code>{pendingPayment.gateway_order_id}</code>. Confirm below
                to complete payment verification and lock your kitchen batch.
              </p>

              {submitError && (
                <div className="checkout-error-box text-left">{submitError}</div>
              )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmGatewayPayment}
                className="checkout-submit-btn mx-auto"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying Payment...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Confirm &amp; Pay ₹{pendingPayment.amount}
                  </>
                )}
              </button>
            </div>
          ) : (
            <>
              {/* 1. Saved Drop Address */}
              <div className="checkout-section">
                <div className="checkout-section-head">
                  <span className="checkout-section-label">
                    <MapPin className="w-3.5 h-3.5 text-terracotta-500" />
                    Drop Address
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAddingAddress(true)}
                    className="checkout-link-btn"
                  >
                    + Add New Address
                  </button>
                </div>

                {addresses.length === 0 ? (
                  <p className="text-xs text-espresso-700">
                    No saved PG, Hostel, or Home address found. Click{' '}
                    <strong>+ Add Address</strong> to save where we should drop your meal.
                  </p>
                ) : (
                  <div className="checkout-addr-list">
                    {visibleAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        data-selected={addr.id === activeAddress?.id}
                        onClick={() => setSelectedAddressId(addr.id)}
                        className="checkout-addr-option"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-espresso-900">
                            {addr.landmark_or_pg || addr.label} (PIN {addr.pincode})
                          </p>
                          <p className="text-xs text-espresso-700 truncate">
                            {addr.address_line}
                          </p>
                        </div>
                        {addr.is_default && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sage-600/15 text-sage-600 shrink-0">
                            Default
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {addresses.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowAllAddresses((v) => !v)}
                    className="checkout-link-btn mt-1"
                  >
                    {showAllAddresses
                      ? 'Show fewer addresses'
                      : `Show all saved addresses (${addresses.length})`}
                  </button>
                )}
              </div>

              {/* 2. Delivery Schedule & Kitchen Instructions */}
              <div className="checkout-section">
                <div className="checkout-section-head">
                  <span className="checkout-section-label">
                    <Calendar className="w-3.5 h-3.5 text-terracotta-500" />
                    Delivery Schedule &amp; Cooking Note
                  </span>
                </div>
                <p className="text-xs font-semibold text-espresso-900 capitalize">
                  {timingLabel}
                </p>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional note for kitchen or delivery (e.g., less spicy, call at gate)"
                  className="checkout-note-input"
                />
              </div>

              {/* 3. Payment Method */}
              <div className="checkout-section">
                <span className="checkout-section-label">Payment Method</span>
                <div className="checkout-pay-grid">
                  {PAYMENT_OPTIONS.map(({ id, label, sub, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      data-selected={paymentMethod === id}
                      onClick={() => setPaymentMethod(id)}
                      className="checkout-pay-card"
                    >
                      <Icon className="w-4 h-4 mb-1.5 text-terracotta-500" />
                      <p className="text-xs font-bold block">{label}</p>
                      <p className="text-[10px] opacity-75 block">{sub}</p>
                    </button>
                  ))}
                </div>
                <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-espresso-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipGateway}
                    onChange={(e) => setSkipGateway(e.target.checked)}
                    className="accent-sage-600 w-4 h-4"
                  />
                  Direct Test Checkout (Skip payment gateway &amp; mark payment as Done)
                </label>
              </div>

              {/* 4. Server-Verified Quote Breakdown & Validation Alerts */}
              <div className="checkout-section">
                <div className="checkout-section-head">
                  <span className="checkout-section-label">Order Summary</span>
                  {isLoadingQuote && (
                    <span className="text-[11px] text-espresso-700 inline-flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin text-terracotta-500" />
                      Verifying quote...
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {(quote?.items || cart).map((item) => (
                    <div
                      key={item.menuAvailabilityId}
                      className="checkout-quote-row"
                    >
                      <span>
                        {item.foodName || item.name} × {item.quantity}
                      </span>
                      <span className="font-semibold">
                        ₹{item.subtotal ?? item.price * item.quantity}
                      </span>
                    </div>
                  ))}
                  <div className="checkout-quote-row pt-1.5 border-t border-cream-200/70">
                    <span>Items Subtotal</span>
                    <span className="font-semibold">₹{displaySubtotal}</span>
                  </div>
                  <div className="checkout-quote-row">
                    <span>Delivery Drop Fee</span>
                    <span className="font-semibold text-sage-600">
                      {displayDeliveryFee === 0 ? 'FREE' : `₹${displayDeliveryFee}`}
                    </span>
                  </div>
                  <div className="checkout-quote-total">
                    <span>Total Payable</span>
                    <span className="font-display text-2xl">₹{displayTotal}</span>
                  </div>
                </div>
              </div>

              {validationErrors.length > 0 && (
                <div className="checkout-error-box">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Please review before placing order:
                  </p>
                  {validationErrors.map((msg, idx) => (
                    <p key={idx}>• {msg}</p>
                  ))}
                </div>
              )}

              {serverOfflineMsg && (
                <div className="checkout-error-box">{serverOfflineMsg}</div>
              )}

              {submitError && <div className="checkout-error-box">{submitError}</div>}
            </>
          )}
        </div>

        {stage === 'review' && !isAddingAddress && (
          <div className="checkout-footer">
            <div>
              <span className="text-[11px] text-espresso-700 block">Payable Amount</span>
              <span className="font-display text-2xl font-bold text-espresso-900">
                ₹{displayTotal}
              </span>
            </div>
            <button
              type="button"
              disabled={
                isSubmitting ||
                isLoadingQuote ||
                !activeAddress ||
                (!skipGateway && validationErrors.length > 0) ||
                Boolean(serverOfflineMsg)
              }
              onClick={handlePlaceOrder}
              className="checkout-submit-btn"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Placing Order...
                </>
              ) : skipGateway ? (
                `Place Order (Payment Done) • ₹${displayTotal}`
              ) : paymentMethod === 'cod' ? (
                `Place Order • ₹${displayTotal}`
              ) : (
                `Continue to Pay • ₹${displayTotal}`
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
