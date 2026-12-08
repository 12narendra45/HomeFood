/**
 * routes/orderRoutes.js
 * ----------------------------------------------------
 * /orders/* Endpoints (Customer Facing)
 */

const express = require('express');
const router = express.Router();
const {
  placeOrder,
  getCustomerOrders,
  getOrderDetails,
  cancelCustomerOrder,
  getOrderTracking,
} = require('../controllers/orderController');
const { protect } = require('../middlewares/authMiddleware');

router.route('/')
  .post(protect, placeOrder)
  .get(protect, getCustomerOrders);

router.get('/:id', getOrderDetails);
router.post('/:id/cancel', protect, cancelCustomerOrder);
router.get('/:id/tracking', getOrderTracking);

module.exports = router;
