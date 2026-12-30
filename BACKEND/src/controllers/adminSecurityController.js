const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const Promotion = require('../models/Promotion');
const SecurityAlert = require('../models/SecurityAlert');
const AdminAuditLog = require('../models/AdminAuditLog');

const OWNER_EMAIL = 'brianlombe88@gmail.com';
const validId = id => mongoose.Types.ObjectId.isValid(id);
const cleanReason = reason => typeof reason === 'string' ? reason.trim().slice(0, 1000) : '';

async function audit(req, action, targetType, targetId, reason, metadata = {}) {
  await AdminAuditLog.create({ actor: req.user._id, action, targetType, targetId, reason, metadata });
}


const listPendingAgents = async (req, res) => {
  try {
    const agents = await User.find({ role: 'agent', approvalStatus: 'pending' })
      .select('-password').sort({ createdAt: 1 }).limit(100).lean();
    res.json({ agents });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load pending agent registrations.' });
  }
};

const createManagedAccount = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body || {};
    const allowedRoles = ['agent', 'farmer', 'transporter'];
    if (!allowedRoles.includes(role) || typeof name !== 'string' || !name.trim() ||
        typeof email !== 'string' || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim()) ||
        typeof phone !== 'string' || phone.trim().length < 6 ||
        typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: 'Provide a valid name, email, phone, account type and password of at least 8 characters.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) return res.status(409).json({ message: 'That email address is already registered.' });
    const user = await User.create({
      name: name.trim(), email: normalizedEmail, phone: phone.trim(), password, role,
      isActive: true, approvalStatus: role === 'agent' ? 'approved' : 'not_required',
      approvedAt: role === 'agent' ? new Date() : undefined,
      approvedBy: role === 'agent' ? req.user._id : undefined,
      registrationSource: 'admin', createdBy: req.user._id
    });
    await audit(req, 'account_created', 'user', user._id, 'Account created by administrator.', { role });
    res.status(201).json({ message: role === 'agent' ? 'Agent account created and activated.' : `${role} account created.`, user: { _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role, isActive: user.isActive, approvalStatus: user.approvalStatus } });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'That email address is already registered.' });
    res.status(500).json({ message: 'Unable to create this account.' });
  }
};

const reviewAgent = async (req, res) => {
  try {
    const { userId, decision, reason } = req.body || {};
    const note = cleanReason(reason);
    if (!validId(userId) || !['approve', 'reject'].includes(decision) || note.length < 8) {
      return res.status(400).json({ message: 'Choose approve or reject and provide a reason of at least 8 characters.' });
    }
    const agent = await User.findOne({ _id: userId, role: 'agent' });
    if (!agent) return res.status(404).json({ message: 'Agent account not found.' });
    if (agent.approvalStatus !== 'pending') return res.status(409).json({ message: 'This agent application has already been reviewed.' });
    if (decision === 'approve') {
      agent.approvalStatus = 'approved'; agent.approvedAt = new Date(); agent.approvedBy = req.user._id;
      agent.isActive = true;
    } else {
      agent.approvalStatus = 'rejected'; agent.rejectedAt = new Date(); agent.rejectedBy = req.user._id;
      agent.isActive = false;
    }
    agent.adminActionReason = note;
    await agent.save();
    await audit(req, decision === 'approve' ? 'agent_approved' : 'agent_rejected', 'user', agent._id, note);
    res.json({ message: decision === 'approve' ? 'Agent approved and activated. They can now use the common sign-in page.' : 'Agent application rejected.', agent: { _id: agent._id, name: agent.name, email: agent.email, role: agent.role, isActive: agent.isActive, approvalStatus: agent.approvalStatus } });
  } catch (error) {
    res.status(500).json({ message: 'Unable to review this agent application.' });
  }
};

const listUsers = async (req, res) => {
  try {
    const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 20));
    const filter = {};
    if (['buyer', 'farmer', 'marketeer', 'transporter', 'agent', 'admin'].includes(req.query.role)) filter.role = req.query.role;
    if (req.query.status === 'active') filter.isActive = true;
    if (req.query.status === 'inactive') filter.isActive = false;
    if (req.query.q) {
      const q = String(req.query.q).trim().replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 100);
      filter.$or = [{ name: { $regex: q, $options: 'i' } }, { email: { $regex: q, $options: 'i' } }, { phone: { $regex: q, $options: 'i' } }];
    }
    const [users, total] = await Promise.all([
      User.find(filter).select('-password').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter)
    ]);
    res.json({ users: users.map(({ password, ...user }) => user), total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error('Admin user search failed', error.message);
    res.status(500).json({ message: 'Unable to load user accounts.' });
  }
};

const updateUserStatus = async (req, res) => {
  try {
    const { userId, action } = req.body || {};
    const reason = cleanReason(req.body?.reason);
    if (!validId(userId) || !['suspend', 'reactivate', 'delete'].includes(action) || reason.length < 8) {
      return res.status(400).json({ message: 'Choose a valid action and provide a reason of at least 8 characters.' });
    }
    const target = await User.findById(userId);
    if (!target) return res.status(404).json({ message: 'Account not found.' });
    if (target.email.toLowerCase() === OWNER_EMAIL || target.role === 'admin' || target.isAdminDeleted) {
      return res.status(403).json({ message: 'Administrator accounts are protected from this action.' });
    }
    target.isActive = action === 'reactivate';
    if (action === 'delete') {
      target.isActive = false;
      target.isAdminDeleted = true;
      target.adminDeletedAt = new Date();
      target.adminDeactivatedAt = new Date();
      target.adminDeactivatedBy = req.user._id;
      target.adminActionReason = reason;
      target.name = 'Deleted OFM member';
      target.email = `deleted+${target._id}@deleted.ofm.invalid`;
      target.phone = `deleted-${target._id}`;
      target.profilePhoto = undefined;
      target.bio = undefined;
      target.location = undefined;
      target.coordinates = undefined;
      target.followers = [];
      target.following = [];
      target.isIdVerified = false;
      target.isFarmVerified = false;
      target.isTopSeller = false;
    } else {
      target.adminActionReason = reason;
      if (action === 'reactivate') {
        target.adminDeactivatedAt = undefined;
        target.adminDeactivatedBy = undefined;
      } else {
        target.adminDeactivatedAt = new Date();
        target.adminDeactivatedBy = req.user._id;
      }
    }
    await target.save();
    await audit(req, action === 'reactivate' ? 'user_reactivated' : action === 'delete' ? 'user_anonymised' : 'user_suspended', 'user', target._id, reason, { role: target.role });
    res.json({ message: action === 'reactivate' ? 'Account reactivated.' : action === 'delete' ? 'Account disabled and personal contact details anonymised.' : 'Account access suspended.', user: { _id: target._id, name: target.name, email: target.email, role: target.role, isActive: target.isActive } });
  } catch (error) {
    console.error('Admin account action failed', error.message);
    res.status(500).json({ message: 'Unable to update the account.' });
  }
};


const listListings = async (req, res) => {
  try {
    const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 30));
    const filter = {};
    if (req.query.q) {
      const q = String(req.query.q).trim().replace(/[^\\w\\s-]/g, '').slice(0, 100);
      filter.$or = [{ title: { $regex: q, $options: 'i' } }, { description: { $regex: q, $options: 'i' } }, { category: { $regex: q, $options: 'i' } }];
    }
    const [products, total] = await Promise.all([
      Product.find(filter).populate('seller', 'name email role').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Product.countDocuments(filter)
    ]);
    res.json({ products, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load marketplace listings.' });
  }
};

const moderateProduct = async (req, res) => {
  try {
    const { productId, action } = req.body || {};
    const reason = cleanReason(req.body?.reason);
    if (!validId(productId) || !['hide', 'restore'].includes(action) || reason.length < 8) {
      return res.status(400).json({ message: 'Choose a valid moderation action and provide a reason of at least 8 characters.' });
    }
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: 'Listing not found.' });
    product.isAdminHidden = action === 'hide';
    product.adminModeration = { action, reason, actor: req.user._id, at: new Date() };
    await product.save();
    await audit(req, action === 'hide' ? 'listing_hidden' : 'listing_restored', 'product', product._id, reason);
    res.json({ message: action === 'hide' ? 'Listing hidden from the marketplace.' : 'Listing restored.', productId: product._id, isAdminHidden: product.isAdminHidden });
  } catch (error) {
    console.error('Admin listing moderation failed', error.message);
    res.status(500).json({ message: 'Unable to moderate this listing.' });
  }
};

const createFeaturedPromotion = async (req, res) => {
  try {
    const { productId, startsAt, endsAt } = req.body || {};
    const reason = cleanReason(req.body?.reason);
    const start = startsAt ? new Date(startsAt) : new Date();
    const end = new Date(endsAt);
    if (!validId(productId) || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) ||
        start > new Date() || end <= new Date() || end <= start ||
        end - start > 30 * 24 * 60 * 60 * 1000 || reason.length < 8) {
      return res.status(400).json({ message: 'Feature a listing now, set an end date within 30 days, and provide a reason of at least 8 characters.' });
    }
    const product = await Product.findById(productId);
    if (!product || product.isPaused || product.isAdminHidden || product.isSoldOut) return res.status(404).json({ message: 'An active listing is required.' });
    const promotion = await Promotion.create({ product: product._id, seller: product.seller, type: 'featured', status: 'active', startsAt: start, endsAt: end, createdBy: req.user._id, approvedBy: req.user._id, auditReason: reason });
    product.isFeatured = true;
    product.featuredUntil = end;
    await product.save();
    await audit(req, 'listing_featured', 'promotion', promotion._id, reason, { productId: String(product._id), startsAt: start, endsAt: end });
    res.status(201).json({ promotion, message: 'Featured placement scheduled.' });
  } catch (error) {
    console.error('Admin promotion creation failed', error.message);
    res.status(500).json({ message: 'Unable to schedule this promotion.' });
  }
};

const listPromotions = async (req, res) => {
  try {
    const now = new Date();
    await Promotion.updateMany({ status: 'active', endsAt: { $lte: now } }, { $set: { status: 'expired' } });
    await Product.updateMany({ isFeatured: true, featuredUntil: { $lte: now } }, { $set: { isFeatured: false } });
    const promotions = await Promotion.find().populate('product', 'title price currency images').populate('seller', 'name email').sort({ createdAt: -1 }).limit(100);
    res.json({ promotions });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load promotions.' });
  }
};

const listSecurityAlerts = async (req, res) => {
  try {
    const status = ['open', 'acknowledged', 'resolved'].includes(req.query.status) ? req.query.status : 'open';
    const alerts = await SecurityAlert.find({ status }).populate('user', 'name email role').sort({ severity: -1, lastSeenAt: -1 }).limit(100);
    const unreadCount = await SecurityAlert.countDocuments({ status: 'open' });
    res.json({ alerts, unreadCount });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load security alerts.' });
  }
};

const updateSecurityAlert = async (req, res) => {
  try {
    const { alertId, action } = req.body || {};
    const reason = cleanReason(req.body?.reason);
    if (!validId(alertId) || !['acknowledge', 'resolve'].includes(action) || reason.length < 4) {
      return res.status(400).json({ message: 'Choose a valid alert action and provide a reason.' });
    }
    const alert = await SecurityAlert.findById(alertId);
    if (!alert) return res.status(404).json({ message: 'Alert not found.' });
    if (action === 'acknowledge') {
      alert.status = 'acknowledged';
      alert.acknowledgedAt = new Date();
      alert.acknowledgedBy = req.user._id;
    } else {
      alert.status = 'resolved';
      alert.resolvedAt = new Date();
      alert.resolvedBy = req.user._id;
    }
    await alert.save();
    await audit(req, `security_alert_${action}d`, 'security_alert', alert._id, reason, { severity: alert.severity, type: alert.type });
    res.json({ alert });
  } catch (error) {
    res.status(500).json({ message: 'Unable to update this alert.' });
  }
};

const listAuditLogs = async (req, res) => {
  try {
    const logs = await AdminAuditLog.find().populate('actor', 'name email role').sort({ createdAt: -1 }).limit(100).lean();
    res.json({ logs });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load the audit history.' });
  }
};

module.exports = { listUsers, listListings, updateUserStatus, moderateProduct, createFeaturedPromotion, listPromotions, listSecurityAlerts, updateSecurityAlert, listAuditLogs, listPendingAgents, createManagedAccount, reviewAgent };
