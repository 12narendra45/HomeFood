/**
 * controllers/checkoutController.js
 * ----------------------------------------------------
 * Cart & Checkout Server-Side Price Calculation & Validation
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

/**
 * @desc   Calculate item total, delivery fee and final amount
 * @route  POST /checkout/quote
 * @body   { addressId, deliveryDate, slotId, items: [ { menuAvailabilityId, quantity } ] }
 */
const calculateQuote = asyncHandler(async (req, res) => {
  const { addressId, deliveryDate, slotId, items } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    res.status(400);
    throw new Error('Cart is empty. Please select food items.');
  }

  // 1. Fetch live prices from `menu_availability` joined with `menu_items`
  const availabilityIds = items.map((i) => i.menuAvailabilityId || i.id);

  const { data: dbItems, error: itemsError } = await supabase
    .from('menu_availability')
    .select(`
      id,
      price,
      available_quantity,
      is_available,
      menu_items(id, name)
    `)
    .in('id', availabilityIds);

  if (itemsError || !dbItems || dbItems.length === 0) {
    res.status(400);
    throw new Error('Failed to verify item prices from database.');
  }

  const itemMap = new Map();
  dbItems.forEach((di) => itemMap.set(di.id, di));

  let itemTotal = 0;
  const pricedItems = [];

  for (const item of items) {
    const availId = item.menuAvailabilityId || item.id;
    const dbItem = itemMap.get(availId);
    if (!dbItem || !dbItem.is_available) {
      res.status(400);
      throw new Error(`Item ${availId} is currently unavailable.`);
    }

    const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
    const unitPrice = parseFloat(dbItem.price);
    const subtotal = unitPrice * qty;

    itemTotal += subtotal;

    pricedItems.push({
      menuAvailabilityId: dbItem.id,
      menuItemId: dbItem.menu_items?.id,
      foodName: dbItem.menu_items?.name,
      quantity: qty,
      unitPrice,
      subtotal,
    });
  }

  // 2. Calculate Delivery Fee from Service Area
  let deliveryFee = 0.0;
  if (addressId) {
    const { data: address } = await supabase
      .from('user_addresses')
      .select('pincode')
      .eq('id', addressId)
      .single();

    if (address) {
      const { data: area } = await supabase
        .from('service_areas')
        .select('delivery_fee, min_order_amount')
        .eq('pincode', address.pincode)
        .eq('is_active', true)
        .single();

      if (area) {
        deliveryFee = parseFloat(area.delivery_fee) || 0.0;
      }
    }
  }

  const finalAmount = parseFloat((itemTotal + deliveryFee).toFixed(2));

  res.status(200).json({
    success: true,
    quote: {
      deliveryDate: deliveryDate || new Date().toISOString().split('T')[0],
      slotId,
      itemTotal: parseFloat(itemTotal.toFixed(2)),
      deliveryFee,
      finalAmount,
      items: pricedItems,
    },
  });
});

/**
 * @desc   Validate address, slot and food availability
 * @route  POST /checkout/validate
 */
const validateCheckout = asyncHandler(async (req, res) => {
  const { addressId, deliveryDate, slotId, items } = req.body;
  const errors = [];

  const targetDate = deliveryDate || new Date().toISOString().split('T')[0];

  // 1. Validate Address
  if (addressId) {
    const { data: address } = await supabase
      .from('user_addresses')
      .select('pincode, address_line')
      .eq('id', addressId)
      .single();

    if (!address) {
      errors.push('Selected delivery address does not exist.');
    } else {
      const { data: area } = await supabase
        .from('service_areas')
        .select('*')
        .eq('pincode', address.pincode)
        .eq('is_active', true)
        .single();

      if (!area) {
        errors.push(`We do not yet deliver to pincode ${address.pincode}. Serviceable only in Vijayawada pilot clusters.`);
      }
    }
  }

  // 2. Validate Slot & Cut-Off Time
  if (slotId) {
    const { data: slot } = await supabase
      .from('delivery_slots')
      .select('*')
      .eq('id', slotId)
      .single();

    if (!slot || !slot.is_active) {
      errors.push('Selected delivery slot is inactive or not found.');
    } else {
      // Check cutoff if ordering for today
      const todayStr = new Date().toISOString().split('T')[0];
      if (targetDate === todayStr) {
        const [cutoffHour, cutoffMinute] = slot.cutoff_time.split(':').map(Number);
        const now = new Date();
        const cutoff = new Date();
        cutoff.setHours(cutoffHour, cutoffMinute, 0, 0);

        if (now > cutoff) {
          errors.push(`The cutoff time (${slot.cutoff_time}) for ${slot.name} has passed for today. Please choose an upcoming slot or order for tomorrow.`);
        }
      }

      // Check slot capacity
      const { count: orderCount } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('delivery_date', targetDate)
        .eq('slot_id', slotId)
        .neq('order_status', 'cancelled');

      if (orderCount >= (slot.max_capacity || 50)) {
        errors.push(`This delivery slot has reached maximum kitchen capacity (${slot.max_capacity} meals).`);
      }
    }
  }

  // 3. Validate Food Items & Stock
  if (items && Array.isArray(items)) {
    const ids = items.map((i) => i.menuAvailabilityId);
    const { data: dbItems } = await supabase
      .from('menu_availability')
      .select('id, available_quantity, is_available')
      .in('id', ids);

    const map = new Map((dbItems || []).map((x) => [x.id, x]));

    for (const item of items) {
      const dbItem = map.get(item.menuAvailabilityId);
      if (!dbItem || !dbItem.is_available) {
        errors.push(`Food item ${item.menuAvailabilityId} is sold out or unavailable.`);
      } else if (dbItem.available_quantity < item.quantity) {
        errors.push(`Only ${dbItem.available_quantity} portions available for item ${item.menuAvailabilityId}.`);
      }
    }
  }

  const isValid = errors.length === 0;

  res.status(200).json({
    success: isValid,
    isValid,
    errors,
    message: isValid ? 'Checkout requirements satisfied' : 'Validation issues detected',
  });
});

module.exports = {
  calculateQuote,
  validateCheckout,
};
