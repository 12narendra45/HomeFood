/**
 * src/components/AdminOrdersTab.jsx
 * ----------------------------------------------------
 * Admin Task 2: Orders Queue, Status Updates, Refunds & Driver Assignments
 * Wired to /admin/orders/*, /admin/payments/:id/refund, and /admin/delivery/assignments.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  RotateCcw,
  Truck,
  User,
  XCircle,
} from 'lucide-react';
import {
  assignAdminDelivery,
  cancelAdminOrder,
  fetchAdminAssignments,
  fetchAdminOrders,
  fetchAdminTodayOrders,
  fetchDeliveryDrivers,
  refundAdminPayment,
  updateAdminOrderStatus,
  updateOrderDeliveryLocation,
} from '../services/api';
import {
  DEFAULT_MAP_CENTER,
  buildGoogleMapsNavUrl,
  parseCoord,
} from '../utils/geoHelpers';
import '../styles/adminOrdersTab.css';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'confirmed', label: '1. New / Confirmed' },
  { id: 'preparing', label: '2. Cooking' },
  { id: 'ready_for_delivery', label: '3. Ready for Driver' },
  { id: 'out_for_delivery', label: '4. Out for Delivery' },
  { id: 'delivered', label: '5. Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
];

const ALL_STATUSES = [
  'pending_payment',
  'confirmed',
  'preparing',
  'ready_for_delivery',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'delivery_failed',
];

const NEXT_STEP_MAP = {
  pending_payment: { next: 'confirmed', label: 'Confirm Order' },
  confirmed: { next: 'preparing', label: 'Start Cooking' },
  preparing: { next: 'ready_for_delivery', label: 'Mark Packed' },
  ready_for_delivery: { next: 'out_for_delivery', label: 'Dispatch' },
  out_for_delivery: { next: 'delivered', label: 'Mark Delivered' },
};

export default function AdminOrdersTab({ token }) {
  const [scope, setScope] = useState('today'); // 'today' | 'all'
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showKitchenSummary, setShowKitchenSummary] = useState(true);

  const [orders, setOrders] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [driverDrafts, setDriverDrafts] = useState({});

  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [simStepMap, setSimStepMap] = useState({});

  const loadOrdersBoard = useCallback(async () => {
    try {
      const [ordersRes, driversRes, assignRes] = await Promise.all([
        scope === 'today'
          ? fetchAdminTodayOrders(token)
          : fetchAdminOrders(token, { date: dateFilter, status: statusFilter }),
        fetchDeliveryDrivers(token),
        fetchAdminAssignments(token),
      ]);
      setErrorMsg('');
      setOrders(ordersRes.orders || []);
      setDrivers(driversRes.customers || []);
      setAssignments(assignRes.assignments || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [token, scope, dateFilter, statusFilter]);

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;
    Promise.all([
      scope === 'today'
        ? fetchAdminTodayOrders(token)
        : fetchAdminOrders(token, { date: dateFilter, status: statusFilter }),
      fetchDeliveryDrivers(token),
      fetchAdminAssignments(token),
    ])
      .then(([ordersRes, driversRes, assignRes]) => {
        if (!mounted) return;
        setErrorMsg('');
        setOrders(ordersRes.orders || []);
        setDrivers(driversRes.customers || []);
        setAssignments(assignRes.assignments || []);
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
  }, [token, scope, dateFilter, statusFilter]);

  const handleStatusChange = async (orderId, nextStatus) => {
    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await updateAdminOrderStatus(token, orderId, { order_status: nextStatus });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, order_status: nextStatus } : o))
      );
      setOkMsg(`Order status updated to "${nextStatus.replace(/_/g, ' ')}".`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleShareLiveGps = (order) => {
    if (!navigator.geolocation) {
      setErrorMsg('Browser geolocation is unavailable.');
      return;
    }
    setIsBusy(true);
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await updateOrderDeliveryLocation(token, order.id, {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          setOkMsg(`Updated live rider GPS for #${order.order_number}.`);
          await loadOrdersBoard();
        } catch (err) {
          setErrorMsg(err.message);
        } finally {
          setIsBusy(false);
        }
      },
      (err) => {
        setIsBusy(false);
        setErrorMsg(err.message || 'Unable to read GPS location.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSimulateRiderMove = async (order) => {
    const dropLat = parseCoord(order.delivery_lat) ?? DEFAULT_MAP_CENTER.lat + 0.011;
    const dropLng = parseCoord(order.delivery_lng) ?? DEFAULT_MAP_CENTER.lng + 0.013;
    const kitLat = dropLat - 0.012;
    const kitLng = dropLng - 0.014;

    const currentFrac = simStepMap[order.id] || 0;
    const nextFrac = currentFrac >= 0.95 ? 0.25 : Number((currentFrac + 0.25).toFixed(2));
    const lat = Number((kitLat + (dropLat - kitLat) * nextFrac).toFixed(6));
    const lng = Number((kitLng + (dropLng - kitLng) * nextFrac).toFixed(6));

    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await updateOrderDeliveryLocation(token, order.id, { latitude: lat, longitude: lng });
      setSimStepMap((prev) => ({ ...prev, [order.id]: nextFrac }));
      setOkMsg(`Moved rider to ${Math.round(nextFrac * 100)}% toward #${order.order_number}.`);
      await loadOrdersBoard();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleCancelOrder = async (order) => {
    const reason = window.prompt(
      `Cancel order #${order.order_number}? Enter reason:`,
      'Customer requested cancellation'
    );
    if (reason === null) return;

    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await cancelAdminOrder(token, order.id, reason);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, order_status: 'cancelled', cancellation_reason: reason }
            : o
        )
      );
      setOkMsg(`Order #${order.order_number} cancelled.`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleRefundPayment = async (order, payment) => {
    const confirmed = window.confirm(
      `Process full refund of ₹${payment.amount} for order #${order.order_number}?`
    );
    if (!confirmed) return;

    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      const res = await refundAdminPayment(token, payment.id, {
        amount: payment.amount,
        reason: `Admin refund for #${order.order_number}`,
      });
      setOkMsg(res.message || `Refund processed for #${order.order_number}.`);
      await loadOrdersBoard();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleAssignDriver = async (order) => {
    const selectedDriverId = driverDrafts[order.id] || drivers[0]?.id;
    if (!selectedDriverId) {
      setErrorMsg('No delivery staff account found. Promote a user to delivery_staff first.');
      return;
    }

    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await assignAdminDelivery(token, {
        orderId: order.id,
        deliveryStaffId: Number(selectedDriverId),
        notes: order.landmark_or_pg || '',
      });
      setOkMsg(`Assigned driver to order #${order.order_number}.`);
      await loadOrdersBoard();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const statusCounts = orders.reduce((acc, o) => {
    acc[o.order_status] = (acc[o.order_status] || 0) + 1;
    return acc;
  }, {});

  const kitchenDishTotals = (() => {
    const totals = new Map();
    orders
      .filter((o) => o.order_status === 'confirmed' || o.order_status === 'preparing')
      .forEach((o) => {
        (o.order_items || []).forEach((item) => {
          const name = item.item_name || 'Dish';
          totals.set(name, (totals.get(name) || 0) + (Number(item.quantity) || 1));
        });
      });
    return Array.from(totals.entries())
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty);
  })();

  const handleStartCookingAllNew = async () => {
    const newOrders = orders.filter((o) => o.order_status === 'confirmed');
    if (newOrders.length === 0) return;

    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await Promise.all(
        newOrders.map((o) =>
          updateAdminOrderStatus(token, o.id, { order_status: 'preparing' })
        )
      );
      setOrders((prev) =>
        prev.map((o) =>
          o.order_status === 'confirmed' ? { ...o, order_status: 'preparing' } : o
        )
      );
      setOkMsg(`Moved ${newOrders.length} new order(s) to "Cooking in Kitchen".`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const qLower = searchQuery.trim().toLowerCase();
  const filteredOrders = orders.filter((o) => {
    if (scope === 'today' && statusFilter !== 'all' && o.order_status !== statusFilter) {
      return false;
    }
    if (!qLower) return true;
    const hay = [
      o.order_number,
      o.users?.name,
      o.users?.phone,
      o.landmark_or_pg,
      o.delivery_address_text,
      ...(o.order_items || []).map((i) => i.item_name),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(qLower);
  });

  return (
    <div className="space-y-5">
      {errorMsg && <div className="admin-alert-error">{errorMsg}</div>}
      {okMsg && <div className="admin-alert-ok">{okMsg}</div>}

      {/* Top Toolbar */}
      <div className="orders-toolbar">
        <div className="orders-toolbar-top">
          <div className="flex flex-wrap items-center gap-3">
            <div className="orders-scope-switch">
              <button
                type="button"
                data-active={scope === 'today'}
                onClick={() => {
                  setIsLoading(true);
                  setScope('today');
                }}
                className="orders-scope-btn"
              >
                Today&apos;s Orders
              </button>
              <button
                type="button"
                data-active={scope === 'all'}
                onClick={() => {
                  setIsLoading(true);
                  setScope('all');
                }}
                className="orders-scope-btn"
              >
                All Orders
              </button>
            </div>

            {scope === 'all' && (
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setIsLoading(true);
                  setDateFilter(e.target.value);
                }}
                className="admin-inline-num w-auto px-3"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search #order, PG, or dish..."
              className="orders-search-input"
            />
            <button
              type="button"
              disabled={isLoading || isBusy}
              onClick={() => {
                setIsLoading(true);
                loadOrdersBoard();
              }}
              className="admin-secondary-btn"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh Queue
            </button>
          </div>
        </div>

        <div className="orders-status-pills">
          {STATUS_FILTERS.map((st) => {
            const count = st.id === 'all' ? orders.length : statusCounts[st.id] || 0;
            return (
              <button
                key={st.id}
                type="button"
                data-active={statusFilter === st.id}
                onClick={() => setStatusFilter(st.id)}
                className="orders-filter-pill"
              >
                {st.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Kitchen Cook Summary: Total dishes to prepare right now */}
      {!isLoading && kitchenDishTotals.length > 0 && (
        <div className="orders-kitchen-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ChefHat className="w-4 h-4 text-terracotta-500" />
              <span className="text-xs font-bold uppercase tracking-wider text-espresso-900">
                Kitchen Cook Summary (New + Cooking Orders)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(statusCounts.confirmed || 0) > 0 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleStartCookingAllNew}
                  className="admin-primary-btn py-1.5 px-3 text-[11px]"
                >
                  Start Cooking All New ({statusCounts.confirmed})
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowKitchenSummary((v) => !v)}
                className="text-xs font-bold text-terracotta-600 hover:underline cursor-pointer"
              >
                {showKitchenSummary ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          {showKitchenSummary && (
            <div className="orders-kitchen-chips">
              {kitchenDishTotals.map((entry) => (
                <span key={entry.name} className="orders-kitchen-chip">
                  <span>{entry.name}</span>
                  <span className="orders-kitchen-qty">× {entry.qty}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-espresso-700">
          <Loader2 className="w-5 h-5 animate-spin text-terracotta-500" />
          Loading orders &amp; delivery assignments...
        </div>
      ) : (
        <div className="orders-layout">
          {/* LEFT: Customer Orders Queue */}
          <div className="orders-queue-col">
            {filteredOrders.length === 0 ? (
              <div className="admin-card text-center py-12 text-sm text-espresso-700">
                No orders found for this view.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const nextAction = NEXT_STEP_MAP[order.order_status];
                const primaryPayment = order.payments?.[0] || null;
                const activeAssignment = order.delivery_assignments?.[0] || null;
                const isTerminal = ['delivered', 'cancelled'].includes(order.order_status);
                const canRefund =
                  primaryPayment &&
                  primaryPayment.status !== 'refunded' &&
                  (primaryPayment.status === 'captured' || order.payment_status === 'paid');

                return (
                  <article key={order.id} className="order-card">
                    <div className="order-card-head">
                      <div>
                        <div className="order-badge-row">
                          <span className="font-display text-lg font-bold text-espresso-900">
                            #{order.order_number}
                          </span>
                          <span
                            data-tone={order.order_status}
                            className="order-status-pill"
                          >
                            {order.order_status.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cream-200 text-espresso-900 uppercase">
                            {order.payment_method} • {order.payment_status}
                          </span>
                        </div>
                        <p className="text-xs text-espresso-700 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>
                            {order.delivery_date} • {order.slot_name || 'Scheduled Slot'}
                          </span>
                          {order.users && (
                            <span className="inline-flex items-center gap-1 font-semibold text-espresso-900">
                              • <User className="w-3 h-3 text-terracotta-500" />
                              {order.users.name || 'Customer'} (+91 {order.users.phone})
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="font-display text-2xl font-bold text-espresso-900 block">
                          ₹{order.total_amount}
                        </span>
                        <span className="text-[11px] text-espresso-700">
                          {order.order_items?.length || 0} item(s)
                        </span>
                      </div>
                    </div>

                    {/* Drop Location */}
                    <div className="flex items-start gap-2 text-xs text-espresso-700">
                      <MapPin className="w-3.5 h-3.5 text-terracotta-500 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-espresso-900">
                            {order.landmark_or_pg || 'Delivery Address'}
                          </p>
                          {parseCoord(order.delivery_lat) !== null &&
                            parseCoord(order.delivery_lng) !== null && (
                              <a
                                href={buildGoogleMapsNavUrl(
                                  order.delivery_lat,
                                  order.delivery_lng
                                )}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-terracotta-600 hover:underline"
                              >
                                Navigate Drop Pin
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                        </div>
                        <p>{order.delivery_address_text}</p>
                        {order.notes && (
                          <p className="text-terracotta-600 font-semibold mt-0.5">
                            Note: {order.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Line Items */}
                    {order.order_items?.length > 0 && (
                      <div className="order-items-box">
                        {order.order_items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="font-semibold text-espresso-900">
                              {item.item_name} × {item.quantity}
                            </span>
                            <span className="text-espresso-700 font-medium">
                              ₹{item.subtotal}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Driver Assignment & Live Rider GPS Row */}
                    {!isTerminal && (
                      <div className="order-assign-box">
                        <Truck className="w-4 h-4 text-terracotta-500 shrink-0" />
                        {activeAssignment ? (
                          <span className="text-xs font-semibold text-espresso-900">
                            Assigned to{' '}
                            <strong>
                              {activeAssignment.users?.name || 'Delivery Partner'}
                            </strong>
                            {activeAssignment.users?.phone
                              ? ` (+91 ${activeAssignment.users.phone})`
                              : ''}{' '}
                            •{' '}
                            <span className="capitalize text-terracotta-600">
                              {activeAssignment.status.replace(/_/g, ' ')}
                            </span>
                          </span>
                        ) : drivers.length === 0 ? (
                          <span className="text-xs text-espresso-700">
                            No delivery staff accounts yet.
                          </span>
                        ) : (
                          <>
                            <select
                              value={driverDrafts[order.id] || drivers[0]?.id || ''}
                              onChange={(e) =>
                                setDriverDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              className="admin-select flex-1 min-w-[180px] py-1.5 text-xs"
                            >
                              {drivers.map((drv) => (
                                <option key={drv.id} value={drv.id}>
                                  {drv.name || 'Driver'} (+91 {drv.phone})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAssignDriver(order)}
                              className="admin-secondary-btn"
                            >
                              Assign Driver
                            </button>
                          </>
                        )}

                        {order.order_status === 'out_for_delivery' && (
                          <div className="flex flex-wrap items-center gap-2 ml-auto">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleShareLiveGps(order)}
                              className="admin-secondary-btn"
                            >
                              <Navigation className="w-3 h-3 text-sage-600" />
                              Share My GPS
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSimulateRiderMove(order)}
                              className="admin-secondary-btn"
                            >
                              Move Rider +Step
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Status & Refund Action Bar */}
                    <div className="order-actions-bar">
                      <div className="flex flex-wrap items-center gap-2">
                        {nextAction && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(order.id, nextAction.next)}
                            className="admin-primary-btn"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {nextAction.label}
                          </button>
                        )}

                        <select
                          value={order.order_status}
                          disabled={isBusy}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          aria-label={`Change status for ${order.order_number}`}
                          className="admin-select w-auto py-1.5 text-xs capitalize"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canRefund && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRefundPayment(order, primaryPayment)}
                            className="admin-secondary-btn"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-terracotta-500" />
                            Refund ₹{primaryPayment.amount}
                          </button>
                        )}

                        {!isTerminal && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancelOrder(order)}
                            className="admin-remove-btn"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* RIGHT: Recent Driver Assignments Log */}
          <aside className="orders-assign-col">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-cream-200">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-terracotta-500" />
                <h3 className="font-display text-lg font-semibold text-espresso-900">
                  Driver Dispatch ({assignments.length})
                </h3>
              </div>
            </div>

            {assignments.length === 0 ? (
              <p className="text-xs text-espresso-700 py-4 text-center">
                No delivery assignments yet. Assign a driver from any active order on the left.
              </p>
            ) : (
              <div className="admin-list-scroll max-h-[600px]">
                {assignments.map((asgn) => (
                  <div key={asgn.id} className="order-assign-card">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-espresso-900">
                        #{asgn.orders?.order_number || asgn.order_id}
                      </span>
                      <span
                        data-tone={
                          asgn.status === 'delivered'
                            ? 'delivered'
                            : asgn.status === 'failed'
                              ? 'delivery_failed'
                              : 'out_for_delivery'
                        }
                        className="order-status-pill"
                      >
                        {asgn.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-espresso-700">
                      Driver: <strong>{asgn.users?.name || 'Delivery Staff'}</strong> (
                      {asgn.users?.phone || 'N/A'})
                    </p>
                    <p className="text-espresso-700 truncate">
                      {asgn.orders?.landmark_or_pg || 'PG / Drop Point'} •{' '}
                      {asgn.orders?.delivery_date}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
