const express = require('express');
const router = express.Router();
const { auth, admin, authorize, facilityAgent } = require('../middleware/auth');
const {
  listFacilities, listManagedFacilities, listMyFacilities, createFacility,
  updateFacility, listRequests, createRequest, updateRequest
} = require('../controllers/storageController');

router.get('/facilities', listFacilities);
router.get('/facilities/manage', auth, admin, listManagedFacilities);
router.post('/facilities', auth, authorize(['admin', 'agent']), createFacility);
router.patch('/facilities/:id', auth, admin, updateFacility);
router.get('/facilities/mine', auth, facilityAgent, listMyFacilities);
router.get('/requests', auth, listRequests);
router.post('/requests', auth, authorize(['buyer']), createRequest);
router.patch('/requests/:id', auth, updateRequest);

module.exports = router;
