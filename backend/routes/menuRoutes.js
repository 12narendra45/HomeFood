/**
 * routes/menuRoutes.js
 * ----------------------------------------------------
 * /menu/* Endpoints (Customer Facing)
 */

const express = require('express');
const router = express.Router();
const {
  getMenu,
  getCategories,
  getFoodDetails,
} = require('../controllers/menuController');

// GET /menu (defaults to today; supports ?date=YYYY-MM-DD, ?category=lunch, ?is_veg=true)
router.get('/', getMenu);
router.get('/categories', getCategories);
router.get('/:id', getFoodDetails);

module.exports = router;
