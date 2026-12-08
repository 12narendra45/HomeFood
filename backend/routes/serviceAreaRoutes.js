/**
 * routes/serviceAreaRoutes.js
 * ----------------------------------------------------
 * /service-areas and /delivery-slots Endpoints
 */

const express = require('express');
const serviceAreaRouter = express.Router();
const slotRouter = express.Router();

const {
  getServiceAreas,
  checkServiceArea,
  getDeliverySlots,
  getDeliverySlotById,
} = require('../controllers/serviceAreaController');

// /service-areas
serviceAreaRouter.get('/', getServiceAreas);
serviceAreaRouter.get('/check', checkServiceArea);

// /delivery-slots
slotRouter.get('/', getDeliverySlots);
slotRouter.get('/:id', getDeliverySlotById);

module.exports = {
  serviceAreaRouter,
  slotRouter,
};
