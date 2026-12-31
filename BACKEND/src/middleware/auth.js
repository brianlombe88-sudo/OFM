const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../services/jwtSecret');
const { recordAdminRouteProbe } = require('../services/securityMonitor');

const auth = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization || '';
    const [scheme, token] = authorization.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.isActive) return res.status(401).json({ message: 'Invalid authentication' });
    
    req.user = user;
    // Record authenticated activity at most once every two minutes.
    const presenceWindow = 2 * 60 * 1000;
    if (!user.lastSeenAt || Date.now() - new Date(user.lastSeenAt).getTime() > presenceWindow) {
      const lastSeenAt = new Date();
      user.lastSeenAt = lastSeenAt;
      User.updateOne({ _id: user._id }, { $set: { lastSeenAt } }).catch(error => {
        console.warn('Unable to update user presence:', error.message);
      });
    }
    next();
  } catch (error) {
    if (error.code === 'JWT_SECRET_MISSING') {
      return res.status(503).json({ message: 'Authentication service is unavailable' });
    }
    return res.status(401).json({ message: 'Invalid authentication' });
  }
};

const authorize = (allowedRoles = []) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
  if (allowedRoles.length && !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Not authorized for this action' });
  }
  next();
};

const facilityAgent = (req, res, next) => {
  if (!req.user?.isFacilityAgent) return res.status(403).json({ message: 'Assigned facility agent access required' });
  next();
};

const admin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    recordAdminRouteProbe(req);
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};


const requireVerifiedAccount = (req, res, next) => {
  const role = req.user?.role;
  const status = req.user?.verification?.status || 'not_submitted';
  if (['farmer', 'transporter'].includes(role) && ['pending', 'rejected'].includes(status)) {
    return res.status(403).json({
      message: status === 'rejected'
        ? 'Your identity or role verification was not approved. Contact OFM administration.'
        : 'Your account is awaiting administrator identity and role verification.'
    });
  }
  next();
};

module.exports = { auth, authorize, admin, facilityAgent, requireVerifiedAccount };
