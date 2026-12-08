/**
 * routes/authRoutes.js
 * ----------------------------------------------------
 * /auth/* Endpoints
 */

const express = require('express');
const router = express.Router();
const { sendOtp, verifyOtp, refreshToken, logout, getMe } = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/refresh-token', refreshToken);
router.post('/logout', logout);
router.get('/me', protect, getMe);

module.exports = router;