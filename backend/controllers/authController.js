/**
 * controllers/authController.js
 * ----------------------------------------------------
 * Authentication: Mobile OTP Login, JWT Issuance, Refresh Token & Logout
 */

const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');
const { asyncHandler } = require('../middlewares/errorHandler');

const JWT_SECRET = process.env.JWT_SECRET || 'homefood_super_secret_jwt_key_2026';

const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, phone: user.phone, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

/**
 * @desc   Send OTP to mobile number
 * @route  POST /auth/send-otp
 */
const sendOtp = asyncHandler(async (req, res) => {
  const { phone } = req.body;

  if (!phone || phone.length < 10) {
    res.status(400);
    throw new Error('Please provide a valid 10-digit mobile number.');
  }

  // Generate random 4-digit OTP (e.g. 1000 to 9999)
  const otp = Math.floor(1000 + Math.random() * 9000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 mins expiry

  // Console log OTP for server terminal testing
  console.log(`\n=================================================`);
  console.log(`🔑 [OTP GENERATED] Phone: ${phone} | OTP: ${otp}`);
  console.log(`=================================================\n`);

  // Upsert user phone and OTP into database
  const { data: existingUser } = await supabase
    .from('users')
    .select('id')
    .eq('phone', phone)
    .single();

  if (existingUser) {
    await supabase
      .from('users')
      .update({ otp_code: otp, otp_expires_at: expiresAt })
      .eq('id', existingUser.id);
  } else {
    await supabase
      .from('users')
      .insert([{ phone, otp_code: otp, otp_expires_at: expiresAt, role: 'customer' }]);
  }

  res.status(200).json({
    success: true,
    message: `OTP sent successfully to ${phone}`,
    otp, // Returned in JSON for easy Postman / testing
  });
});

/**
 * @desc   Verify OTP and login / register
 * @route  POST /auth/verify-otp
 */
const verifyOtp = asyncHandler(async (req, res) => {
  const { phone, otp, name } = req.body;

  if (!phone || !otp) {
    res.status(400);
    throw new Error('Please provide phone number and OTP.');
  }

  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('phone', phone)
    .single();

  if (error || !user) {
    res.status(404);
    throw new Error('User not found. Please request an OTP first.');
  }

  // Check OTP expiration
  if (user.otp_expires_at && new Date() > new Date(user.otp_expires_at)) {
    res.status(400);
    throw new Error('OTP has expired. Please request a new OTP.');
  }

  // Check OTP match with stored generated code
  if (user.otp_code !== String(otp).trim()) {
    res.status(400);
    throw new Error('Invalid OTP. Please check the code and try again.');
  }

  // Clear OTP and update name if provided
  const updates = { otp_code: null, otp_expires_at: null };
  if (name && !user.name) updates.name = name;

  const { data: updatedUser } = await supabase
    .from('users')
    .update(updates)
    .eq('id', user.id)
    .select('id, phone, name, email, role, is_active')
    .single();

  const token = generateToken(updatedUser || user);

  res.status(200).json({
    success: true,
    message: 'Login successful!',
    token,
    user: updatedUser || user,
  });
});

/**
 * @desc   Refresh access token
 * @route  POST /auth/refresh-token
 */
const refreshToken = asyncHandler(async (req, res) => {
  const { token } = req.body;

  if (!token) {
    res.status(400);
    throw new Error('Token is required for refresh.');
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { ignoreExpiration: true });
    const newToken = jwt.sign(
      { id: decoded.id, phone: decoded.phone, role: decoded.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      success: true,
      token: newToken,
    });
  } catch (err) {
    res.status(401);
    throw new Error('Invalid token.');
  }
});

/**
 * @desc   Logout user
 * @route  POST /auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully. Please remove token on client side.',
  });
});

/**
 * @desc   Get logged-in user profile
 * @route  GET /auth/me
 */
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
});

module.exports = {
  sendOtp,
  verifyOtp,
  refreshToken,
  logout,
  getMe,
};
