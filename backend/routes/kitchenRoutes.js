/**
 * routes/kitchenRoutes.js
 * ----------------------------------------------------
 * /kitchen/* Endpoints (Cook & Kitchen Staff)
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middlewares/authMiddleware');
const {
  getKitchenOrders,
  getProductionSummary,
  getKitchenOrderById,
  updateKitchenOrderStatus,
} = require('../controllers/kitchenController');

// 🔒 STRICT BACKEND RBAC: Requires 'kitchen_staff' or 'admin' role!
router.use(protect);
router.use(authorize('kitchen_staff', 'admin'));

router.get('/orders', getKitchenOrders);
router.get('/production-summary', getProductionSummary);
router.get('/orders/:id', getKitchenOrderById);
router.patch('/orders/:id/status', updateKitchenOrderStatus);

module.exports = router;
