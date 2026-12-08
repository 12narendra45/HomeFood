/**
 * middlewares/authMiddleware.js
 * ----------------------------------------------------
 * Authentication & Role-Based Access Control (RBAC) Middleware
 */

const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');

const JWT_SECRET = process.env.JWT_SECRET || 'homefood_super_secret_jwt_key_2026';

/**
 * Protect routes: Requires valid JWT token
 */
const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized: No token provided. Please log in.',
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    // Fetch user from Supabase to verify still active
    const { data: user, error } = await supabase
      .from('users')
      .select('id, phone, name, email, role, is_active')
      .eq('id', decoded.id)
      .single();

    if (error || !user || !user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized: User no longer exists or is deactivated.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized: Invalid or expired token.',
    });
  }
};

/**
 * Authorize specific roles
 * Example: authorize('admin'), authorize('admin', 'kitchen_staff')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: User role '${req.user?.role || 'guest'}' is not authorized to access this resource. Required: [${roles.join(', ')}]`,
      });
    }
    next();
  };
};

module.exports = {
  protect,
  authorize,
};
