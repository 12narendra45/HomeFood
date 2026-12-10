/**
 * controllers/userController.js
 * ----------------------------------------------------
 * Customer Profile & Saved Addresses (PG/Hostel, Home, Office)
 */

const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

function parseCoord(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

/**
 * @desc   Get customer profile
 * @route  GET /users/profile
 */
const getProfile = asyncHandler(async (req, res) => {
  const { data: user, error } = await supabase
    .from('users')
    .select('id, phone, name, email, role, created_at')
    .eq('id', req.user.id)
    .single();

  if (error || !user) {
    res.status(404);
    throw new Error('User not found.');
  }

  res.status(200).json({ success: true, profile: user });
});

/**
 * @desc   Update customer profile
 * @route  PATCH /users/profile
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;

  const { data: user, error } = await supabase
    .from('users')
    .update({ name, email })
    .eq('id', req.user.id)
    .select('id, phone, name, email, role')
    .single();

  if (error) {
    res.status(400);
    throw new Error(`Failed to update profile: ${error.message}`);
  }

  res.status(200).json({ success: true, message: 'Profile updated', profile: user });
});

/**
 * @desc   Get saved addresses
 * @route  GET /users/addresses
 */
const getAddresses = asyncHandler(async (req, res) => {
  const { data: addresses, error } = await supabase
    .from('user_addresses')
    .select('*')
    .eq('user_id', req.user.id)
    .order('is_default', { ascending: false });

  if (error) {
    res.status(400);
    throw new Error(`Failed to fetch addresses: ${error.message}`);
  }

  res.status(200).json({ success: true, addresses });
});

/**
 * @desc   Add new address
 * @route  POST /users/addresses
 */
const addAddress = asyncHandler(async (req, res) => {
  const {
    address_line,
    landmark_or_pg,
    pincode,
    label,
    is_default,
    latitude,
    longitude,
  } = req.body;

  if (!address_line || !pincode) {
    res.status(400);
    throw new Error('Address line and pincode are required.');
  }

  // If marked as default, unset other defaults
  if (is_default) {
    await supabase.from('user_addresses').update({ is_default: false }).eq('user_id', req.user.id);
  }

  const baseRow = {
    user_id: req.user.id,
    address_line,
    landmark_or_pg: landmark_or_pg || null,
    pincode,
    label: label || 'PG/Hostel',
    is_default: Boolean(is_default),
  };

  const lat = parseCoord(latitude);
  const lng = parseCoord(longitude);
  const rowWithCoords =
    lat !== null && lng !== null
      ? { ...baseRow, latitude: lat, longitude: lng }
      : baseRow;

  let { data: address, error } = await supabase
    .from('user_addresses')
    .insert([rowWithCoords])
    .select()
    .single();

  // Graceful fallback if optional latitude/longitude migration has not run yet
  if (error && /latitude|longitude|column/i.test(error.message || '')) {
    const retry = await supabase
      .from('user_addresses')
      .insert([baseRow])
      .select()
      .single();
    address = retry.data;
    error = retry.error;
  }

  if (error) {
    res.status(400);
    throw new Error(`Failed to save address: ${error.message}`);
  }

  res.status(201).json({ success: true, message: 'Address saved', address });
});

/**
 * @desc   Update saved address
 * @route  PATCH /users/addresses/:id
 */
const updateAddress = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    label,
    landmark_or_pg,
    address_line,
    pincode,
    is_default,
    latitude,
    longitude,
  } = req.body;

  const baseUpdates = {};
  if (label !== undefined) baseUpdates.label = label;
  if (landmark_or_pg !== undefined) baseUpdates.landmark_or_pg = landmark_or_pg;
  if (address_line !== undefined) baseUpdates.address_line = address_line;
  if (pincode !== undefined) baseUpdates.pincode = pincode;
  if (is_default !== undefined) baseUpdates.is_default = Boolean(is_default);

  const updatesWithCoords = { ...baseUpdates };
  const lat = parseCoord(latitude);
  const lng = parseCoord(longitude);
  if (lat !== null) updatesWithCoords.latitude = lat;
  if (lng !== null) updatesWithCoords.longitude = lng;

  let { data: address, error } = await supabase
    .from('user_addresses')
    .update(updatesWithCoords)
    .eq('id', id)
    .eq('user_id', req.user.id)
    .select()
    .single();

  if (error && /latitude|longitude|column/i.test(error.message || '')) {
    if (Object.keys(baseUpdates).length === 0) {
      const existing = await supabase
        .from('user_addresses')
        .select('*')
        .eq('id', id)
        .eq('user_id', req.user.id)
        .single();
      address = existing.data;
      error = existing.error;
    } else {
      const retry = await supabase
        .from('user_addresses')
        .update(baseUpdates)
        .eq('id', id)
        .eq('user_id', req.user.id)
        .select()
        .single();
      address = retry.data;
      error = retry.error;
    }
  }

  if (error || !address) {
    res.status(404);
    throw new Error('Address not found or unauthorized to update.');
  }

  res.status(200).json({ success: true, message: 'Address updated', address });
});

/**
 * @desc   Delete address
 * @route  DELETE /users/addresses/:id
 */
const deleteAddress = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { error } = await supabase
    .from('user_addresses')
    .delete()
    .eq('id', id)
    .eq('user_id', req.user.id);

  if (error) {
    res.status(400);
    throw new Error(`Failed to delete address: ${error.message}`);
  }

  res.status(200).json({ success: true, message: 'Address deleted successfully' });
});

module.exports = {
  getProfile,
  updateProfile,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
};
