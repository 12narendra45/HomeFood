/**
 * controllers/deliveryController.js
 * ----------------------------------------------------
 * Delivery Staff Assignments & Route Fulfillment
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

// ====================================================
// 1. DELIVERY STAFF FACING ENDPOINTS
// ====================================================

/**
 * @desc   Get logged-in delivery staff's assignments
 * @route  GET /delivery/my-assignments
 */
const getMyAssignments = asyncHandler(async (req, res) => {
  const staffId = req.user.id;

  const { data: assignments, error } = await supabase
    .from('delivery_assignments')
    .select('*, orders(id, order_number, delivery_address_text, landmark_or_pg, delivery_date, slot_name, order_status, total_amount, payment_method, payment_status)')
    .eq('delivery_staff_id', staffId)
    .order('assigned_at', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: assignments.length, assignments });
});

/**
 * @desc   Get assignment details
 * @route  GET /delivery/assignments/:id
 */
const getAssignmentDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: assignment, error } = await supabase
    .from('delivery_assignments')
    .select('*, orders(*, order_items(*))')
    .eq('id', id)
    .single();

  if (error || !assignment) {
    res.status(404);
    throw new Error('Assignment not found.');
  }

  res.status(200).json({ success: true, assignment });
});

/**
 * @desc   Update delivery status ('picked_up', 'delivered', 'failed')
 * @route  PATCH /delivery/assignments/:id/status
 */
const updateDeliveryStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, notes } = req.body;

  const validStatuses = ['assigned', 'picked_up', 'delivered', 'failed'];
  if (!validStatuses.includes(status)) {
    res.status(400);
    throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
  }

  const { data: assignment, error } = await supabase
    .from('delivery_assignments')
    .update({ status, notes, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error || !assignment) {
    res.status(400);
    throw new Error('Failed to update assignment.');
  }

  // Sync corresponding order status
  let orderStatus = 'out_for_delivery';
  if (status === 'delivered') orderStatus = 'delivered';
  if (status === 'failed') orderStatus = 'delivery_failed';

  await supabase
    .from('orders')
    .update({ order_status: orderStatus })
    .eq('id', assignment.order_id);

  res.status(200).json({ success: true, message: `Delivery status updated to ${status}`, assignment });
});

// ====================================================
// 2. ADMIN FACING ENDPOINTS
// ====================================================

/**
 * @desc   Assign order to delivery staff
 * @route  POST /admin/delivery/assignments
 */
const assignOrderToStaffAdmin = asyncHandler(async (req, res) => {
  const { orderId, deliveryStaffId, notes } = req.body;

  const { data: assignment, error } = await supabase
    .from('delivery_assignments')
    .insert([
      {
        order_id: orderId,
        delivery_staff_id: deliveryStaffId,
        notes: notes || '',
        status: 'assigned',
      },
    ])
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to assign order: ${error.message}`);
  }

  // Update order status to out_for_delivery
  await supabase
    .from('orders')
    .update({ order_status: 'out_for_delivery' })
    .eq('id', orderId);

  res.status(201).json({ success: true, message: 'Order assigned to delivery driver', assignment });
});

/**
 * @desc   View all delivery assignments
 * @route  GET /admin/delivery/assignments
 */
const getAllAssignmentsAdmin = asyncHandler(async (req, res) => {
  const { data: assignments, error } = await supabase
    .from('delivery_assignments')
    .select('*, orders(order_number, delivery_date, slot_name, landmark_or_pg), users(name, phone)')
    .order('assigned_at', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: assignments.length, assignments });
});

module.exports = {
  getMyAssignments,
  getAssignmentDetails,
  updateDeliveryStatus,
  assignOrderToStaffAdmin,
  getAllAssignmentsAdmin,
};
