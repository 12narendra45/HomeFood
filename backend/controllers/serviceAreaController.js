/**
 * controllers/serviceAreaController.js
 * ----------------------------------------------------
 * Service Areas & Delivery Slots Management (Customer & Admin)
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

// ====================================================
// 1. CUSTOMER FACING ENDPOINTS
// ====================================================

/**
 * @desc   Get all available delivery areas
 * @route  GET /service-areas
 */
const getServiceAreas = asyncHandler(async (req, res) => {
  const { data: areas, error } = await supabase
    .from('service_areas')
    .select('*')
    .eq('is_active', true)
    .order('area_name', { ascending: true });

  if (error) {
    res.status(400);
    throw new Error(`Failed to fetch service areas: ${error.message}`);
  }

  res.status(200).json({ success: true, count: areas.length, areas });
});

/**
 * @desc   Check whether a pincode or address is serviceable
 * @route  GET /service-areas/check
 * @query  pincode, area
 */
const checkServiceArea = asyncHandler(async (req, res) => {
  const { pincode, area } = req.query;

  if (!pincode && !area) {
    res.status(400);
    throw new Error('Please provide pincode or area name to verify serviceability.');
  }

  let query = supabase.from('service_areas').select('*').eq('is_active', true);

  if (pincode) query = query.eq('pincode', pincode);
  if (area) query = query.ilike('area_name', `%${area}%`);

  const { data, error } = await query;

  const isServiceable = !error && data && data.length > 0;

  res.status(200).json({
    success: true,
    is_serviceable: isServiceable,
    area_details: isServiceable ? data[0] : null,
    message: isServiceable
      ? 'Great news! We deliver delicious homemade meals to your location.'
      : 'Sorry, we currently deliver only to selected Vijayawada pilot clusters. We are expanding soon!',
  });
});

/**
 * @desc   Get available delivery slots
 * @route  GET /delivery-slots
 */
const getDeliverySlots = asyncHandler(async (req, res) => {
  const { data: slots, error } = await supabase
    .from('delivery_slots')
    .select('*')
    .eq('is_active', true)
    .order('start_time', { ascending: true });

  if (error) {
    res.status(400);
    throw new Error(`Failed to fetch delivery slots: ${error.message}`);
  }

  res.status(200).json({ success: true, count: slots.length, slots });
});

/**
 * @desc   Get slot details by ID
 * @route  GET /delivery-slots/:id
 */
const getDeliverySlotById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: slot, error } = await supabase
    .from('delivery_slots')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !slot) {
    res.status(404);
    throw new Error('Delivery slot not found.');
  }

  res.status(200).json({ success: true, slot });
});

// ====================================================
// 2. ADMIN FACING ENDPOINTS
// ====================================================

const createServiceArea = asyncHandler(async (req, res) => {
  const { area_name, pincode, delivery_fee, min_order_amount } = req.body;

  const { data, error } = await supabase
    .from('service_areas')
    .insert([{ area_name, pincode, delivery_fee: delivery_fee || 0, min_order_amount: min_order_amount || 50 }])
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to add service area: ${error.message}`);
  }

  res.status(201).json({ success: true, message: 'Service area added', area: data });
});

const updateServiceArea = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const { data, error } = await supabase
    .from('service_areas')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    res.status(400);
    throw new Error('Failed to update service area.');
  }

  res.status(200).json({ success: true, message: 'Service area updated', area: data });
});

const deleteServiceArea = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await supabase.from('service_areas').update({ is_active: false }).eq('id', id);

  res.status(200).json({ success: true, message: 'Service area deactivated' });
});

const createDeliverySlot = asyncHandler(async (req, res) => {
  const { name, slot_type, start_time, end_time, cutoff_time, max_capacity } = req.body;

  const { data, error } = await supabase
    .from('delivery_slots')
    .insert([{ name, slot_type, start_time, end_time, cutoff_time, max_capacity: max_capacity || 50 }])
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to create delivery slot: ${error.message}`);
  }

  res.status(201).json({ success: true, message: 'Delivery slot created', slot: data });
});

const updateDeliverySlot = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const { data, error } = await supabase
    .from('delivery_slots')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    res.status(400);
    throw new Error('Failed to update delivery slot.');
  }

  res.status(200).json({ success: true, message: 'Delivery slot updated', slot: data });
});

const deleteDeliverySlot = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await supabase.from('delivery_slots').update({ is_active: false }).eq('id', id);

  res.status(200).json({ success: true, message: 'Delivery slot deactivated' });
});

module.exports = {
  getServiceAreas,
  checkServiceArea,
  getDeliverySlots,
  getDeliverySlotById,
  createServiceArea,
  updateServiceArea,
  deleteServiceArea,
  createDeliverySlot,
  updateDeliverySlot,
  deleteDeliverySlot,
};
