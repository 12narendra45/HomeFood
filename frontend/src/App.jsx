/**
 * src/App.jsx
 * ----------------------------------------------------
 * HomeFood Main Application Layout
 * Combines Navbar, 192-Frame ScrollStory, Live Bowl MenuShowcase,
 * and Slide-Over Cart Preview Drawer.
 */

import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import ScrollStory from './components/ScrollStory';
import MenuShowcase from './components/MenuShowcase';
import FullMenuSection from './components/FullMenuSection';
import CartModal from './components/CartModal';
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
  const [selectedCartAddressId, setSelectedCartAddressId] = useState(null);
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
    activeAddresses.find((a) => a.id === selectedCartAddressId) ||
    activeAddresses.find((a) => a.is_default) ||
    activeAddresses[0] ||
    null;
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

  // Split today's menu cleanly: ONLY Admin-selected "Put on Table" bowls appear on 3D Oak Table
  // (never auto-fill defaults from live menu; fallback preview only uses defaults when offline)
  const explicitSpecials =
    tableSpecialIds.length > 0
      ? tableSpecialIds
          .map((id) => menuItems.find((m) => m.menuItemId === id))
          .filter(Boolean)
          .slice(0, 6)
      : [];
  const tableSpecials =
    menuSource === 'preview' && explicitSpecials.length === 0
      ? menuItems.slice(0, 6)
      : explicitSpecials;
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

      {/* Centered 2-Column Cart Modal */}
      {isCartOpen && (
        <CartModal
          cart={cart}
          cartCount={cartCount}
          cartTotal={cartTotal}
          deliveryFee={deliveryFee}
          isAuthenticated={isAuthenticated}
          defaultAddress={defaultAddress}
          orderMode={orderMode}
          hasOpenTodaySlot={hasOpenTodaySlot}
          deliveryDate={deliveryDate}
          todayIso={todayIso}
          tomorrowIso={tomorrowIso}
          deliverySlots={deliverySlots}
          selectedSlotId={selectedSlotId}
          onUpdateQty={handleUpdateQty}
          onClearCart={() => setCart([])}
          onSwitchOrderMode={switchOrderMode}
          onChangeDate={handleDateChange}
          onSelectSlot={handleSelectSlot}
          onChangeAddress={() => {
            setIsCartOpen(false);
            if (isAuthenticated) {
              setProfileDrawer({
                open: true,
                tab: 'addresses',
                autoOpenAdd: !defaultAddress,
                fromCart: true,
              });
            } else {
              setIsAuthOpen(true);
            }
          }}
          onProceedToCheckout={() => {
            setIsCartOpen(false);
            if (!isAuthenticated) {
              setPendingCheckout(true);
              setIsAuthOpen(true);
            } else {
              setIsCheckoutOpen(true);
            }
          }}
          onClose={() => setIsCartOpen(false)}
        />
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

      {/* Customer Profile & Saved PG/Hostel Addresses Centered Modal */}
      {profileDrawer.open && (
        <ProfileModal
          initialTab={profileDrawer.tab}
          autoOpenAddForm={Boolean(profileDrawer.autoOpenAdd)}
          selectedAddressId={defaultAddress?.id || null}
          onSelectAddressForOrder={
            profileDrawer.fromCart
              ? (addr) => {
                  setSelectedCartAddressId(addr.id);
                  setProfileDrawer((p) => ({ ...p, open: false, fromCart: false }));
                  setIsCartOpen(true);
                }
              : undefined
          }
          token={token}
          user={user}
          onClose={() => {
            const shouldReturnToCart = Boolean(profileDrawer.fromCart);
            setProfileDrawer((p) => ({ ...p, open: false, fromCart: false }));
            if (shouldReturnToCart) setIsCartOpen(true);
          }}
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
          initialAddressId={defaultAddress?.id || null}
          deliveryDate={deliveryDate}
          selectedSlot={selectedSlot}
          fallbackDeliveryFee={deliveryFee}
          onAddressesChanged={setUserAddresses}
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
