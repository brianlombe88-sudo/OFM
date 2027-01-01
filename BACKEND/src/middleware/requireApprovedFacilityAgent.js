const AccountApplication = require('../models/AccountApplication');

async function isApprovedFacilityAgent(user) {
  if (!user || user.role !== 'marketeer' || user.isFacilityAgent !== true || user.isActive !== true) return false;
  return Boolean(await AccountApplication.exists({
    user: user._id, requestedRole: 'agent', status: 'approved'
  }));
}

async function requireApprovedFacilityAgent(req, res, next) {
  try {
    if (!(await isApprovedFacilityAgent(req.user))) {
      return res.status(403).json({ message: 'An administrator-approved, active facility-agent account is required.' });
    }
    return next();
  } catch (error) {
    console.error('Facility-agent approval check failed:', error.message);
    return res.status(503).json({ message: 'Facility-agent permissions could not be verified. Please retry.' });
  }
}

module.exports = { isApprovedFacilityAgent, requireApprovedFacilityAgent };
