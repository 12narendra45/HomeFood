/**
 * routes/paymentRoutes.js
 * ----------------------------------------------------
 * /payments/* and /webhooks/* Endpoints
 */

const express = require('express');
const paymentRouter = express.Router();
const webhookRouter = express.Router();

const {
  createPaymentOrder,
  verifyPayment,
  getPaymentDetails,
  handlePaymentWebhook,
} = require('../controllers/paymentController');

// /payments
paymentRouter.post('/create-order', createPaymentOrder);
paymentRouter.post('/verify', verifyPayment);
paymentRouter.get('/:id', getPaymentDetails);

// /webhooks/payments
webhookRouter.post('/payments', handlePaymentWebhook);

module.exports = {
  paymentRouter,
  webhookRouter,
};
