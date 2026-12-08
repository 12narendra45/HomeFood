/**
 * controllers/subscriptionController.js
 * ----------------------------------------------------
 * Subscription Plans, Purchases, Pause, Resume, Skip & Audit History
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

// ====================================================
// 1. CUSTOMER FACING ENDPOINTS
// ====================================================

/**
 * @desc   Get all available subscription plans
 * @route  GET /subscription-plans
 */
const getSubscriptionPlans = asyncHandler(async (req, res) => {
  const { data: plans, error } = await supabase
    .from('subscription_plans')
    .select('*')
    .eq('is_active', true)
    .order('price', { ascending: true });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: plans.length, plans });
});

/**
 * @desc   Get customer's active subscriptions
 * @route  GET /subscriptions/my
 */
const getMySubscriptions = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const { data: subs, error } = await supabase
    .from('subscriptions')
    .select('*, subscription_plans(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: subs.length, subscriptions: subs });
});

/**
 * @desc   Purchase a subscription plan
 * @route  POST /subscriptions
 */
const purchaseSubscription = asyncHandler(async (req, res) => {
  const {
    planId,
    startDate,
    mealSlot, // 'lunch', 'dinner', 'both'
    deliveryAddressText,
    landmarkOrPg,
  } = req.body;

  const userId = req.user.id;

  const { data: plan, error: planError } = await supabase
    .from('subscription_plans')
    .select('*')
    .eq('id', planId)
    .single();

  if (planError || !plan) {
    res.status(404);
    throw new Error('Subscription plan not found.');
  }

  const start = startDate || new Date().toISOString().split('T')[0];
  const endDate = new Date(new Date(start).getTime() + (plan.validity_days || 30) * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  const { data: subscription, error } = await supabase
    .from('subscriptions')
    .insert([
      {
        user_id: userId,
        plan_id: plan.id,
        plan_name: plan.name,
        delivery_address_text: deliveryAddressText || 'PG/Hostel Delivery',
        landmark_or_pg: landmarkOrPg || null,
        meal_slot: mealSlot || 'lunch',
        start_date: start,
        end_date: endDate,
        total_meals: plan.meals_count,
        meals_remaining: plan.meals_count,
        status: 'active',
      },
    ])
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to activate subscription: ${error.message}`);
  }

  res.status(201).json({
    success: true,
    message: 'Subscription purchased successfully!',
    subscription,
  });
});

/**
 * @desc   Get single subscription details
 * @route  GET /subscriptions/:id
 */
const getSubscriptionDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: sub, error } = await supabase
    .from('subscriptions')
    .select('*, subscription_plans(*), subscription_logs(*)')
    .eq('id', id)
    .single();

  if (error || !sub) {
    res.status(404);
    throw new Error('Subscription not found.');
  }

  res.status(200).json({ success: true, subscription: sub });
});

/**
 * @desc   Pause subscription
 * @route  POST /subscriptions/:id/pause
 */
const pauseSubscription = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  const { data: sub } = await supabase
    .from('subscriptions')
    .update({ status: 'paused' })
    .eq('id', id)
    .select()
    .single();

  await supabase.from('subscription_logs').insert([
    { subscription_id: id, action: 'paused', notes: reason || 'Customer paused plan' },
  ]);

  res.status(200).json({ success: true, message: 'Subscription paused', subscription: sub });
});

/**
 * @desc   Resume subscription
 * @route  POST /subscriptions/:id/resume
 */
const resumeSubscription = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: sub } = await supabase
    .from('subscriptions')
    .update({ status: 'active' })
    .eq('id', id)
    .select()
    .single();

  await supabase.from('subscription_logs').insert([
    { subscription_id: id, action: 'resumed', notes: 'Customer resumed plan' },
  ]);

  res.status(200).json({ success: true, message: 'Subscription resumed', subscription: sub });
});

/**
 * @desc   Skip a meal or day (Does not deduct remaining meals!)
 * @route  POST /subscriptions/:id/skip
 */
const skipMeal = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { skipDate, notes } = req.body;

  const targetDate = skipDate || new Date().toISOString().split('T')[0];

  const { data: log, error } = await supabase
    .from('subscription_logs')
    .insert([
      {
        subscription_id: id,
        log_date: targetDate,
        action: 'skipped',
        notes: notes || 'Customer requested skip for the day',
      },
    ])
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to log skip: ${error.message}`);
  }

  res.status(200).json({
    success: true,
    message: `Meal for ${targetDate} skipped successfully. Your remaining meal balance is safe.`,
    log,
  });
});

/**
 * @desc   Get subscription usage history
 * @route  GET /subscriptions/:id/history
 */
const getSubscriptionHistory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: logs, error } = await supabase
    .from('subscription_logs')
    .select('*')
    .eq('subscription_id', id)
    .order('log_date', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: logs.length, history: logs });
});

// ====================================================
// 2. ADMIN FACING ENDPOINTS
// ====================================================

const createSubscriptionPlanAdmin = asyncHandler(async (req, res) => {
  const { name, description, meals_count, meals_per_day, validity_days, price } = req.body;

  const { data: plan, error } = await supabase
    .from('subscription_plans')
    .insert([
      {
        name,
        description,
        meals_count: parseInt(meals_count, 10),
        meals_per_day: meals_per_day || 1,
        validity_days: validity_days || 30,
        price: parseFloat(price),
      },
    ])
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to create plan: ${error.message}`);
  }

  res.status(201).json({ success: true, message: 'Plan created', plan });
});

const updateSubscriptionPlanAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const { data: plan, error } = await supabase
    .from('subscription_plans')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !plan) {
    res.status(400);
    throw new Error('Failed to update plan.');
  }

  res.status(200).json({ success: true, message: 'Plan updated', plan });
});

const getAllSubscriptionsAdmin = asyncHandler(async (req, res) => {
  const { status } = req.query;

  let query = supabase.from('subscriptions').select('*, users(name, phone), subscription_plans(name)');

  if (status) query = query.eq('status', status);

  const { data: subs, error } = await query.order('created_at', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: subs.length, subscriptions: subs });
});

const updateSubscriptionStatusAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, meals_remaining } = req.body;

  const updates = {};
  if (status) updates.status = status;
  if (meals_remaining !== undefined) updates.meals_remaining = meals_remaining;

  const { data: sub, error } = await supabase
    .from('subscriptions')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !sub) {
    res.status(400);
    throw new Error('Failed to update subscription status.');
  }

  res.status(200).json({ success: true, message: 'Subscription status updated', subscription: sub });
});

module.exports = {
  getSubscriptionPlans,
  getMySubscriptions,
  purchaseSubscription,
  getSubscriptionDetails,
  pauseSubscription,
  resumeSubscription,
  skipMeal,
  getSubscriptionHistory,
  createSubscriptionPlanAdmin,
  updateSubscriptionPlanAdmin,
  getAllSubscriptionsAdmin,
  updateSubscriptionStatusAdmin,
};
