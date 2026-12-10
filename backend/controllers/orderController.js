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

function parseCoord(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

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
    slotName,
    items, // [ { menuAvailabilityId, quantity } ]
    paymentMethod,
    markAsPaid,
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

  // 1. Fetch Address Details & Delivery Fee
  let deliveryAddressText = 'Individual Home Delivery';
  let landmarkOrPg = null;
  let deliveryLat = parseCoord(req.body.deliveryLat);
  let deliveryLng = parseCoord(req.body.deliveryLng);
  let deliveryFee = 0.0;

  if (addressId) {
    const { data: address } = await supabase
      .from('user_addresses')
      .select('*')
      .eq('id', addressId)
      .single();

    if (address) {
      deliveryAddressText = address.address_line;
      landmarkOrPg = address.landmark_or_pg;
      if (deliveryLat === null) deliveryLat = parseCoord(address.latitude);
      if (deliveryLng === null) deliveryLng = parseCoord(address.longitude);

      if (address.pincode) {
        const { data: area } = await supabase
          .from('service_areas')
          .select('delivery_fee')
          .eq('pincode', address.pincode)
          .eq('is_active', true)
          .maybeSingle();

        if (area) {
          deliveryFee = parseFloat(area.delivery_fee) || 0.0;
        }
      }
    }
  } else if (req.body.deliveryAddressText) {
    deliveryAddressText = req.body.deliveryAddressText;
    landmarkOrPg = req.body.landmarkOrPg || null;
  }

  // 2. Fetch Slot details (allow optional null slotId for direct / next-batch bookings)
  let slot = { id: null, name: slotName || 'Next Kitchen Batch' };
  if (slotId) {
    const { data: dbSlot, error: slotError } = await supabase
      .from('delivery_slots')
      .select('*')
      .eq('id', slotId)
      .single();

    if (slotError || !dbSlot) {
      res.status(400);
      throw new Error('Invalid delivery slot.');
    }
    slot = dbSlot;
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

  const totalAmount = parseFloat((subtotal + deliveryFee).toFixed(2));

  // 4. Generate unique Order Number
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `HF-${targetDate.replace(/-/g, '')}-${randomSuffix}`;

  // 5. Insert Order
  const normalizedMethod = (paymentMethod || 'cod').toLowerCase();
  const isDirectPaid = Boolean(markAsPaid);
  const initialStatus =
    isDirectPaid || normalizedMethod !== 'online' ? 'confirmed' : 'pending_payment';
  const initialPaymentStatus = isDirectPaid ? 'paid' : 'pending';

  const baseOrderRow = {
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
    payment_method: normalizedMethod,
    payment_status: initialPaymentStatus,
    order_status: initialStatus,
    notes: notes || '',
  };

  const orderRowWithCoords =
    deliveryLat !== null && deliveryLng !== null
      ? { ...baseOrderRow, delivery_lat: deliveryLat, delivery_lng: deliveryLng }
      : baseOrderRow;

  let { data: order, error: orderError } = await supabase
    .from('orders')
    .insert([orderRowWithCoords])
    .select()
    .single();

  if (orderError && /delivery_lat|delivery_lng|column/i.test(orderError.message || '')) {
    const retry = await supabase.from('orders').insert([baseOrderRow]).select().single();
    order = retry.data;
    orderError = retry.error;
  }

  if (orderError) {
    res.status(400);
    throw new Error(`Failed to place order: ${orderError.message}`);
  }

  // 6. Insert Order Items
  const itemsWithOrderId = orderLineItems.map((li) => ({ ...li, order_id: order.id }));
  await supabase.from('order_items').insert(itemsWithOrderId);

  // 7. Record captured payment entry immediately when direct/test paid checkout is used
  if (isDirectPaid) {
    await supabase.from('payments').insert([
      {
        order_id: order.id,
        user_id: userId,
        amount: totalAmount,
        method: normalizedMethod,
        gateway_order_id: `direct_order_${Date.now()}`,
        gateway_payment_id: `direct_paid_${Date.now()}`,
        status: 'captured',
      },
    ]);
  }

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
    .select('*')
    .eq('id', id)
    .single();

  if (error || !order) {
    res.status(404);
    throw new Error('Order not found.');
  }

  // Resolve customer drop coordinates (order snapshot -> linked user_addresses fallback)
  let dropLat = parseCoord(order.delivery_lat);
  let dropLng = parseCoord(order.delivery_lng);
  if ((dropLat === null || dropLng === null) && order.address_id) {
    const { data: addr } = await supabase
      .from('user_addresses')
      .select('latitude, longitude')
      .eq('id', order.address_id)
      .maybeSingle();
    if (addr) {
      dropLat = parseCoord(addr.latitude);
      dropLng = parseCoord(addr.longitude);
    }
  }

  // Resolve Kitchen origin coordinates from business_settings (or graceful offset near drop)
  let kitchenLat = null;
  let kitchenLng = null;
  const { data: kSettings } = await supabase
    .from('business_settings')
    .select('setting_key, setting_value')
    .in('setting_key', ['kitchen_lat', 'kitchen_lng']);

  (kSettings || []).forEach((row) => {
    if (row.setting_key === 'kitchen_lat') kitchenLat = parseCoord(row.setting_value);
    if (row.setting_key === 'kitchen_lng') kitchenLng = parseCoord(row.setting_value);
  });

  if (kitchenLat === null || kitchenLng === null) {
    kitchenLat = dropLat !== null ? Number((dropLat - 0.012).toFixed(6)) : 16.5062;
    kitchenLng = dropLng !== null ? Number((dropLng - 0.014).toFixed(6)) : 80.648;
  }

  // Resolve active delivery assignment & driver live coordinates
  let riderLocation = null;
  const { data: assignment } = await supabase
    .from('delivery_assignments')
    .select('*, users(name, phone)')
    .eq('order_id', id)
    .order('assigned_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (assignment) {
    riderLocation = {
      assignmentId: assignment.id,
      status: assignment.status,
      driverName: assignment.users?.name || 'Kitchen Delivery Partner',
      driverPhone: assignment.users?.phone || null,
      lat: parseCoord(assignment.driver_lat),
      lng: parseCoord(assignment.driver_lng),
      updatedAt: assignment.location_updated_at || assignment.updated_at || null,
    };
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
    deliveryLocation: {
      lat: dropLat,
      lng: dropLng,
      address: order.delivery_address_text,
      landmark: order.landmark_or_pg,
    },
    kitchenLocation: {
      lat: kitchenLat,
      lng: kitchenLng,
    },
    riderLocation,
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
    .select('*, users(id, name, phone), order_items(*), delivery_assignments(*, users(name, phone)), payments(*)')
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
    .select('*, users(id, name, phone), order_items(*), delivery_assignments(*, users(name, phone)), payments(*)')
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
    .select('*, users(id, name, phone), order_items(*), delivery_assignments(*, users(name, phone)), payments(*)')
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
