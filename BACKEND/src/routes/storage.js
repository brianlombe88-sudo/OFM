const express = require('express');
const router = express.Router();
const { auth, admin, authorize, facilityAgent } = require('../middleware/auth');
const {
  listFacilities, listManagedFacilities, listMyFacilities, createFacility,
  updateFacility, assignFacilityAgent, listRequests, createRequest, updateRequest
} = require('../controllers/storageController');
const {
  createAgentAccount, createAgentInvitation, acceptAgentInvitation, revokeAgentInvitation, getAgentDashboard, recordStorageFee, confirmStoragePayment
} = require('../controllers/agentController');

router.get('/facilities', listFacilities);
router.get('/facilities/manage', auth, admin, listManagedFacilities);
router.post('/facilities', auth, authorize(['admin', 'agent']), createFacility);
router.patch('/facilities/:id', auth, admin, updateFacility);
router.patch('/facilities/:id/agent', auth, admin, assignFacilityAgent);
router.get('/facilities/mine', auth, facilityAgent, listMyFacilities);
router.get('/requests', auth, listRequests);
router.post('/requests', auth, authorize(['buyer']), createRequest);
router.patch('/requests/:id', auth, updateRequest);

// Private invitation acceptance; token is single-use, email-bound and expires.
router.post('/agent-invitations/accept', acceptAgentInvitation);

// Dedicated facility-agent workspace and controlled operations.
router.post('/agent/invitations', auth, authorize(['admin', 'agent']), createAgentInvitation);
router.patch('/agent/invitations/:id/revoke', auth, authorize(['admin', 'agent']), revokeAgentInvitation);
router.get('/agent/dashboard', auth, facilityAgent, getAgentDashboard);
router.post('/agent/accounts', auth, facilityAgent, createAgentAccount);
router.post('/agent/requests/:id/fee', auth, facilityAgent, recordStorageFee);
router.post('/agent/requests/:id/payments', auth, facilityAgent, confirmStoragePayment);

module.exports = router;
