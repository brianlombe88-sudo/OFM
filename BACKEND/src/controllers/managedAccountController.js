const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const AccountInvitation = require('../models/AccountInvitation');
const AccountApplication = require('../models/AccountApplication');
const AdminAuditLog = require('../models/AdminAuditLog');
const { isApprovedFacilityAgent } = require('../middleware/requireApprovedFacilityAgent');

const clean = (value, max = 160) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function audit(actor, action, targetId, reason, metadata = {}, targetType = 'user') {
  await AdminAuditLog.create({
    actor: actor._id, action, targetType, targetId,
    reason, metadata
  });
}

async function createInvitation(req, res) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const isApprovedAgent = await isApprovedFacilityAgent(req.user);
    if (!isAdmin && !isApprovedAgent) {
      return res.status(403).json({ message: 'An administrator or approved facility agent must issue this invitation.' });
    }

    const invitedRole = clean(req.body?.role, 20).toLowerCase();
    const invitedEmail = clean(req.body?.email, 254).toLowerCase() || null;
    if (!['agent', 'farmer', 'transporter'].includes(invitedRole)) {
      return res.status(400).json({ message: 'This account type cannot be invited by this account.' });
    }
    if (invitedEmail && !emailPattern.test(invitedEmail)) {
      return res.status(400).json({ message: 'Enter a valid email address or leave it blank.' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const invitation = await AccountInvitation.create({
      tokenHash, invitedEmail, invitedRole, invitedBy: req.user._id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });
    await audit(req.user, 'managed_account_invitation_created', invitation._id,
      'Created a single-use, expiring account invitation.', { invitedRole, invitedEmail }, 'system');
    return res.status(201).json({
      invitation: { token: rawToken, invitedRole, invitedEmail, expiresAt: invitation.expiresAt },
      message: 'This private invitation can be used once and expires in seven days.'
    });
  } catch (error) {
    console.error('Managed account invitation failed:', error.message);
    return res.status(500).json({ message: 'Unable to create the invitation.' });
  }
}

async function registerInvitedAccount(req, res) {
  let claimedInvitationId = null;
  let createdUserId = null;
  try {
    const token = clean(req.body?.invitationToken, 200);
    const name = clean(req.body?.name, 100);
    const email = clean(req.body?.email, 254).toLowerCase();
    const phone = clean(req.body?.phone, 40);
    const password = req.body?.password;
    if (!/^[a-f0-9]{64}$/i.test(token) || !name ||
        !emailPattern.test(email) || phone.length < 6 ||
        typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return res.status(400).json({ message: 'Provide a valid invitation, name, email, phone and a password of at least 12 characters.' });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const invitation = await AccountInvitation.findOne({
      tokenHash, consumedAt: null, expiresAt: { $gt: new Date() }
    });
    if (!invitation) return res.status(400).json({ message: 'This invitation is invalid, expired or already used.' });
    if (invitation.invitedEmail && invitation.invitedEmail !== email) {
      return res.status(403).json({ message: 'This invitation belongs to a different email address.' });
    }
    if (await User.exists({ email })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const claimed = await AccountInvitation.findOneAndUpdate(
      { _id: invitation._id, consumedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { consumedAt: new Date() } }, { new: true }
    );
    if (!claimed) return res.status(409).json({ message: 'This invitation has already been used.' });
    claimedInvitationId = invitation._id;

    const userRole = invitation.invitedRole === 'agent' ? 'marketeer' : invitation.invitedRole;
    const user = await User.create({
      name, email, phone, password, role: userRole,
      isActive: false,
      isFacilityAgent: false,
      isIdVerified: false,
      isFarmVerified: false
    });
    createdUserId = user._id;

    const application = await AccountApplication.create({
      user: user._id, requestedRole: invitation.invitedRole, invitedBy: invitation.invitedBy
    });
    await AccountInvitation.updateOne(
      { _id: invitation._id }, { $set: { consumedBy: user._id } }
    );
    await audit({ _id: invitation.invitedBy }, 'managed_account_application_submitted',
      user._id, 'Account application submitted using a private invitation.',
      { requestedRole: invitation.invitedRole, applicationId: String(application._id) });

    return res.status(201).json({
      message: invitation.invitedRole === 'agent'
        ? 'Your facility-agent application has been submitted. An administrator must approve it before you can sign in.'
        : 'Your account application has been submitted. An administrator must verify it before you can sign in.',
      application: { id: application._id, role: invitation.invitedRole, status: application.status }
    });
  } catch (error) {
    if (createdUserId) {
      await User.deleteOne({ _id: createdUserId }).catch(() => {});
      await AccountApplication.deleteOne({ user: createdUserId }).catch(() => {});
    }
    if (claimedInvitationId) {
      await AccountInvitation.updateOne(
        { _id: claimedInvitationId, consumedBy: null },
        { $set: { consumedAt: null } }
      ).catch(() => {});
    }
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email or application already exists.' });
    console.error('Invited account registration failed:', error.message);
    return res.status(500).json({ message: 'Unable to submit the account application.' });
  }
}

async function listApplications(req, res) {
  try {
    if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Administrator access is required.' });
    const applications = await AccountApplication.find({ status: 'pending' })
      .populate('user', 'name email phone role isActive isIdVerified isFarmVerified isFacilityAgent')
      .populate('invitedBy', 'name email role')
      .sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ applications });
  } catch (error) {
    console.error('Account applications could not be loaded:', error.message);
    return res.status(500).json({ message: 'Unable to load account applications.' });
  }
}

async function reviewApplication(req, res) {
  try {
    if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Only an administrator can approve or reject applications.' });
    const { id } = req.params;
    const action = clean(req.body?.action, 20).toLowerCase();
    const reason = clean(req.body?.reason, 1000);
    if (!mongoose.Types.ObjectId.isValid(id) ||
        !['approve', 'reject'].includes(action) || reason.length < 8) {
      return res.status(400).json({ message: 'Choose approve or reject and provide a reason of at least 8 characters.' });
    }

    const application = await AccountApplication.findOne({ _id: id, status: 'pending' });
    if (!application) return res.status(404).json({ message: 'Pending application not found.' });
    const user = await User.findById(application.user);
    if (!user || user.isAdminDeleted) return res.status(404).json({ message: 'Applicant account not found.' });

    if (action === 'approve') {
      if (application.requestedRole === 'agent') {
        if (user.role !== 'marketeer') return res.status(409).json({ message: 'The applicant account role no longer matches this application.' });
        user.isFacilityAgent = true;
      } else if (application.requestedRole === 'farmer') {
        if (user.role !== 'farmer') return res.status(409).json({ message: 'The applicant account role no longer matches this application.' });
        user.isIdVerified = true;
        user.isFarmVerified = true;
      } else if (application.requestedRole === 'transporter') {
        if (user.role !== 'transporter') return res.status(409).json({ message: 'The applicant account role no longer matches this application.' });
        user.isIdVerified = true;
      }
      user.isActive = true;
    } else {
      user.isActive = false;
      user.isFacilityAgent = false;
    }
    await user.save();

    application.status = action === 'approve' ? 'approved' : 'rejected';
    application.reviewNote = reason;
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    await application.save();
    await audit(req.user, action === 'approve' ? 'managed_account_approved' : 'managed_account_rejected',
      user._id, reason, { requestedRole: application.requestedRole, applicationId: String(application._id) });

    return res.json({
      message: action === 'approve' ? 'Account verified and activated.' : 'Application rejected; account remains inactive.',
      application: { id: application._id, status: application.status },
      user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive, isFacilityAgent: user.isFacilityAgent, isIdVerified: user.isIdVerified, isFarmVerified: user.isFarmVerified }
    });
  } catch (error) {
    console.error('Account application review failed:', error.message);
    return res.status(500).json({ message: 'Unable to review this application.' });
  }
}

async function listMyInvitations(req, res) {
  try {
    const invitations = await AccountInvitation.find({ invitedBy: req.user._id })
      .select('invitedEmail invitedRole expiresAt consumedAt createdAt')
      .sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ invitations });
  } catch (error) {
    return res.status(500).json({ message: 'Unable to load invitations.' });
  }
}

module.exports = { createInvitation, registerInvitedAccount, listApplications, reviewApplication, listMyInvitations };
