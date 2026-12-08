/**
 * routes/checkoutRoutes.js
 * ----------------------------------------------------
 * /checkout/* Endpoints
 */

const express = require('express');
const router = express.Router();
const { calculateQuote, validateCheckout } = require('../controllers/checkoutController');

router.post('/quote', calculateQuote);
router.post('/validate', validateCheckout);

module.exports = router;
