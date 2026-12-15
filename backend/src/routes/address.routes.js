const express = require('express');
const router = express.Router();
const addressController = require('../controllers/address.controller');
const { protect, optionalAuth } = require('../middleware/auth');

// Create a new address (Registered User or Guest)
router.post('/', optionalAuth, addressController.createAddress);

// Get all addresses of the logged-in user
router.get('/', protect, addressController.getAddresses);

// Get a specific address
router.get('/:uuid', optionalAuth, addressController.getAddressById);

// Update an address
router.put('/:uuid', optionalAuth, addressController.updateAddress);

// Delete an address
router.delete('/:uuid', optionalAuth, addressController.deleteAddress);

module.exports = router;
