/**
 * controllers/adminController.js
 * ----------------------------------------------------
 * Admin Dashboard, Business Analytics, Customer Insights, Expenses & Settings
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

/**
 * @desc   Dashboard summary: Today's sales, orders, revenue, and active subscriptions
 * @route  GET /admin/dashboard/summary
 */
const getDashboardSummary = asyncHandler(async (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  // 1. Orders today
  const { data: ordersToday, error: ordError } = await supabase
    .from('orders')
    .select('total_amount, order_status, payment_status')
    .eq('delivery_date', today);

  if (ordError) {
    res.status(400);
    throw new Error(ordError.message);
  }

  let todayRevenue = 0;
  let deliveredCount = 0;
  let activeOrdersCount = 0;

  ordersToday.forEach((o) => {
    if (o.order_status !== 'cancelled') {
      todayRevenue += parseFloat(o.total_amount || 0);
    }
    if (o.order_status === 'delivered') deliveredCount += 1;
    if (!['delivered', 'cancelled', 'delivery_failed'].includes(o.order_status)) {
      activeOrdersCount += 1;
    }
  });

  // 2. Active subscriptions count
  const { count: activeSubsCount } = await supabase
    .from('subscriptions')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'active');

  // 3. Total customers count
  const { count: totalCustomers } = await supabase
    .from('users')
    .select('*', { count: 'exact', head: true })
    .eq('role', 'customer');

  res.status(200).json({
    success: true,
    date: today,
    summary: {
      today_orders: ordersToday.length,
      today_revenue: parseFloat(todayRevenue.toFixed(2)),
      active_orders_in_kitchen: activeOrdersCount,
      delivered_orders_today: deliveredCount,
      active_subscriptions: activeSubsCount || 0,
      total_customers: totalCustomers || 0,
    },
  });
});

/**
 * @desc   Get customer list
 * @route  GET /admin/customers
 */
const getCustomers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  let query = supabase
    .from('users')
    .select('id, name, phone, email, role, created_at')
    .order('created_at', { ascending: false });

  if (role && role !== 'all') {
    query = query.eq('role', role);
  } else if (!role) {
    query = query.eq('role', 'customer');
  }

  const { data: customers, error } = await query;

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: customers.length, customers });
});

/**
 * @desc   Get specific customer details & order history
 * @route  GET /admin/customers/:id
 */
const getCustomerDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, name, phone, email, role, created_at')
    .eq('id', id)
    .single();

  if (userError || !user) {
    res.status(404);
    throw new Error('Customer not found.');
  }

  const { data: orders } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', id)
    .order('created_at', { ascending: false });

  const { data: subs } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', id);

  res.status(200).json({
    success: true,
    customer: user,
    orders: orders || [],
    subscriptions: subs || [],
  });
});

/**
 * @desc   Sales reports by date range
 * @route  GET /admin/reports/sales
 * @query  startDate, endDate
 */
const getSalesReport = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;

  let query = supabase.from('orders').select('delivery_date, total_amount, order_status');

  if (startDate) query = query.gte('delivery_date', startDate);
  if (endDate) query = query.lte('delivery_date', endDate);

  const { data: orders, error } = await query;

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  let totalSales = 0;
  const salesByDate = {};

  orders.forEach((o) => {
    if (o.order_status !== 'cancelled') {
      const amt = parseFloat(o.total_amount || 0);
      totalSales += amt;
      salesByDate[o.delivery_date] = (salesByDate[o.delivery_date] || 0) + amt;
    }
  });

  res.status(200).json({
    success: true,
    totalSales: parseFloat(totalSales.toFixed(2)),
    totalOrders: orders.length,
    salesByDate,
  });
});

/**
 * @desc   Best-selling food items
 * @route  GET /admin/reports/products
 */
const getProductReport = asyncHandler(async (req, res) => {
  const { data: items, error } = await supabase
    .from('order_items')
    .select('item_name, quantity, subtotal');

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  const productStats = {};

  items.forEach((item) => {
    if (!productStats[item.item_name]) {
      productStats[item.item_name] = { totalSold: 0, totalRevenue: 0 };
    }
    productStats[item.item_name].totalSold += item.quantity;
    productStats[item.item_name].totalRevenue += parseFloat(item.subtotal || 0);
  });

  const ranked = Object.entries(productStats)
    .map(([foodName, stats]) => ({
      foodName,
      totalSold: stats.totalSold,
      totalRevenue: parseFloat(stats.totalRevenue.toFixed(2)),
    }))
    .sort((a, b) => b.totalSold - a.totalSold);

  res.status(200).json({ success: true, bestSellers: ranked });
});

/**
 * @desc   Expenses Management (Cost Tracking)
 * @route  GET /admin/expenses
 */
const getExpenses = asyncHandler(async (req, res) => {
  const { data: expenses, error } = await supabase
    .from('expenses')
    .select('*')
    .order('expense_date', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: expenses.length, expenses });
});

const addExpense = asyncHandler(async (req, res) => {
  const { title, category, amount, expense_date, notes } = req.body;

  const { data: expense, error } = await supabase
    .from('expenses')
    .insert([
      {
        title,
        category: category || 'groceries',
        amount: parseFloat(amount),
        expense_date: expense_date || new Date().toISOString().split('T')[0],
        notes: notes || '',
      },
    ])
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(201).json({ success: true, message: 'Expense recorded', expense });
});

const updateExpense = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const { data: expense, error } = await supabase
    .from('expenses')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !expense) {
    res.status(400);
    throw new Error('Failed to update expense.');
  }

  res.status(200).json({ success: true, message: 'Expense updated', expense });
});

const deleteExpense = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await supabase.from('expenses').delete().eq('id', id);

  res.status(200).json({ success: true, message: 'Expense deleted' });
});

/**
 * @desc   Business Settings
 * @route  GET /admin/settings
 */
const getSettings = asyncHandler(async (req, res) => {
  const { data: settings, error } = await supabase.from('business_settings').select('*');

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, settings });
});

const updateSettings = asyncHandler(async (req, res) => {
  const { setting_key, setting_value } = req.body;

  const { data: setting, error } = await supabase
    .from('business_settings')
    .upsert([{ setting_key, setting_value, updated_at: new Date().toISOString() }], { onConflict: 'setting_key' })
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, message: 'Settings updated', setting });
});

/**
 * @desc   Update user role (promote to 'delivery_staff', 'kitchen_staff', or 'admin')
 * @route  PATCH /admin/users/:id/role
 */
const updateUserRole = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;

  const validRoles = ['customer', 'admin', 'kitchen_staff', 'delivery_staff'];
  if (!validRoles.includes(role)) {
    res.status(400);
    throw new Error(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
  }

  const { data: user, error } = await supabase
    .from('users')
    .update({ role })
    .eq('id', id)
    .select('id, phone, name, email, role')
    .single();

  if (error || !user) {
    res.status(400);
    throw new Error('Failed to update user role.');
  }

  res.status(200).json({
    success: true,
    message: `User ${user.name || user.phone} role updated to '${role}'`,
    user,
  });
});

module.exports = {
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
};
