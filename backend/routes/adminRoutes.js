/**
 * routes/adminRoutes.js
 * ----------------------------------------------------
 * /admin/* Endpoints
 * 
 * Consolidates all Admin management APIs cleanly:
 * - /admin/service-areas
 * - /admin/delivery-slots
 * - /admin/menu
 * - /admin/menu/availability
 * - /admin/orders
 * - /admin/payments/:id/refund
 * - /admin/subscription-plans
 * - /admin/subscriptions
 * - /admin/delivery/assignments
 * - /admin/dashboard/summary
 * - /admin/customers
 * - /admin/reports/sales & /admin/reports/products
 * - /admin/expenses
 * - /admin/settings
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middlewares/authMiddleware');

// 🔒 STRICT BACKEND RBAC: Every /admin/* endpoint requires valid JWT and 'admin' role!
router.use(protect);
router.use(authorize('admin'));

const {
  createServiceArea,
  updateServiceArea,
  deleteServiceArea,
  createDeliverySlot,
  updateDeliverySlot,
  deleteDeliverySlot,
} = require('../controllers/serviceAreaController');

const {
  createMenuItem,
  getAllMenuItemsAdmin,
  updateMenuItem,
  deleteMenuItem,
  uploadMenuImage,
  addDailyAvailability,
  updateDailyAvailability,
  removeDailyAvailability,
} = require('../controllers/menuController');

const {
  getAllOrdersAdmin,
  getTodayOrdersAdmin,
  getOrderByIdAdmin,
  updateOrderStatusAdmin,
  cancelOrderAdmin,
} = require('../controllers/orderController');

const { refundPaymentAdmin } = require('../controllers/paymentController');

const {
  createSubscriptionPlanAdmin,
  updateSubscriptionPlanAdmin,
  getAllSubscriptionsAdmin,
  updateSubscriptionStatusAdmin,
} = require('../controllers/subscriptionController');

const {
  assignOrderToStaffAdmin,
  getAllAssignmentsAdmin,
} = require('../controllers/deliveryController');

const {
  getDashboardSummary,
  getCustomers,
  getCustomerDetails,
  getSalesReport,
  getProductReport,
  getExpenses,
  addExpense,
  updateExpense,
  deleteExpense,
  getSettings,
  updateSettings,
  updateUserRole,
} = require('../controllers/adminController');

// 1. Service Areas
router.post('/service-areas', createServiceArea);
router.patch('/service-areas/:id', updateServiceArea);
router.delete('/service-areas/:id', deleteServiceArea);

// 2. Delivery Slots
router.post('/delivery-slots', createDeliverySlot);
router.patch('/delivery-slots/:id', updateDeliverySlot);
router.delete('/delivery-slots/:id', deleteDeliverySlot);

// 3. Menu & Daily Availability
router.post('/menu/upload-image', uploadMenuImage);
router.post('/menu', createMenuItem);
router.get('/menu', getAllMenuItemsAdmin);
router.patch('/menu/:id', updateMenuItem);
router.delete('/menu/:id', deleteMenuItem);

router.post('/menu/availability', addDailyAvailability);
router.patch('/menu/availability/:id', updateDailyAvailability);
router.delete('/menu/availability/:id', removeDailyAvailability);

// 4. Orders
router.get('/orders', getAllOrdersAdmin);
router.get('/orders/today', getTodayOrdersAdmin);
router.get('/orders/:id', getOrderByIdAdmin);
router.patch('/orders/:id/status', updateOrderStatusAdmin);
router.post('/orders/:id/cancel', cancelOrderAdmin);

// 5. Payments
router.post('/payments/:id/refund', refundPaymentAdmin);

// 6. Subscriptions
router.post('/subscription-plans', createSubscriptionPlanAdmin);
router.patch('/subscription-plans/:id', updateSubscriptionPlanAdmin);
router.get('/subscriptions', getAllSubscriptionsAdmin);
router.patch('/subscriptions/:id/status', updateSubscriptionStatusAdmin);

// 7. Delivery
router.post('/delivery/assignments', assignOrderToStaffAdmin);
router.get('/delivery/assignments', getAllAssignmentsAdmin);

// 8. Dashboard & Reports
router.get('/dashboard/summary', getDashboardSummary);
router.get('/customers', getCustomers);
router.get('/customers/:id', getCustomerDetails);
router.patch('/users/:id/role', updateUserRole);
router.get('/reports/sales', getSalesReport);
router.get('/reports/products', getProductReport);

// 9. Expenses
router.get('/expenses', getExpenses);
router.post('/expenses', addExpense);
router.patch('/expenses/:id', updateExpense);
router.delete('/expenses/:id', deleteExpense);

// 10. Settings
router.get('/settings', getSettings);
router.patch('/settings', updateSettings);

module.exports = router;
