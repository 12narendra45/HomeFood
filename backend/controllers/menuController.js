/**
 * controllers/menuController.js
 * ----------------------------------------------------
 * Master Food Catalog & Daily Menu Availability Scheduling
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

// ====================================================
// 1. CUSTOMER FACING ENDPOINTS
// ====================================================

/**
 * @desc   Get menu items for a specific date (defaults to today)
 * @route  GET /menu
 * @query  date (YYYY-MM-DD, optional - defaults to today), category, is_veg
 */
const getMenu = asyncHandler(async (req, res) => {
  const targetDate = req.query.date || new Date().toISOString().split('T')[0];
  const { category, is_veg } = req.query;

  let query = supabase
    .from('menu_availability')
    .select(`
      id,
      date,
      price,
      available_quantity,
      is_available,
      menu_items!inner(id, name, description, category, is_veg, portion_size, image_url)
    `)
    .eq('date', targetDate)
    .eq('is_available', true);

  if (category) {
    query = query.eq('menu_items.category', category.toLowerCase());
  }

  if (is_veg !== undefined) {
    query = query.eq('menu_items.is_veg', is_veg === 'true');
  }

  const { data, error } = await query;

  if (error) {
    res.status(400);
    throw new Error(`Failed to load menu: ${error.message}`);
  }

  // Format response cleanly for mobile / frontend
  const formatted = data.map((item) => ({
    menuAvailabilityId: item.id,
    menuItemId: item.menu_items.id,
    name: item.menu_items.name,
    description: item.menu_items.description,
    category: item.menu_items.category,
    price: item.price,
    isVeg: item.menu_items.is_veg,
    portionSize: item.menu_items.portion_size,
    availableQuantity: item.available_quantity,
    imageUrl: item.menu_items.image_url,
    date: item.date,
  }));

  res.status(200).json({ success: true, date: targetDate, count: formatted.length, menu: formatted });
});

/**
 * @desc   Get distinct food categories
 * @route  GET /menu/categories
 */
const getCategories = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    categories: [
      { id: 'breakfast', name: 'Breakfast Combos', timeSlot: '7:30 AM - 9:00 AM' },
      { id: 'lunch', name: 'Homestyle Lunch Meals', timeSlot: '12:00 PM - 1:30 PM' },
      { id: 'dinner', name: 'Light Homestyle Dinner', timeSlot: '7:30 PM - 9:00 PM' },
      { id: 'special', name: 'Weekend & Daily Specials', timeSlot: 'Lunch / Dinner' },
    ],
  });
});

/**
 * @desc   Get food item details by ID
 * @route  GET /menu/:id
 */
const getFoodDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data: food, error } = await supabase
    .from('menu_items')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !food) {
    res.status(404);
    throw new Error('Food item not found.');
  }

  res.status(200).json({ success: true, food });
});

// ====================================================
// 2. ADMIN FACING ENDPOINTS
// ====================================================

const createMenuItem = asyncHandler(async (req, res) => {
  const { name, description, category, base_price, is_veg, portion_size, image_url } = req.body;

  if (!name || !category || base_price === undefined) {
    res.status(400);
    throw new Error('Name, category, and base price are required.');
  }

  const { data, error } = await supabase
    .from('menu_items')
    .insert([
      {
        name,
        description: description || '',
        category: category.toLowerCase(),
        base_price: parseFloat(base_price),
        is_veg: is_veg !== undefined ? Boolean(is_veg) : true,
        portion_size: portion_size || 'Serves 1',
        image_url: image_url || null,
      },
    ])
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to create food item: ${error.message}`);
  }

  res.status(201).json({ success: true, message: 'Master food item created', food: data });
});

const getAllMenuItemsAdmin = asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('menu_items')
    .select('*')
    .order('id', { ascending: true });

  if (error) {
    res.status(400);
    throw new Error(error.message);
  }

  res.status(200).json({ success: true, count: data.length, menu_items: data });
});

const updateMenuItem = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const { data, error } = await supabase
    .from('menu_items')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    res.status(400);
    throw new Error('Failed to update food item.');
  }

  res.status(200).json({ success: true, message: 'Food item updated', food: data });
});

const deleteMenuItem = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await supabase.from('menu_items').update({ is_active: false }).eq('id', id);

  res.status(200).json({ success: true, message: 'Food item deactivated' });
});

/**
 * Admin: Add food to daily menu availability
 */
const addDailyAvailability = asyncHandler(async (req, res) => {
  const { menu_item_id, date, price, available_quantity } = req.body;

  if (!menu_item_id || !date || price === undefined) {
    res.status(400);
    throw new Error('menu_item_id, date, and price are required.');
  }

  const { data, error } = await supabase
    .from('menu_availability')
    .upsert(
      [
        {
          menu_item_id,
          date,
          price: parseFloat(price),
          available_quantity: available_quantity || 50,
          is_available: true,
        },
      ],
      { onConflict: 'menu_item_id,date' }
    )
    .select()
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to set daily availability: ${error.message}`);
  }

  res.status(201).json({ success: true, message: 'Food scheduled for day', availability: data });
});

const updateDailyAvailability = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const { data, error } = await supabase
    .from('menu_availability')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    res.status(400);
    throw new Error('Failed to update daily availability.');
  }

  res.status(200).json({ success: true, message: 'Daily availability updated', availability: data });
});

const removeDailyAvailability = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await supabase.from('menu_availability').delete().eq('id', id);

  res.status(200).json({ success: true, message: 'Food removed from daily menu' });
});

module.exports = {
  getMenu,
  getTodayMenu: getMenu, // Alias for backward compatibility
  getCategories,
  getFoodDetails,
  createMenuItem,
  getAllMenuItemsAdmin,
  updateMenuItem,
  deleteMenuItem,
  addDailyAvailability,
  updateDailyAvailability,
  removeDailyAvailability,
};
