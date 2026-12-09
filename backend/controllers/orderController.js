/**
 * controllers/orderController.js
 * ----------------------------------------------------
 * Customer & Admin Order Lifecycle Management
 * 
 * Order Status Progression:
 * 1. pending_payment -> 2. confirmed -> 3. preparing ->
 * 4. ready_for_delivery -> 5. out_for_delivery -> 6. delivered
 * Terminal States: cancelled, delivery_failed
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

// ====================================================
// 1. CUSTOMER FACING ENDPOINTS
// ====================================================

/**
 * @desc   Place a new order
 * @route  POST /orders
 */
const placeOrder = asyncHandler(async (req, res) => {
  const {
    addressId,
    deliveryDate,
    slotId,
    items, // [ { menuAvailabilityId, quantity } ]
    paymentMethod,
    notes,
    userId: bodyUserId,
  } = req.body;

  // Use authenticated user's ID from JWT token (or body fallback for testing)
  const userId = req.user ? req.user.id : (bodyUserId || null);

  // Normalize date format (convert DD/MM/YYYY to YYYY-MM-DD if needed)
  let targetDate = deliveryDate || new Date().toISOString().split('T')[0];
  if (targetDate.includes('/')) {
    const parts = targetDate.split('/');
    if (parts.length === 3 && parts[2].length === 4) {
      targetDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
  }

  if (!items || !Array.isArray(items) || items.length === 0) {
    res.status(400);
    throw new Error('Please provide items as an array of objects: [{ "menuAvailabilityId": 1, "quantity": 2 }].');
  }

  // Validate item object shape
  for (const item of items) {
    if (typeof item !== 'object' || item === null || (!item.menuAvailabilityId && !item.menu_availability_id && !item.id && !item.menuItemId)) {
      res.status(400);
      throw new Error('Invalid items format. Each item must be an object with menuAvailabilityId and quantity. Example: "items": [{ "menuAvailabilityId": 1, "quantity": 2 }]');
    }
  }

  // 1. Fetch Address Details
  let deliveryAddressText = 'Individual Home Delivery';
  let landmarkOrPg = null;

  if (addressId) {
    const { data: address } = await supabase
      .from('user_addresses')
      .select('*')
      .eq('id', addressId)
      .single();

    if (address) {
      deliveryAddressText = address.address_line;
      landmarkOrPg = address.landmark_or_pg;
    }
  } else if (req.body.deliveryAddressText) {
    deliveryAddressText = req.body.deliveryAddressText;
    landmarkOrPg = req.body.landmarkOrPg || null;
  }

  // 2. Fetch Slot details
  const { data: slot, error: slotError } = await supabase
    .from('delivery_slots')
    .select('*')
    .eq('id', slotId)
    .single();

  if (slotError || !slot) {
    res.status(400);
    throw new Error('Invalid delivery slot.');
  }

  // 3. Re-calculate authoritative price from database
  const availabilityIds = items.map((i) => i.menuAvailabilityId || i.menu_availability_id || i.id);
  const { data: dbItems } = await supabase
    .from('menu_availability')
    .select('id, price, menu_item_id, menu_items(name)')
    .in('id', availabilityIds);

  const priceMap = new Map((dbItems || []).map((x) => [x.id, x]));

  let subtotal = 0;
  const orderLineItems = [];

  for (const item of items) {
    const availId = item.menuAvailabilityId || item.menu_availability_id || item.id;
    const dbItem = priceMap.get(availId);
    if (!dbItem) {
      res.status(400);
      throw new Error(`Food item with ID ${availId} is not available in today's menu.`);
    }

    const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
    const unitPrice = parseFloat(dbItem.price);
    const lineSubtotal = unitPrice * qty;

    subtotal += lineSubtotal;
    orderLineItems.push({
      menu_availability_id: dbItem.id,
      menu_item_id: dbItem.menu_item_id,
      item_name: dbItem.menu_items?.name || 'Meal Item',
      quantity: qty,
      unit_price: unitPrice,
      subtotal: lineSubtotal,
    });
  }

  const deliveryFee = 0.0;
  const totalAmount = parseFloat((subtotal + deliveryFee).toFixed(2));

  // 4. Generate unique Order Number
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `HF-${targetDate.replace(/-/g, '')}-${randomSuffix}`;

  // 5. Insert Order
  const initialStatus = paymentMethod === 'online' ? 'pending_payment' : 'confirmed';

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert([
      {
        order_number: orderNumber,
        user_id: userId,
        address_id: addressId || null,
        delivery_address_text: deliveryAddressText,
        landmark_or_pg: landmarkOrPg,
        delivery_date: targetDate,
        slot_id: slot.id,
        slot_name: slot.name,
        subtotal,
        delivery_fee: deliveryFee,
        total_amount: totalAmount,
        payment_method: (paymentMethod || 'cod').toLowerCase(),
        payment_status: (paymentMethod || 'cod').toLowerCase() === 'online' ? 'pending' : 'pending',
        order_status: initialStatus,
        notes: notes || '',
      },
    ])
    .select()
    .single();

  if (orderError) {
    res.status(400);
    throw new Error(`Failed to place order: ${orderError.message}`);
  }

  // 6. Insert Order Items
  const itemsWithOrderId = orderLineItems.map((li) => ({ ...li, order_id: order.id }));
  await supabase.from('order_items').insert(itemsWithOrderId);

  res.status(201).json({
    success: true,
    message: 'Order placed successfully!',
    order: {
      ...order,
      items: itemsWithOrderId,
    },
  });
});

/**
 * @desc   Get customer's orders
 * @route  GET /orders
 */
const getCustomerOrders = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const { data: orders, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: orders.length, orders });
});

/**
 * @desc   Get single order details
 * @route  GET /orders/:id
 */
const getOrderDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  let query = supabase.from('orders').select('*, order_items(*), delivery_assignments(*)');

  if (!isNaN(id)) {
    query = query.eq('id', id);
  } else {
    query = query.eq('order_number', id);
  }

  const { data: order, error } = await query.single();

  if (error || !order) {
    res.status(404);
    throw new Error('Order not found.');
  }

  res.status(200).json({ success: true, order });
});

/**
 * @desc   Request order cancellation (Customer)
 * @route  POST /orders/:id/cancel
 */
const cancelCustomerOrder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !order) {
    res.status(404);
    throw new Error('Order not found.');
  }

  // Cancellation rule: only allow if status is 'pending_payment' or 'confirmed'
  if (!['pending_payment', 'confirmed'].includes(order.order_status)) {
    res.status(400);
    throw new Error(`Cannot cancel order in '${order.order_status}' status. Food is already being prepared or out for delivery.`);
  }

  const { data: updatedOrder } = await supabase
    .from('orders')
    .update({ order_status: 'cancelled', cancellation_reason: reason || 'Customer requested cancellation' })
    .eq('id', id)
    .select()
    .single();

  res.status(200).json({ success: true, message: 'Order cancelled successfully', order: updatedOrder });
});

/**
 * @desc   Get live order tracking status
 * @route  GET /orders/:id/tracking
 */
const getOrderTracking = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: order, error } = await supabase
    .from('orders')
    .select('id, order_number, order_status, delivery_date, slot_name, landmark_or_pg, created_at')
    .eq('id', id)
    .single();

  if (error || !order) {
    res.status(404);
    throw new Error('Order not found.');
  }

  // Progression steps mapping for frontend UI stepper
  const steps = [
    { key: 'confirmed', label: 'Order Confirmed', completed: true },
    { key: 'preparing', label: 'Cooking in Kitchen', completed: ['preparing', 'ready_for_delivery', 'out_for_delivery', 'delivered'].includes(order.order_status) },
    { key: 'ready_for_delivery', label: 'Packed & Ready', completed: ['ready_for_delivery', 'out_for_delivery', 'delivered'].includes(order.order_status) },
    { key: 'out_for_delivery', label: 'Out for Delivery', completed: ['out_for_delivery', 'delivered'].includes(order.order_status) },
    { key: 'delivered', label: 'Delivered', completed: order.order_status === 'delivered' },
  ];

  res.status(200).json({
    success: true,
    currentStatus: order.order_status,
    orderNumber: order.order_number,
    slotName: order.slot_name,
    steps,
  });
});

// ====================================================
// 2. ADMIN FACING ENDPOINTS
// ====================================================

const getAllOrdersAdmin = asyncHandler(async (req, res) => {
  const { date, slot_id, status } = req.query;

  let query = supabase
    .from('orders')
    .select('*, order_items(*), delivery_assignments(*), payments(*)')
    .order('created_at', { ascending: false });

  if (date) query = query.eq('delivery_date', date);
  if (slot_id) query = query.eq('slot_id', slot_id);
  if (status) query = query.eq('order_status', status);

  const { data: orders, error } = await query;

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: orders.length, orders });
});

const getTodayOrdersAdmin = asyncHandler(async (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  const { data: orders, error } = await supabase
    .from('orders')
    .select('*, order_items(*), delivery_assignments(*), payments(*)')
    .eq('delivery_date', today)
    .order('created_at', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: orders.length, orders });
});

const getOrderByIdAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: order, error } = await supabase
    .from('orders')
    .select('*, order_items(*), delivery_assignments(*), payments(*)')
    .eq('id', id)
    .single();

  if (error || !order) {
    res.status(404);
    throw new Error('Order not found.');
  }

  res.status(200).json({ success: true, order });
});

const updateOrderStatusAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { order_status, payment_status } = req.body;

  const validStatuses = [
    'pending_payment',
    'confirmed',
    'preparing',
    'ready_for_delivery',
    'out_for_delivery',
    'delivered',
    'cancelled',
    'delivery_failed',
  ];

  if (order_status && !validStatuses.includes(order_status)) {
    res.status(400);
    throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
  }

  const updates = {};
  if (order_status) updates.order_status = order_status;
  if (payment_status) updates.payment_status = payment_status;

  const { data: order, error } = await supabase
    .from('orders')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !order) {
    res.status(400);
    throw new Error('Failed to update order status.');
  }

  res.status(200).json({ success: true, message: `Status updated to ${order.order_status}`, order });
});

const cancelOrderAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  const { data: order } = await supabase
    .from('orders')
    .update({ order_status: 'cancelled', cancellation_reason: reason || 'Cancelled by Admin' })
    .eq('id', id)
    .select()
    .single();

  res.status(200).json({ success: true, message: 'Order cancelled by admin', order });
});

module.exports = {
  placeOrder,
  getCustomerOrders,
  getOrderDetails,
  cancelCustomerOrder,
  getOrderTracking,
  getAllOrdersAdmin,
  getTodayOrdersAdmin,
  getOrderByIdAdmin,
  updateOrderStatusAdmin,
  cancelOrderAdmin,
};
