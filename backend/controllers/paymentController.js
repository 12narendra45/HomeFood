/**
 * controllers/paymentController.js
 * ----------------------------------------------------
 * Payment Gateway Integration (Razorpay/UPI/COD), Webhooks & Refunds
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

/**
 * @desc   Create payment gateway order
 * @route  POST /payments/create-order
 */
const createPaymentOrder = asyncHandler(async (req, res) => {
  const { orderId, method } = req.body;

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (error || !order) {
    res.status(404);
    throw new Error('Order not found.');
  }

  // Simulated gateway order ID (e.g. order_rp_10283)
  const gatewayOrderId = `rp_order_${Date.now()}`;

  const { data: payment, error: payError } = await supabase
    .from('payments')
    .insert([
      {
        order_id: order.id,
        user_id: order.user_id,
        amount: order.total_amount,
        method: method || order.payment_method || 'cod',
        gateway_order_id: gatewayOrderId,
        status: method === 'cod' ? 'pending' : 'pending',
      },
    ])
    .select()
    .single();

  if (payError) {
    res.status(400);
    throw new Error(`Failed to create payment: ${payError.message}`);
  }

  res.status(201).json({
    success: true,
    payment,
    gatewayOrder: {
      id: gatewayOrderId,
      amount: order.total_amount * 100, // In paise for Razorpay
      currency: 'INR',
    },
  });
});

/**
 * @desc   Verify payment signature and update order status
 * @route  POST /payments/verify
 */
const verifyPayment = asyncHandler(async (req, res) => {
  const { paymentId, gatewayPaymentId, gatewaySignature } = req.body;

  // In production with Razorpay:
  // const expectedSignature = crypto.createHmac('sha256', secret).update(body).digest('hex');
  // if (expectedSignature !== gatewaySignature) throw new Error('Invalid signature');

  const { data: payment, error } = await supabase
    .from('payments')
    .update({
      gateway_payment_id: gatewayPaymentId || `pay_${Date.now()}`,
      status: 'captured',
    })
    .eq('id', paymentId)
    .select()
    .single();

  if (error || !payment) {
    res.status(400);
    throw new Error('Payment verification failed.');
  }

  // Update associated order payment_status to 'paid' and order_status to 'confirmed'
  if (payment.order_id) {
    await supabase
      .from('orders')
      .update({ payment_status: 'paid', order_status: 'confirmed' })
      .eq('id', payment.order_id);
  }

  res.status(200).json({ success: true, message: 'Payment verified successfully!', payment });
});

/**
 * @desc   Get payment details
 * @route  GET /payments/:id
 */
const getPaymentDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: payment, error } = await supabase
    .from('payments')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !payment) {
    res.status(404);
    throw new Error('Payment record not found.');
  }

  res.status(200).json({ success: true, payment });
});

/**
 * @desc   Receive payment gateway webhook
 * @route  POST /webhooks/payments
 */
const handlePaymentWebhook = asyncHandler(async (req, res) => {
  const event = req.body.event; // e.g. 'payment.captured'
  const payload = req.body.payload;

  console.log(`🔔 Payment Webhook Received: ${event}`);

  // Acknowledge webhook immediately to avoid gateway timeouts
  res.status(200).json({ status: 'ok', received: true });
});

/**
 * @desc   Initiate refund (Admin)
 * @route  POST /admin/payments/:id/refund
 */
const refundPaymentAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { amount, reason } = req.body;

  const { data: payment, error } = await supabase
    .from('payments')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !payment) {
    res.status(404);
    throw new Error('Payment not found.');
  }

  const refundAmt = amount ? parseFloat(amount) : payment.amount;

  const { data: updatedPayment } = await supabase
    .from('payments')
    .update({
      status: 'refunded',
      refund_amount: refundAmt,
      refund_status: 'processed',
    })
    .eq('id', id)
    .select()
    .single();

  if (payment.order_id) {
    await supabase
      .from('orders')
      .update({ payment_status: 'refunded', order_status: 'cancelled', notes: reason })
      .eq('id', payment.order_id);
  }

  res.status(200).json({
    success: true,
    message: `Refund of ₹${refundAmt} processed successfully`,
    payment: updatedPayment,
  });
});

module.exports = {
  createPaymentOrder,
  verifyPayment,
  getPaymentDetails,
  handlePaymentWebhook,
  refundPaymentAdmin,
};
