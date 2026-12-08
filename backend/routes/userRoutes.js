/**
 * routes/userRoutes.js
 * ----------------------------------------------------
 * /users/* Endpoints
 */

const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
} = require('../controllers/userController');
const { protect } = require('../middlewares/authMiddleware');

router.route('/profile')
  .get(protect, getProfile)
  .patch(protect, updateProfile);

router.route('/addresses')
  .get(protect, getAddresses)
  .post(protect, addAddress);

router.route('/addresses/:id')
  .patch(protect, updateAddress)
  .delete(protect, deleteAddress);

module.exports = router;
