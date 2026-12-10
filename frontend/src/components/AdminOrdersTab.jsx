/**
 * src/components/AdminOrdersTab.jsx
 * ----------------------------------------------------
 * Admin Task 2: Orders Queue, Status Updates, Refunds & Driver Assignments
 * Wired to /admin/orders/*, /admin/payments/:id/refund, and /admin/delivery/assignments.
 *
 * UI is organised as a left-to-right order workflow so the admin always knows
 * what to do next:
 *   New  →  Cooking  →  Ready for Driver  →  Out for Delivery  →  Delivered
 * Each card shows WHO ordered first, then the dishes, the drop address, and a
 * single primary action that moves the order to the next stage.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  ExternalLink,
  LayoutGrid,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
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
import OrderPrintSlip from './OrderPrintSlip';
import '../styles/adminOrdersTab.css';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending_payment', label: 'Unpaid' },
  { id: 'confirmed', label: 'New / Confirmed' },
  { id: 'preparing', label: 'Cooking' },
  { id: 'ready_for_delivery', label: 'Ready for Driver' },
  { id: 'out_for_delivery', label: 'Out for Delivery' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'delivery_failed', label: 'Delivery Failed' },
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
  confirmed: { next: 'preparing', label: 'Send to Kitchen' },
  preparing: { next: 'ready_for_delivery', label: 'Mark Packed' },
  ready_for_delivery: { next: 'out_for_delivery', label: 'Dispatch Rider' },
  out_for_delivery: { next: 'delivered', label: 'Mark Delivered' },
};

const BOARD_COLUMNS = [
  {
    id: 'new',
    title: 'New Orders',
    hint: 'Confirm & send to kitchen',
    statuses: ['pending_payment', 'confirmed'],
    tone: 'confirmed',
    Icon: ClipboardList,
  },
  {
    id: 'cooking',
    title: 'Cooking',
    hint: 'Kitchen is preparing these',
    statuses: ['preparing'],
    tone: 'preparing',
    Icon: ChefHat,
  },
  {
    id: 'ready',
    title: 'Ready for Driver',
    hint: 'Assign a delivery partner',
    statuses: ['ready_for_delivery'],
    tone: 'ready_for_delivery',
    Icon: Send,
  },
  {
    id: 'out',
    title: 'Out for Delivery',
    hint: 'Rider is on the way',
    statuses: ['out_for_delivery'],
    tone: 'out_for_delivery',
    Icon: Navigation,
  },
  {
    id: 'delivered',
    title: 'Delivered',
    hint: 'Completed orders',
    statuses: ['delivered'],
    tone: 'delivered',
    Icon: CheckCircle2,
  },
];

const isTerminalStatus = (status) =>
  ['delivered', 'cancelled', 'delivery_failed'].includes(status);

// Bills are needed once the order is packed and ready for pickup.
const PRINTABLE_STATUSES = ['ready_for_delivery', 'out_for_delivery', 'delivered'];

function formatOrderTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function OrderCard({
  order,
  drivers,
  driverDrafts,
  setDriverDrafts,
  isBusy,
  showStatus,
  onStatusChange,
  onAssignDriver,
  onCancel,
  onRefund,
  onPrint,
  onShareGps,
  onSimulate,
}) {
  const nextAction = NEXT_STEP_MAP[order.order_status];
  const primaryPayment = order.payments?.[0] || null;
  const activeAssignment = order.delivery_assignments?.[0] || null;
  const isTerminal = isTerminalStatus(order.order_status);
  const canRefund =
    primaryPayment &&
    primaryPayment.status !== 'refunded' &&
    (primaryPayment.status === 'captured' || order.payment_status === 'paid');
  const selectedDriverId = driverDrafts[order.id] || drivers[0]?.id || '';
  const items = order.order_items || [];
  const totalQty = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const createdAt = formatOrderTime(order.created_at);

  return (
    <article className="op-card">
      <div className="op-card-top">
        <span className="op-order-no">#{order.order_number}</span>
        {showStatus && (
          <span data-tone={order.order_status} className="order-status-pill">
            {order.order_status.replace(/_/g, ' ')}
          </span>
        )}
        <span className="op-order-total">₹{order.total_amount}</span>
      </div>

      {/* WHO ordered — shown first and prominently */}
      <div className="op-customer">
        <span className="op-customer-avatar">
          <User className="w-3.5 h-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="op-customer-name">{order.users?.name || 'Customer'}</p>
          <div className="op-customer-sub">
            {order.users?.phone && (
              <a href={`tel:${order.users.phone}`} className="op-phone">
                <Phone className="w-3 h-3" />
                +91 {order.users.phone}
              </a>
            )}
            {createdAt && <span>Ordered {createdAt}</span>}
          </div>
        </div>
      </div>

      {/* WHAT they ordered */}
      <div className="op-items">
        <div className="op-items-head">
          <span>Items</span>
          <span>{totalQty || items.length} plate(s)</span>
        </div>
        {items.length === 0 ? (
          <p className="op-muted">No line items recorded.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="op-item-row">
              <span className="op-item-name">{item.item_name}</span>
              <span className="op-item-qty">× {item.quantity}</span>
            </div>
          ))
        )}
      </div>

      {/* WHERE it goes */}
      <div className="op-meta">
        <MapPin className="w-3.5 h-3.5 text-terracotta-500 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="op-meta-strong">{order.landmark_or_pg || 'Delivery Address'}</p>
            {parseCoord(order.delivery_lat) !== null &&
              parseCoord(order.delivery_lng) !== null && (
                <a
                  href={buildGoogleMapsNavUrl(order.delivery_lat, order.delivery_lng)}
                  target="_blank"
                  rel="noreferrer"
                  className="op-map-link"
                >
                  Navigate <ExternalLink className="w-3 h-3" />
                </a>
              )}
          </div>
          <p className="op-meta-sub">{order.delivery_address_text}</p>
          <p className="op-meta-sub">
            {order.delivery_date} • {order.slot_name || 'Scheduled Slot'}
            {order.payment_method ? ` • ${order.payment_method}` : ''} • {order.payment_status}
          </p>
        </div>
      </div>

      {order.notes && <p className="op-note">Note: {order.notes}</p>}

      {/* Driver status / assignment */}
      {!isTerminal && activeAssignment && (
        <div className="op-driver-row">
          <Truck className="w-3.5 h-3.5 text-sage-600 shrink-0" />
          <span className="min-w-0">
            <strong>{activeAssignment.users?.name || 'Delivery Partner'}</strong>
            {activeAssignment.users?.phone ? ` (+91 ${activeAssignment.users.phone})` : ''}
            <span className="op-driver-status">
              {activeAssignment.status.replace(/_/g, ' ')}
            </span>
          </span>
        </div>
      )}

      {!isTerminal &&
        !activeAssignment &&
        order.order_status === 'ready_for_delivery' &&
        drivers.length > 0 && (
          <div className="op-assign-row">
            <select
              value={selectedDriverId}
              onChange={(e) =>
                setDriverDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
              }
              aria-label={`Choose delivery partner for order ${order.order_number}`}
              className="admin-select flex-1 min-w-0 py-1.5 text-xs"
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
              onClick={() => onAssignDriver(order)}
              className="op-primary-action"
            >
              <Send className="w-3.5 h-3.5" />
              Assign &amp; Dispatch
            </button>
          </div>
        )}

      {!isTerminal &&
        !activeAssignment &&
        order.order_status === 'ready_for_delivery' &&
        drivers.length === 0 && (
          <p className="op-warning">
            No delivery staff accounts yet. Promote a user to delivery_staff to assign riders.
          </p>
        )}

      {/* Primary next-step action (the Ready column has its own assign button) */}
      {nextAction &&
        !(
          order.order_status === 'ready_for_delivery' &&
          !activeAssignment &&
          drivers.length > 0
        ) && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onStatusChange(order.id, nextAction.next)}
            className="op-primary-action w-full"
          >
            {nextAction.label}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}

      {order.order_status === 'out_for_delivery' && (
        <div className="op-gps-row">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onShareGps(order)}
            className="admin-secondary-btn flex-1"
          >
            <Navigation className="w-3.5 h-3.5 text-sage-600" />
            Share Rider GPS
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onSimulate(order)}
            className="admin-secondary-btn flex-1"
          >
            Move Rider +Step
          </button>
        </div>
      )}

      {PRINTABLE_STATUSES.includes(order.order_status) && (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onPrint(order)}
          className="op-print-btn"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Bill
        </button>
      )}

      {/* Secondary actions, hidden until needed to keep the board calm */}
      <details className="op-more">
        <summary>More options</summary>
        <div className="op-more-body">
          <label className="op-more-field">
            <span>Change status</span>
            <select
              value={order.order_status}
              disabled={isBusy}
              onChange={(e) => onStatusChange(order.id, e.target.value)}
              aria-label={`Change status for ${order.order_number}`}
              className="admin-select w-full py-1.5 text-xs capitalize"
            >
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>

          {!isTerminal &&
            !activeAssignment &&
            order.order_status !== 'ready_for_delivery' &&
            drivers.length > 0 && (
              <div className="op-more-field">
                <span>Assign delivery partner</span>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedDriverId}
                    onChange={(e) =>
                      setDriverDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                    }
                    aria-label={`Assign driver for order ${order.order_number}`}
                    className="admin-select flex-1 min-w-0 py-1.5 text-xs"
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
                    onClick={() => onAssignDriver(order)}
                    className="admin-secondary-btn shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Assign
                  </button>
                </div>
              </div>
            )}

          <div className="op-more-actions">
            {!PRINTABLE_STATUSES.includes(order.order_status) && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onPrint(order)}
                className="admin-secondary-btn"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Bill
              </button>
            )}
            {canRefund && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRefund(order, primaryPayment)}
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
                onClick={() => onCancel(order)}
                className="admin-remove-btn"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancel Order
              </button>
            )}
          </div>
        </div>
      </details>
    </article>
  );
}

export default function AdminOrdersTab({ token }) {
  const [scope, setScope] = useState('today'); // 'today' | 'all'
  const [viewMode, setViewMode] = useState('board'); // 'board' | 'history'
  const [activeStage, setActiveStage] = useState('new');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [orders, setOrders] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [driverDrafts, setDriverDrafts] = useState({});

  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [simStepMap, setSimStepMap] = useState({});
  const [printOrder, setPrintOrder] = useState(null);

  // Mount the slip, then open the browser print dialog for it.
  useEffect(() => {
    if (!printOrder) return undefined;
    const clearSlip = () => setPrintOrder(null);
    window.addEventListener('afterprint', clearSlip);
    const raf = window.requestAnimationFrame(() => window.print());
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('afterprint', clearSlip);
    };
  }, [printOrder]);

  const fetchOrdersSnapshot = useCallback(async () => {
    const [ordersRes, driversRes, assignRes] = await Promise.all([
      scope === 'today'
        ? fetchAdminTodayOrders(token)
        : fetchAdminOrders(token, { date: dateFilter }),
      fetchDeliveryDrivers(token),
      fetchAdminAssignments(token),
    ]);
    return {
      orders: ordersRes.orders || [],
      drivers: driversRes.customers || [],
      assignments: assignRes.assignments || [],
    };
  }, [token, scope, dateFilter]);

  const loadOrdersBoard = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setIsLoading(true);
      try {
        const snapshot = await fetchOrdersSnapshot();
        setErrorMsg('');
        setOrders(snapshot.orders);
        setDrivers(snapshot.drivers);
        setAssignments(snapshot.assignments);
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [fetchOrdersSnapshot]
  );

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;
    fetchOrdersSnapshot()
      .then((snapshot) => {
        if (!mounted) return;
        setErrorMsg('');
        setOrders(snapshot.orders);
        setDrivers(snapshot.drivers);
        setAssignments(snapshot.assignments);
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
  }, [token, fetchOrdersSnapshot]);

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
      await loadOrdersBoard({ silent: true });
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
          await loadOrdersBoard({ silent: true });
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
      await loadOrdersBoard({ silent: true });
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
      await loadOrdersBoard({ silent: true });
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
      setOkMsg(`Assigned driver to order #${order.order_number} and dispatched.`);
      await loadOrdersBoard({ silent: true });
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

  const activeAssignments = assignments.filter(
    (a) => !['delivered', 'failed', 'cancelled'].includes(a.status)
  );

  const driverLoad = drivers.map((driver) => ({
    ...driver,
    activeCount: activeAssignments.filter(
      (a) => String(a.delivery_staff_id) === String(driver.id)
    ).length,
  }));

  const qLower = searchQuery.trim().toLowerCase();
  const filteredOrders = orders.filter((o) => {
    if (viewMode === 'history' && statusFilter !== 'all' && o.order_status !== statusFilter) {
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

  const boardOrders = filteredOrders.filter(
    (o) => !['cancelled', 'delivery_failed'].includes(o.order_status)
  );

  const ordersByStage = BOARD_COLUMNS.reduce((acc, column) => {
    acc[column.id] = boardOrders.filter((o) => column.statuses.includes(o.order_status));
    return acc;
  }, {});
  const activeColumn = BOARD_COLUMNS.find((c) => c.id === activeStage) || BOARD_COLUMNS[0];
  const activeStageOrders = ordersByStage[activeColumn.id] || [];

  return (
    <div className="space-y-4">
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
                  if (scope === 'today') return;
                  setIsLoading(true);
                  setScope('today');
                }}
                className="orders-scope-btn"
              >
                Today
              </button>
              <button
                type="button"
                data-active={scope === 'all'}
                onClick={() => {
                  if (scope === 'all') return;
                  setIsLoading(true);
                  setScope('all');
                }}
                className="orders-scope-btn"
              >
                All Dates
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
                aria-label="Filter orders by delivery date"
                className="admin-inline-num w-auto px-3"
              />
            )}

            <div className="orders-view-switch">
              <button
                type="button"
                data-active={viewMode === 'board'}
                onClick={() => setViewMode('board')}
                className="orders-view-btn"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Workflow Board
              </button>
              <button
                type="button"
                data-active={viewMode === 'history'}
                onClick={() => setViewMode('history')}
                className="orders-view-btn"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                Full List
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search #order, name, phone, PG or dish..."
              className="orders-search-input"
            />
            <button
              type="button"
              disabled={isLoading || isBusy}
              onClick={() => loadOrdersBoard()}
              className="admin-secondary-btn"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {viewMode === 'history' && (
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
        )}
      </div>

      {isLoading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-espresso-700">
          <Loader2 className="w-5 h-5 animate-spin text-terracotta-500" />
          Loading orders &amp; delivery partners...
        </div>
      ) : (
        <>
          {/* Delivery partner workload */}
          <div className="op-ops-card">
            <div className="op-ops-head">
              <div className="op-ops-title">
                <Truck className="w-4 h-4 text-terracotta-500" />
                <span>Delivery Partners</span>
              </div>
              <span className="op-ops-badge">{activeAssignments.length} active job(s)</span>
            </div>
            {driverLoad.length === 0 ? (
              <p className="op-muted">
                No delivery staff yet. Promote a user to <strong>delivery_staff</strong> in the
                Customers tab.
              </p>
            ) : (
              <div className="op-driver-list">
                {driverLoad.map((driver) => (
                  <div key={driver.id} className="op-driver-chip">
                    <span className="op-driver-avatar">
                      {(driver.name || 'D').charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <strong className="truncate">{driver.name || 'Delivery Partner'}</strong>
                      <span className="op-driver-phone">+91 {driver.phone}</span>
                    </span>
                    <span
                      className="op-driver-load"
                      data-load={driver.activeCount >= 3 ? 'high' : driver.activeCount > 0 ? 'mid' : 'idle'}
                    >
                      {driver.activeCount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {viewMode === 'board' ? (
            <div className="op-stage-layout">
              {/* Stage navigation on the left: click a stage to see its orders */}
              <aside className="op-stage-nav" aria-label="Order stages">
                {BOARD_COLUMNS.map((column) => {
                  const StageIcon = column.Icon;
                  const stageCount = (ordersByStage[column.id] || []).length;
                  return (
                    <button
                      key={column.id}
                      type="button"
                      data-active={activeStage === column.id}
                      data-tone={column.tone}
                      onClick={() => setActiveStage(column.id)}
                      className="op-stage-tab"
                    >
                      <span className="op-stage-tab-icon">
                        <StageIcon className="w-4 h-4" />
                      </span>
                      <span className="op-stage-tab-text">
                        <span className="op-stage-tab-title">{column.title}</span>
                        <span className="op-stage-tab-hint">{column.hint}</span>
                      </span>
                      <span className="op-stage-tab-count">{stageCount}</span>
                    </button>
                  );
                })}
              </aside>

              {/* Selected stage: orders shown 2 cards per row */}
              <section className="op-stage-panel" data-tone={activeColumn.tone}>
                <header className="op-stage-head">
                  <div>
                    <h3 className="op-stage-title">
                      {activeColumn.title}
                      <span className="op-stage-title-count">
                        {activeStageOrders.length} order(s)
                      </span>
                    </h3>
                    <p className="op-stage-sub">{activeColumn.hint}</p>
                  </div>
                </header>

                {activeStageOrders.length === 0 ? (
                  <div className="op-stage-empty">
                    No orders in this stage right now
                    {qLower ? ' matching your search' : ''}.
                  </div>
                ) : (
                  <div className="op-stage-grid">
                    {activeStageOrders.map((order) => (
                      <OrderCard
                        key={order.id}
                        order={order}
                        drivers={drivers}
                        driverDrafts={driverDrafts}
                        setDriverDrafts={setDriverDrafts}
                        isBusy={isBusy}
                        showStatus={false}
                        onStatusChange={handleStatusChange}
                        onAssignDriver={handleAssignDriver}
                        onCancel={handleCancelOrder}
                        onRefund={handleRefundPayment}
                        onPrint={setPrintOrder}
                        onShareGps={handleShareLiveGps}
                        onSimulate={handleSimulateRiderMove}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="admin-card text-center py-12 text-sm text-espresso-700">
              No orders found for this view.
            </div>
          ) : (
            <div className="op-history-list">
              {filteredOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  drivers={drivers}
                  driverDrafts={driverDrafts}
                  setDriverDrafts={setDriverDrafts}
                  isBusy={isBusy}
                  showStatus
                  onStatusChange={handleStatusChange}
                  onAssignDriver={handleAssignDriver}
                  onCancel={handleCancelOrder}
                  onRefund={handleRefundPayment}
                  onPrint={setPrintOrder}
                  onShareGps={handleShareLiveGps}
                  onSimulate={handleSimulateRiderMove}
                />
              ))}
            </div>
          )}
        </>
      )}

      <OrderPrintSlip order={printOrder} />
    </div>
  );
}
