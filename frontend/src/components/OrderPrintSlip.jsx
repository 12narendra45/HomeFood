/**
 * src/components/OrderPrintSlip.jsx
 * ----------------------------------------------------
 * Hidden printable packing slip / bill that is pasted on the order bag.
 * It is invisible on screen and only shown during window.print().
 */

import { createPortal } from 'react-dom';
import '../styles/orderPrintSlip.css';

function formatPrintedAt() {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function OrderPrintSlip({ order }) {
  if (!order) return null;

  const items = order.order_items || [];
  const totalQty = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const rider = order.delivery_assignments?.[0]?.users?.name || '';

  return createPortal(
    <div className="order-print-slip" aria-hidden="true">
      <div className="ops-brand">
        <div className="ops-brand-name">Rama Kutumba Ruchulu</div>
        <div className="ops-brand-sub">Home-cooked meals • Vijayawada</div>
      </div>

      <div className="ops-doc-title">PACKING SLIP / BILL</div>

      <div className="ops-order-row">
        <span>Order</span>
        <span className="ops-order-no">#{order.order_number}</span>
      </div>

      <div className="ops-info-grid">
        <div>
          <span className="ops-label">Customer</span>
          <span className="ops-value">{order.users?.name || 'Customer'}</span>
        </div>
        <div>
          <span className="ops-label">Phone</span>
          <span className="ops-value">{order.users?.phone ? `+91 ${order.users.phone}` : '—'}</span>
        </div>
        <div>
          <span className="ops-label">Delivery date</span>
          <span className="ops-value">{order.delivery_date || '—'}</span>
        </div>
        <div>
          <span className="ops-label">Slot</span>
          <span className="ops-value">{order.slot_name || 'Scheduled Slot'}</span>
        </div>
      </div>

      <div className="ops-block">
        <span className="ops-label">Deliver to</span>
        <div className="ops-strong">{order.landmark_or_pg || 'Drop Address'}</div>
        <div className="ops-address">{order.delivery_address_text}</div>
      </div>

      <table className="ops-items">
        <thead>
          <tr>
            <th className="ops-qty-col">Qty</th>
            <th>Item</th>
            <th className="ops-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={3} className="ops-empty">
                No line items recorded
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.id}>
                <td className="ops-qty-col">{item.quantity}</td>
                <td>{item.item_name}</td>
                <td className="ops-right">
                  ₹{item.subtotal ?? (Number(item.price) || 0) * (Number(item.quantity) || 0)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="ops-total-row">
        <span>
          TOTAL <span className="ops-total-qty">({totalQty} plate(s))</span>
        </span>
        <span className="ops-total-amount">₹{order.total_amount}</span>
      </div>

      <div className="ops-payment">
        Payment: <strong>{order.payment_method || '—'}</strong> • {order.payment_status || '—'}
      </div>

      {order.notes && (
        <div className="ops-note">
          <span className="ops-label">Kitchen note</span>
          <div>{order.notes}</div>
        </div>
      )}

      {rider && (
        <div className="ops-payment">
          Delivery partner: <strong>{rider}</strong>
        </div>
      )}

      <div className="ops-sign-row">
        <div>Packed by ______________</div>
        <div>Checked by _____________</div>
      </div>

      <div className="ops-foot">
        Paste this slip on the order bag • Printed {formatPrintedAt()}
      </div>
    </div>,
    document.body
  );
}
