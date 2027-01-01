const express = require('express');
const router = express.Router();
const { auth, admin, authorize } = require('../middleware/auth');
const { requireApprovedFacilityAgent } = require('../middleware/requireApprovedFacilityAgent');

const facilityManager = (req, res, next) => {
  if (req.user?.role === 'admin') return next();
  return requireApprovedFacilityAgent(req, res, next);
};
const {
  listFacilities, listManagedFacilities, listMyFacilities, createFacility,
  updateFacility, listRequests, createRequest, updateRequest
} = require('../controllers/storageController');

router.get('/facilities', listFacilities);
router.get('/facilities/manage', auth, admin, listManagedFacilities);
router.post('/facilities', auth, facilityManager, createFacility);
router.patch('/facilities/:id', auth, admin, updateFacility);
router.get('/facilities/mine', auth, requireApprovedFacilityAgent, listMyFacilities);
router.get('/requests', auth, listRequests);
router.post('/requests', auth, authorize(['buyer']), createRequest);
router.patch('/requests/:id', auth, updateRequest);

module.exports = router;
