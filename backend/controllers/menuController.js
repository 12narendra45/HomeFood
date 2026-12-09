/**
 * controllers/menuController.js
 * ----------------------------------------------------
 * Master Food Catalog & Daily Menu Availability Scheduling
 */

const supabase = require('../config/supabase');
const {
  getCloudinaryStatus,
  uploadDataUrlToCloudinary,
} = require('../config/cloudinaryStorage');
const { getR2Status, uploadBufferToR2 } = require('../config/r2Storage');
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

  // Read Admin-selected 3D table special item IDs (max 6) from business_settings
  let tableSpecialIds = [];
  const { data: specialSetting } = await supabase
    .from('business_settings')
    .select('setting_value')
    .eq('setting_key', 'table_special_ids')
    .maybeSingle();

  if (specialSetting?.setting_value) {
    try {
      const parsed = JSON.parse(specialSetting.setting_value);
      if (Array.isArray(parsed)) {
        tableSpecialIds = parsed.map((id) => Number(id)).filter((id) => !Number.isNaN(id)).slice(0, 6);
      }
    } catch {
      tableSpecialIds = [];
    }
  }
  const specialIdSet = new Set(tableSpecialIds);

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
    isTableSpecial: specialIdSet.has(item.menu_items.id),
  }));

  res.status(200).json({
    success: true,
    date: targetDate,
    count: formatted.length,
    tableSpecialIds,
    menu: formatted,
  });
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
  const isPermanent = req.query.permanent === 'true';

  if (isPermanent) {
    const { error } = await supabase.from('menu_items').delete().eq('id', id);
    if (error) {
      res.status(400);
      throw new Error(`Failed to delete food item: ${error.message}`);
    }
    res.status(200).json({ success: true, message: 'Food item permanently deleted' });
    return;
  }

  await supabase.from('menu_items').update({ is_active: false }).eq('id', id);

  res.status(200).json({ success: true, message: 'Food item deactivated' });
});

/**
 * Admin: Upload dish/bowl image file (base64 dataUrl)
 * Priority: Cloudinary -> Cloudflare R2 -> Supabase Storage fallback
 */
const uploadMenuImage = asyncHandler(async (req, res) => {
  const { dataUrl, fileName: rawName } = req.body;
  if (!dataUrl || typeof dataUrl !== 'string') {
    res.status(400);
    throw new Error('Image dataUrl is required.');
  }

  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400);
    throw new Error('Unsupported image format. Please upload PNG, JPG, or WEBP.');
  }

  const rawExt = match[1];
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const contentType = `image/${rawExt === 'jpg' ? 'jpeg' : rawExt}`;
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    res.status(400);
    throw new Error('Image file must be 4 MB or smaller.');
  }

  const baseSlug = (rawName || 'dish')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40) || 'dish';
  const objectPath = `dishes/${baseSlug}-${Date.now()}-${Math.floor(Math.random() * 1000)}.${ext}`;

  // 1. Prefer Cloudinary when configured (free CDN, no card required)
  const cloudStatus = getCloudinaryStatus();
  if (cloudStatus.partiallyConfigured) {
    res.status(400);
    throw new Error(
      `Cloudinary is partially configured in backend/.env. Missing: ${cloudStatus.missingKeys.join(', ')}`
    );
  }

  if (cloudStatus.configured) {
    try {
      const cloudResult = await uploadDataUrlToCloudinary({
        dataUrl,
        publicIdSlug: baseSlug,
      });
      return res.status(201).json({
        success: true,
        imageUrl: cloudResult.publicUrl,
        folder: cloudResult.folder,
        path: cloudResult.publicId,
        storage: 'cloudinary',
      });
    } catch (err) {
      res.status(400);
      throw err;
    }
  }

  // 2. Otherwise use Cloudflare R2 if configured
  const r2Status = getR2Status();
  if (r2Status.partiallyConfigured) {
    res.status(400);
    throw new Error(
      `Cloudflare R2 is partially configured in backend/.env. Missing: ${r2Status.missingKeys.join(', ')}`
    );
  }

  if (r2Status.configured) {
    try {
      const r2Result = await uploadBufferToR2({ objectPath, buffer, contentType });
      return res.status(201).json({
        success: true,
        imageUrl: r2Result.publicUrl,
        bucket: r2Result.bucket,
        path: r2Result.path,
        storage: 'cloudflare-r2',
      });
    } catch (err) {
      res.status(400);
      throw err;
    }
  }

  // 2. Fallback to Supabase Storage if R2 is not configured yet
  const bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'menu-images';
  const storageClient = supabase.storageClient || supabase;

  let { error: uploadError } = await storageClient.storage
    .from(bucketName)
    .upload(objectPath, buffer, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    });

  // Auto-create public bucket if missing (works when service role or bucket-create permission exists)
  if (
    uploadError &&
    (uploadError.message?.toLowerCase().includes('not found') ||
      String(uploadError.statusCode) === '404')
  ) {
    const { error: bucketErr } = await storageClient.storage.createBucket(bucketName, {
      public: true,
    });
    if (!bucketErr) {
      const retry = await storageClient.storage
        .from(bucketName)
        .upload(objectPath, buffer, {
          contentType,
          cacheControl: '3600',
          upsert: false,
        });
      uploadError = retry.error;
    }
  }

  if (uploadError) {
    res.status(400);
    throw new Error(
      `Supabase Storage upload failed (${uploadError.message}). Configure Cloudflare R2 or ensure public bucket "${bucketName}" exists in Supabase.`
    );
  }

  const { data: publicData } = storageClient.storage
    .from(bucketName)
    .getPublicUrl(objectPath);

  res.status(201).json({
    success: true,
    imageUrl: publicData.publicUrl,
    bucket: bucketName,
    path: objectPath,
    storage: 'supabase',
  });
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
  uploadMenuImage,
  addDailyAvailability,
  updateDailyAvailability,
  removeDailyAvailability,
};
