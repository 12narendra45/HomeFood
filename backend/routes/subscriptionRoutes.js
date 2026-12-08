/**
 * routes/subscriptionRoutes.js
 * ----------------------------------------------------
 * /subscriptions and /subscription-plans Endpoints (Customer Facing)
 */

const express = require('express');
const subscriptionRouter = express.Router();
const planRouter = express.Router();

const {
  getSubscriptionPlans,
  getMySubscriptions,
  purchaseSubscription,
  getSubscriptionDetails,
  pauseSubscription,
  resumeSubscription,
  skipMeal,
  getSubscriptionHistory,
} = require('../controllers/subscriptionController');
const { protect } = require('../middlewares/authMiddleware');

// /subscription-plans
planRouter.get('/', getSubscriptionPlans);

// /subscriptions
subscriptionRouter.get('/my', protect, getMySubscriptions);
subscriptionRouter.post('/', protect, purchaseSubscription);
subscriptionRouter.get('/:id', protect, getSubscriptionDetails);
subscriptionRouter.post('/:id/pause', protect, pauseSubscription);
subscriptionRouter.post('/:id/resume', protect, resumeSubscription);
subscriptionRouter.post('/:id/skip', protect, skipMeal);
subscriptionRouter.get('/:id/history', protect, getSubscriptionHistory);

module.exports = {
  subscriptionRouter,
  planRouter,
};
