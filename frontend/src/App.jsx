/**
 * src/App.jsx
 * ----------------------------------------------------
 * HomeFood Main Application Layout
 * Combines Navbar, 192-Frame ScrollStory, Live Bowl MenuShowcase,
 * and Slide-Over Cart Preview Drawer.
 */

import { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import Navbar from './components/Navbar';
import ScrollStory from './components/ScrollStory';
import MenuShowcase from './components/MenuShowcase';
import FullMenuSection from './components/FullMenuSection';
import AuthModal from './components/AuthModal';
import ProfileModal from './components/ProfileModal';
import ServiceAreaModal from './components/ServiceAreaModal';
import CheckoutModal from './components/CheckoutModal';
import OrdersModal from './components/OrdersModal';
import SubscriptionsSection from './components/SubscriptionsSection';
import MySubscriptionsModal from './components/MySubscriptionsModal';
import AdminPanel from './components/AdminPanel';
import { useAuth } from './hooks/useAuth';
import { FALLBACK_PLANS } from './data/fallbackServiceData';
import {
  fetchAddresses,
  fetchDeliverySlots,
  fetchServiceAreas,
  fetchSubscriptionPlans,
  fetchTodayMenu,
} from './services/api';
import {
  FALLBACK_AREAS,
  FALLBACK_SLOTS,
  formatTime12h,
  getTodayIsoDate,
  getTomorrowIsoDate,
  isSlotCutoffPassed,
  pickInitialSchedule,
} from './data/fallbackServiceData';
import './styles/cartDrawer.css';

export default function App() {
  const { token, user, isAuthenticated, loginSuccess, updateUser, logout } = useAuth();
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isSubsOpen, setIsSubsOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [menuRefreshKey, setMenuRefreshKey] = useState(0);
  const [menuItems, setMenuItems] = useState([]);
  const [tableSpecialIds, setTableSpecialIds] = useState([]);
  const [menuSource, setMenuSource] = useState('loading');
  const [subscriptionPlans, setSubscriptionPlans] = useState(FALLBACK_PLANS);
  const [selectedPlanForSub, setSelectedPlanForSub] = useState(null);
  const [pendingPlan, setPendingPlan] = useState(null);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [profileDrawer, setProfileDrawer] = useState({ open: false, tab: 'profile' });

  useEffect(() => {
    let active = true;
    fetchSubscriptionPlans()
      .then((res) => {
        if (active && Array.isArray(res?.plans) && res.plans.length > 0) {
          setSubscriptionPlans(res.plans);
        }
      })
      .catch(() => {
        // Offline fallback remains active
      });
    return () => {
      active = false;
    };
  }, [menuRefreshKey]);

  // Service Areas, Delivery Slots & User Default Address
  const [serviceAreas, setServiceAreas] = useState(FALLBACK_AREAS);
  const [deliverySlots, setDeliverySlots] = useState(FALLBACK_SLOTS);
  const [selectedArea, setSelectedArea] = useState(FALLBACK_AREAS[0]);
  const [userAddresses, setUserAddresses] = useState([]);
  const [deliveryDate, setDeliveryDate] = useState(
    () => pickInitialSchedule(FALLBACK_SLOTS).deliveryDate
  );
  const [selectedSlotId, setSelectedSlotId] = useState(
    () => pickInitialSchedule(FALLBACK_SLOTS).slotId
  );
  const [isAreaModalOpen, setIsAreaModalOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([fetchServiceAreas(), fetchDeliverySlots()]).then(([areaRes, slotRes]) => {
      if (!mounted) return;
      if (areaRes.areas?.length) {
        setServiceAreas(areaRes.areas);
        setSelectedArea((prev) => areaRes.areas.find((a) => a.id === prev?.id) || areaRes.areas[0]);
      }
      if (slotRes.slots?.length) {
        setDeliverySlots(slotRes.slots);
        const initial = pickInitialSchedule(slotRes.slots);
        setDeliveryDate(initial.deliveryDate);
        setSelectedSlotId(initial.slotId);
      }
    });
    return () => {
      mounted = false;
    };
  }, [menuRefreshKey]);

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;
    fetchAddresses(token)
      .then((res) => {
        if (mounted) {
          setUserAddresses(res.addresses || []);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [token]);

  useEffect(() => {
    let mounted = true;
    fetchTodayMenu().then(({ items, tableSpecialIds: specialIds = [], source }) => {
      if (!mounted) return;
      setMenuItems(items);
      setTableSpecialIds(specialIds);
      setMenuSource(source);
    });
    return () => {
      mounted = false;
    };
  }, [menuRefreshKey]);

  const handleDateChange = (nextDate) => {
    setDeliveryDate(nextDate);
    const current = deliverySlots.find((s) => s.id === selectedSlotId);
    if (!current || isSlotCutoffPassed(current, nextDate)) {
      const nextOpen = deliverySlots.find((s) => !isSlotCutoffPassed(s, nextDate));
      setSelectedSlotId(nextOpen ? nextOpen.id : null);
    }
  };

  const handleSelectSlot = (slotId) => {
    const chosen = deliverySlots.find((s) => s.id === slotId);
    if (chosen && isSlotCutoffPassed(chosen, deliveryDate)) {
      setDeliveryDate(getTomorrowIsoDate());
    }
    setSelectedSlotId(slotId);
  };

  const selectedSlot = deliverySlots.find((s) => s.id === selectedSlotId) || null;
  const activeAddresses = isAuthenticated ? userAddresses : [];
  const defaultAddress =
    activeAddresses.find((a) => a.is_default) || activeAddresses[0] || null;
  const matchedAreaForDefault = defaultAddress
    ? serviceAreas.find((a) => a.pincode === defaultAddress.pincode)
    : null;
  const effectiveArea = matchedAreaForDefault || selectedArea;
  const deliveryFee = effectiveArea ? Number(effectiveArea.delivery_fee || 0) : 0;
  const todayIso = getTodayIsoDate();
  const tomorrowIso = getTomorrowIsoDate();
  const hasOpenTodaySlot = deliverySlots.some((s) => !isSlotCutoffPassed(s, todayIso));
  const orderMode = deliveryDate === todayIso ? 'today' : 'later';

  const switchOrderMode = (mode) => {
    if (mode === 'today') {
      if (!hasOpenTodaySlot) return;
      handleDateChange(todayIso);
    } else {
      handleDateChange(deliveryDate === todayIso ? tomorrowIso : deliveryDate);
    }
  };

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

  // Split today's menu cleanly: up to 6 Specials on 3D Oak Table, rest in Full Menu Section
  const explicitSpecials =
    tableSpecialIds.length > 0
      ? tableSpecialIds
          .map((id) => menuItems.find((m) => m.menuItemId === id))
          .filter(Boolean)
          .slice(0, 6)
      : [];
  const tableSpecials =
    explicitSpecials.length > 0 ? explicitSpecials : menuItems.slice(0, 6);
  const specialAvailIds = new Set(tableSpecials.map((s) => s.menuAvailabilityId));
  const remainingMenuItems = menuItems.filter(
    (item) => !specialAvailIds.has(item.menuAvailabilityId)
  );

  return (
    <div className="hf-app-shell">
      <Navbar
        cartCount={cartCount}
        cartTotal={cartTotal}
        onOpenCart={() => setIsCartOpen(true)}
        user={user}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenOrders={() => setIsOrdersOpen(true)}
        onOpenSubscriptions={() => {
          setSelectedPlanForSub(null);
          setIsSubsOpen(true);
        }}
        onOpenProfile={(tab) => setProfileDrawer({ open: true, tab })}
        onOpenAdmin={() => setIsAdminOpen(true)}
        onLogout={logout}
      />

      <main>
        {/* 192-Frame 3D Kitchen Story Hero */}
        <ScrollStory />

        {/* Unified 94-Frame Bowl Descent + Single 3D Table (Max 6 Specials) */}
        <MenuShowcase
          tableItems={tableSpecials}
          remainingCount={remainingMenuItems.length}
          dataSource={menuSource}
          cart={cart}
          onAddToCart={handleAddToCart}
          onUpdateQty={handleUpdateQty}
        />

        {/* Complete Daily Menu Section (All Remaining & Everyday Bowls) */}
        <FullMenuSection
          allItems={menuItems}
          remainingItems={remainingMenuItems}
          specialIds={specialAvailIds}
          dataSource={menuSource}
          cart={cart}
          onAddToCart={handleAddToCart}
          onUpdateQty={handleUpdateQty}
        />

        {/* Step 5: Weekly & Monthly Home Meal Subscription Plans */}
        <SubscriptionsSection
          plans={subscriptionPlans}
          isAuthenticated={isAuthenticated}
          onSelectPlan={(plan) => {
            if (!isAuthenticated) {
              setPendingPlan(plan);
              setIsAuthOpen(true);
            } else {
              setSelectedPlanForSub(plan);
              setIsSubsOpen(true);
            }
          }}
          onOpenMyPlans={() => {
            if (!isAuthenticated) {
              setIsAuthOpen(true);
            } else {
              setSelectedPlanForSub(null);
              setIsSubsOpen(true);
            }
          }}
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
            <div className="cart-body">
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
                <>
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

                  {/* Order for Today vs Schedule for Later */}
                  <div className="cart-timing-wrap">
                    <p className="cart-timing-title">When do you want this delivered?</p>
                    <div className="cart-mode-grid">
                      <button
                        type="button"
                        disabled={!hasOpenTodaySlot}
                        data-active={orderMode === 'today'}
                        onClick={() => switchOrderMode('today')}
                        className="cart-mode-card"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-espresso-900">
                          <Clock className="w-3.5 h-3.5 text-terracotta-500" />
                          Order for Today
                        </div>
                        <p className="text-[11px] text-espresso-700 mt-1">
                          {hasOpenTodaySlot
                            ? 'Fresh in today’s next batch'
                            : 'Today batches closed'}
                        </p>
                      </button>

                      <button
                        type="button"
                        data-active={orderMode === 'later'}
                        onClick={() => switchOrderMode('later')}
                        className="cart-mode-card"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-espresso-900">
                          <Calendar className="w-3.5 h-3.5 text-terracotta-500" />
                          Schedule for Later
                        </div>
                        <p className="text-[11px] text-espresso-700 mt-1">
                          Pick Tomorrow or future date
                        </p>
                      </button>
                    </div>

                    {orderMode === 'later' && (
                      <>
                        <div className="space-y-1">
                          <label htmlFor="cart-schedule-date" className="text-[11px] font-bold text-espresso-700">
                            Choose Delivery Date
                          </label>
                          <input
                            id="cart-schedule-date"
                            type="date"
                            min={tomorrowIso}
                            value={deliveryDate === todayIso ? tomorrowIso : deliveryDate}
                            onChange={(e) => e.target.value && handleDateChange(e.target.value)}
                            className="cart-date-input"
                          />
                        </div>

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
                                onClick={() => handleSelectSlot(slot.id)}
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
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="cart-footer">
                <div className="cart-schedule-box">
                  <div className="flex items-start gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-terracotta-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      {isAuthenticated ? (
                        defaultAddress ? (
                          <>
                            <p className="font-bold text-espresso-900 truncate">
                              {defaultAddress.landmark_or_pg || defaultAddress.label || 'Saved Address'}{' '}
                              ({defaultAddress.pincode})
                            </p>
                            <p className="text-[11px] text-espresso-700 truncate">
                              {defaultAddress.address_line}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-bold text-espresso-900">No saved address yet</p>
                            <p className="text-[11px] text-espresso-700">
                              Add your PG, Hostel, or Home drop address
                            </p>
                          </>
                        )
                      ) : (
                        <>
                          <p className="font-bold text-espresso-900">Sign in for your default address</p>
                          <p className="text-[11px] text-espresso-700">
                            Quick OTP sign-in loads your saved address
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      if (isAuthenticated) {
                        setProfileDrawer({ open: true, tab: 'addresses' });
                      } else {
                        setIsAuthOpen(true);
                      }
                    }}
                    className="text-xs font-bold text-terracotta-600 hover:text-terracotta-500 cursor-pointer shrink-0"
                  >
                    {isAuthenticated ? (defaultAddress ? 'Change' : 'Add') : 'Sign In'}
                  </button>
                </div>

                <div className="space-y-1 text-sm">
                  <div className="flex items-center justify-between text-espresso-700">
                    <span>Items Subtotal</span>
                    <span className="font-semibold">₹{cartTotal}</span>
                  </div>
                  <div className="flex items-center justify-between text-espresso-700">
                    <span>Delivery Drop Fee</span>
                    <span className="font-semibold text-sage-600">
                      {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-base font-semibold pt-1">
                    <span>Estimated Total</span>
                    <span className="font-display text-2xl">₹{cartTotal + deliveryFee}</span>
                  </div>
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
                      setPendingCheckout(true);
                      setIsAuthOpen(true);
                    } else {
                      setIsCheckoutOpen(true);
                    }
                  }}
                  className="cart-checkout-btn"
                >
                  {isAuthenticated
                    ? `Proceed to Checkout • ₹${cartTotal + deliveryFee}`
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
          onClose={() => {
            setIsAuthOpen(false);
            setPendingCheckout(false);
            setPendingPlan(null);
          }}
          onLoginSuccess={(nextToken, nextUser) => {
            loginSuccess(nextToken, nextUser);
            if (pendingCheckout) {
              setPendingCheckout(false);
              setIsCheckoutOpen(true);
            } else if (pendingPlan) {
              setSelectedPlanForSub(pendingPlan);
              setPendingPlan(null);
              setIsSubsOpen(true);
            }
          }}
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
          onAddressesChanged={setUserAddresses}
          onCheckCoverage={() => {
            setProfileDrawer((p) => ({ ...p, open: false }));
            setIsAreaModalOpen(true);
          }}
          onLogout={logout}
        />
      )}

      {/* Delivery Zone Checker & Batch Slot Selection Modal */}
      {isAreaModalOpen && (
        <ServiceAreaModal
          areas={serviceAreas}
          slots={deliverySlots}
          selectedArea={selectedArea}
          deliveryDate={deliveryDate}
          selectedSlotId={selectedSlotId}
          onSelectArea={setSelectedArea}
          onChangeDate={handleDateChange}
          onSelectSlot={handleSelectSlot}
          onClose={() => setIsAreaModalOpen(false)}
        />
      )}

      {/* Step 3: Server Quote, Validation, Order Placement & Payment Modal */}
      {isCheckoutOpen && (
        <CheckoutModal
          token={token}
          cart={cart}
          addresses={activeAddresses}
          deliveryDate={deliveryDate}
          selectedSlot={selectedSlot}
          fallbackDeliveryFee={deliveryFee}
          onManageAddresses={() => {
            setIsCheckoutOpen(false);
            setProfileDrawer({ open: true, tab: 'addresses' });
          }}
          onOrderSuccess={() => setCart([])}
          onViewOrders={() => {
            setIsCheckoutOpen(false);
            setIsOrdersOpen(true);
          }}
          onClose={() => setIsCheckoutOpen(false)}
        />
      )}

      {/* Step 4: Customer Orders History, Live Tracking & Cancellation */}
      {isOrdersOpen && isAuthenticated && (
        <OrdersModal
          token={token}
          menuItems={menuItems}
          onReorderDish={(dish) => {
            handleAddToCart(dish);
            setIsCartOpen(true);
          }}
          onClose={() => setIsOrdersOpen(false)}
        />
      )}

      {/* Step 5: Customer Meal Subscriptions Drawer */}
      {isSubsOpen && isAuthenticated && (
        <MySubscriptionsModal
          token={token}
          initialPlan={selectedPlanForSub}
          addresses={activeAddresses}
          onManageAddresses={() => {
            setIsSubsOpen(false);
            setProfileDrawer({ open: true, tab: 'addresses' });
          }}
          onClearInitialPlan={() => setSelectedPlanForSub(null)}
          onClose={() => {
            setIsSubsOpen(false);
            setSelectedPlanForSub(null);
          }}
        />
      )}

      {/* Admin Task 1: Protected Admin Studio (Overview, Settings & Menu CRUD) */}
      {isAdminOpen && user?.role === 'admin' && (
        <AdminPanel
          token={token}
          user={user}
          onClose={() => setIsAdminOpen(false)}
          onMenuMutated={() => setMenuRefreshKey((k) => k + 1)}
        />
      )}
    </div>
  );
}
