const express = require('express');
const router = express.Router();
const { auth, admin, authorize } = require('../middleware/auth');

const facilityManager = (req, res, next) => {
  if (req.user?.role === 'admin' || (req.user?.role === 'marketeer' && req.user?.isFacilityAgent === true && req.user?.isActive === true)) return next();
  return res.status(403).json({ message: 'Administrator or approved facility-agent access required.' });
};
const {
  listFacilities, listManagedFacilities, listMyFacilities, createFacility,
  updateFacility, listRequests, createRequest, updateRequest
} = require('../controllers/storageController');

router.get('/facilities', listFacilities);
router.get('/facilities/manage', auth, admin, listManagedFacilities);
router.post('/facilities', auth, facilityManager, createFacility);
router.patch('/facilities/:id', auth, admin, updateFacility);
router.get('/facilities/mine', auth, (req, res, next) => {
  if (req.user?.role === 'marketeer' && req.user?.isFacilityAgent === true) return next();
  return res.status(403).json({ message: 'Approved facility-agent access required.' });
}, listMyFacilities);
router.get('/requests', auth, listRequests);
router.post('/requests', auth, authorize(['buyer']), createRequest);
router.patch('/requests/:id', auth, updateRequest);

module.exports = router;
