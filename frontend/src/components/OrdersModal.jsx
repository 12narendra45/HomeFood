/**
 * src/components/OrdersModal.jsx
 * ----------------------------------------------------
 * Step 4 Customer Experience:
 *  - View Order History (GET /orders)
 *  - Live Order Progression Stepper (GET /orders/:id/tracking)
 *  - Cancel Pre-Order before cooking (POST /orders/:id/cancel)
 *  - Quick Reorder into Cart
 */

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  X,
  XCircle,
} from 'lucide-react';
import {
  cancelMyOrder,
  fetchMyOrders,
  fetchOrderTracking,
} from '../services/api';
import OrderTrackingMap from './OrderTrackingMap';
import '../styles/ordersModal.css';

export default function OrdersModal({
  token,
  menuItems = [],
  onReorderDish,
  onClose,
}) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(token));
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  // Track active order timeline
  const [trackingMap, setTrackingMap] = useState({});
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [trackingLoadingId, setTrackingLoadingId] = useState(null);

  const refreshOrders = useCallback(async () => {
    try {
      const res = await fetchMyOrders(token);
      setErrorMsg('');
      setOrders(res.orders || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;
    fetchMyOrders(token)
      .then((res) => {
        if (!mounted) return;
        setErrorMsg('');
        setOrders(res.orders || []);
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
  }, [token]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleToggleTracking = async (orderId, forceReload = false) => {
    if (expandedOrderId === orderId && !forceReload) {
      setExpandedOrderId(null);
      return;
    }

    setExpandedOrderId(orderId);
    setTrackingLoadingId(orderId);
    try {
      const res = await fetchOrderTracking(orderId);
      setTrackingMap((prev) => ({
        ...prev,
        [orderId]: {
          currentStatus: res.currentStatus,
          steps: res.steps || [],
          deliveryLocation: res.deliveryLocation || null,
          kitchenLocation: res.kitchenLocation || null,
          riderLocation: res.riderLocation || null,
        },
      }));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setTrackingLoadingId(null);
    }
  };

  // Auto-poll live order tracking & rider GPS every 8s while tracking drawer is open
  useEffect(() => {
    if (!expandedOrderId) return undefined;
    const current = trackingMap[expandedOrderId];
    if (
      current?.currentStatus === 'delivered' ||
      current?.currentStatus === 'cancelled'
    ) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      fetchOrderTracking(expandedOrderId)
        .then((res) => {
          setTrackingMap((prev) => ({
            ...prev,
            [expandedOrderId]: {
              currentStatus: res.currentStatus,
              steps: res.steps || [],
              deliveryLocation: res.deliveryLocation || null,
              kitchenLocation: res.kitchenLocation || null,
              riderLocation: res.riderLocation || null,
            },
          }));
        })
        .catch(() => {
          // Silent background poll failure
        });
    }, 8000);

    return () => window.clearInterval(timer);
  }, [expandedOrderId, trackingMap]);

  const handleCancelOrder = async (order) => {
    const reason = window.prompt(
      `Cancel order #${order.order_number}? Enter reason:`,
      'Plans changed'
    );
    if (reason === null) return;

    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await cancelMyOrder(token, order.id, reason);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id ? { ...o, order_status: 'cancelled' } : o
        )
      );
      setOkMsg(`Order #${order.order_number} cancelled.`);
      if (expandedOrderId === order.id) {
        await handleToggleTracking(order.id, true);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleReorder = (order) => {
    if (!order.order_items?.length || !onReorderDish) return;
    let addedCount = 0;
    order.order_items.forEach((line) => {
      const match = menuItems.find(
        (m) =>
          m.menuAvailabilityId === line.menu_availability_id ||
          m.menuItemId === line.menu_item_id
      );
      if (match) {
        onReorderDish(match);
        addedCount += 1;
      }
    });
    if (addedCount > 0) {
      onClose();
    } else {
      setErrorMsg('These dishes are not on today’s active menu right now.');
    }
  };

  return (
    <div
      className="orders-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="My Orders and Live Tracking"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="orders-drawer">
        <div className="orders-drawer-header">
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5 text-terracotta-500" />
            <div>
              <h2 className="font-display text-xl font-semibold text-espresso-900">
                My Meal Orders
              </h2>
              <p className="text-xs text-espresso-700">
                Live kitchen tracking &amp; order history
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isLoading || isBusy}
              onClick={() => {
                setIsLoading(true);
                refreshOrders();
              }}
              aria-label="Refresh orders"
              className="cust-icon-btn"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close my orders"
              className="cust-close-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="orders-drawer-body">
          {errorMsg && <div className="cust-alert-error">{errorMsg}</div>}
          {okMsg && <div className="cust-alert-ok">{okMsg}</div>}

          {isLoading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm text-espresso-700">
              <Loader2 className="w-5 h-5 animate-spin text-terracotta-500" />
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-espresso-700">
              <ShoppingBag className="w-8 h-8 text-terracotta-500 mx-auto opacity-80" />
              <p className="font-semibold text-espresso-900">No orders placed yet</p>
              <p className="text-xs">
                Pick a bowl from Today&apos;s Kitchen Specials or Menu to place your first
                pre-order!
              </p>
            </div>
          ) : (
            orders.map((order) => {
              const canCancel = ['pending_payment', 'confirmed'].includes(order.order_status);
              const isExpanded = expandedOrderId === order.id;
              const trackData = trackingMap[order.id];

              return (
                <article key={order.id} className="cust-order-card">
                  <div className="cust-order-head">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-espresso-900">
                          #{order.order_number}
                        </span>
                        <span
                          data-tone={order.order_status}
                          className="cust-status-pill"
                        >
                          {order.order_status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-espresso-700 mt-1 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-terracotta-500" />
                        {order.delivery_date} • {order.slot_name || 'Batch Slot'}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="font-display text-xl font-bold text-espresso-900 block">
                        ₹{order.total_amount}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-espresso-700">
                        {order.payment_method} • {order.payment_status}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 text-xs text-espresso-700">
                    <MapPin className="w-3.5 h-3.5 text-terracotta-500 shrink-0 mt-0.5" />
                    <p>
                      <strong className="text-espresso-900">
                        {order.landmark_or_pg || 'Delivery Drop'}:
                      </strong>{' '}
                      {order.delivery_address_text}
                    </p>
                  </div>

                  {order.order_items?.length > 0 && (
                    <div className="cust-order-items">
                      {order.order_items.map((item) => (
                        <div key={item.id} className="flex justify-between gap-2">
                          <span className="font-medium text-espresso-900">
                            {item.item_name} × {item.quantity}
                          </span>
                          <span className="font-semibold text-espresso-700">
                            ₹{item.subtotal}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Live Tracking Timeline */}
                  {isExpanded && (
                    <div className="cust-track-panel">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-terracotta-600">
                          Live Order Progress
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleTracking(order.id, true)}
                          className="text-[11px] font-bold text-espresso-700 hover:text-terracotta-600 cursor-pointer"
                        >
                          Refresh Status
                        </button>
                      </div>

                      {trackingLoadingId === order.id ? (
                        <div className="py-3 flex items-center gap-2 text-xs text-espresso-700">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-terracotta-500" />
                          Fetching live kitchen status...
                        </div>
                      ) : trackData?.currentStatus === 'cancelled' ? (
                        <p className="text-xs font-semibold text-red-700">
                          This order was cancelled.
                        </p>
                      ) : trackData ? (
                        <div className="space-y-3">
                          <OrderTrackingMap
                            orderStatus={trackData.currentStatus}
                            deliveryLocation={trackData.deliveryLocation}
                            kitchenLocation={trackData.kitchenLocation}
                            riderLocation={trackData.riderLocation}
                          />

                          <div className="space-y-2">
                            {trackData.steps.map((step) => (
                              <div key={step.key} className="cust-track-step">
                                <span data-done={step.completed} className="cust-track-dot">
                                  {step.completed && <Check className="w-3.5 h-3.5" />}
                                </span>
                                <span data-done={step.completed} className="cust-track-label">
                                  {step.label}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}

                  <div className="cust-order-actions">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleTracking(order.id)}
                        className="cust-secondary-btn"
                      >
                        {isExpanded ? 'Hide Tracking' : 'Track Live'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        className="cust-secondary-btn"
                      >
                        <RotateCcw className="w-3 h-3 text-terracotta-500" />
                        Reorder
                      </button>
                    </div>

                    {canCancel && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleCancelOrder(order)}
                        className="cust-cancel-btn"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancel Order
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
