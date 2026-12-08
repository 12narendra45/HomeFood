/**
 * controllers/kitchenController.js
 * ----------------------------------------------------
 * Kitchen Queue Management & Cook Dish Production Tally
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

/**
 * @desc   Get orders needing kitchen preparation
 * @route  GET /kitchen/orders
 * @query  date, slot_id
 */
const getKitchenOrders = asyncHandler(async (req, res) => {
  const targetDate = req.query.date || new Date().toISOString().split('T')[0];
  const { slot_id } = req.query;

  let query = supabase
    .from('orders')
    .select('id, order_number, delivery_date, slot_name, order_status, landmark_or_pg, notes, order_items(item_name, quantity)')
    .eq('delivery_date', targetDate)
    .in('order_status', ['confirmed', 'preparing', 'ready_for_delivery']);

  if (slot_id) query = query.eq('slot_id', slot_id);

  const { data: orders, error } = await query.order('created_at', { ascending: true });

  if (error) {
    res.status(400);
    throw new Error(`Failed to load kitchen orders: ${error.message}`);
  }

  res.status(200).json({ success: true, date: targetDate, count: orders.length, orders });
});

/**
 * @desc   Get dish-wise quantity summary for cook
 * @route  GET /kitchen/production-summary
 * @query  date, slot_id
 */
const getProductionSummary = asyncHandler(async (req, res) => {
  const targetDate = req.query.date || new Date().toISOString().split('T')[0];
  const { slot_id } = req.query;

  let query = supabase
    .from('orders')
    .select('order_items(item_name, quantity)')
    .eq('delivery_date', targetDate)
    .in('order_status', ['confirmed', 'preparing', 'ready_for_delivery']);

  if (slot_id) query = query.eq('slot_id', slot_id);

  const { data: orders, error } = await query;

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  // Aggregate total quantities per dish
  const summaryMap = {};

  orders.forEach((o) => {
    if (o.order_items && Array.isArray(o.order_items)) {
      o.order_items.forEach((item) => {
        summaryMap[item.item_name] = (summaryMap[item.item_name] || 0) + item.quantity;
      });
    }
  });

  const items = Object.entries(summaryMap).map(([foodName, totalQuantity]) => ({
    foodName,
    totalQuantity,
  }));

  // Matches the user's exact required format:
  // { "date": "2026-11-25", "items": [ { "foodName": "...", "totalQuantity": 15 } ] }
  res.status(200).json({
    date: targetDate,
    slot_id: slot_id || 'All Slots',
    totalDishesToPrepare: items.reduce((acc, curr) => acc + curr.totalQuantity, 0),
    items,
  });
});

/**
 * @desc   Get order details for kitchen
 * @route  GET /kitchen/orders/:id
 */
const getKitchenOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: order, error } = await supabase
    .from('orders')
    .select('id, order_number, delivery_date, slot_name, landmark_or_pg, notes, order_status, order_items(*)')
    .eq('id', id)
    .single();

  if (error || !order) {
    res.status(404);
    throw new Error('Order not found.');
  }

  res.status(200).json({ success: true, order });
});

/**
 * @desc   Update preparation status
 * @route  PATCH /kitchen/orders/:id/status
 */
const updateKitchenOrderStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ['confirmed', 'preparing', 'ready_for_delivery'];

  if (!validStatuses.includes(status)) {
    res.status(400);
    throw new Error(`Kitchen status must be one of: ${validStatuses.join(', ')}`);
  }

  const { data: order, error } = await supabase
    .from('orders')
    .update({ order_status: status })
    .eq('id', id)
    .select()
    .single();

  if (error || !order) {
    res.status(400);
    throw new Error('Failed to update kitchen preparation status.');
  }

  res.status(200).json({ success: true, message: `Status updated to ${status}`, order });
});

module.exports = {
  getKitchenOrders,
  getProductionSummary,
  getKitchenOrderById,
  updateKitchenOrderStatus,
};
