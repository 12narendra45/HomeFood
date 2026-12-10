/**
 * routes/deliveryRoutes.js
 * ----------------------------------------------------
 * /delivery/* Endpoints (Delivery Staff)
 */

const express = require('express');
const router = express.Router();
const {
  getMyAssignments,
  getAssignmentDetails,
  updateDeliveryStatus,
  updateAssignmentLocation,
  updateOrderDriverLocation,
} = require('../controllers/deliveryController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// 🔒 STRICT BACKEND RBAC: Requires 'delivery_staff' or 'admin' role!
router.use(protect);
router.use(authorize('delivery_staff', 'admin'));

router.get('/my-assignments', getMyAssignments);
router.get('/assignments/:id', getAssignmentDetails);
router.patch('/assignments/:id/status', updateDeliveryStatus);
router.patch('/assignments/:id/location', updateAssignmentLocation);
router.patch('/orders/:orderId/location', updateOrderDriverLocation);

module.exports = router;
