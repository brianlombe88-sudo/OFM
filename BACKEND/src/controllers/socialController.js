const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../services/jwtSecret');
const User = require('../models/User');
const Product = require('../models/Product');

const getCommunityDirectory = async (req, res) => {
  try {
    const role = String(req.params.role || '').toLowerCase();
    const allowedRoles = ['farmer', 'buyer', 'transporter'];
    if (!allowedRoles.includes(role)) return res.status(400).json({ message: 'Invalid community directory.' });
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(60, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
    const query = String(req.query.q || '').trim().slice(0, 80);
    const filter = { role, isActive: true };
    if (query) {
      const safe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\const getCommunityDirectory = async (req, res) => {
  try {
    const role = String(req.params.role || '').toLowerCase();
    if (!['farmer', 'buyer', 'transporter'].includes(role)) {
      return res.status(400).json({ message: 'Invalid community directory.' });
    }
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(60, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
    const query = String(req.query.q || '').trim().slice(0, 80);
    const filter = { role, isActive: true };
    if (query) {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\const getPublicProfile = async (req, res) => {');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { 'location.town': { $regex: escaped, $options: 'i' } },
        { 'location.district': { $regex: escaped, $options: 'i' } },
        { 'location.province': { $regex: escaped, $options: 'i' } }
      ];
    }
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name role location rating completedTransactions profilePhoto bio isIdVerified isFarmVerified isTopSeller lastSeenAt createdAt')
        .sort({ lastSeenAt: -1, createdAt: -1 })
        .skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter)
    ]);
    const onlineCutoff = Date.now() - 5 * 60 * 1000;
    const members = users.map(user => ({
      ...user,
      isOnline: Boolean(user.lastSeenAt && new Date(user.lastSeenAt).getTime() >= onlineCutoff)
    }));
    res.set('Cache-Control', 'private, no-store');
    res.json({ users: members, total, page, limit });
  } catch (error) {
    console.error('Get community directory failed', error);
    res.status(500).json({ message: 'Unable to load the community directory.' });
  }
};

const getPublicProfile = async (req, res) => {');
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { 'location.town': { $regex: safe, $options: 'i' } },
        { 'location.district': { $regex: safe, $options: 'i' } },
        { 'location.province': { $regex: safe, $options: 'i' } }
      ];
    }
    const [users, total] = await Promise.all([
      User.find(filter).select('name role location rating completedTransactions profilePhoto bio isIdVerified isFarmVerified isTopSeller lastSeenAt createdAt')
        .sort({ lastSeenAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter)
    ]);
    const onlineCutoff = Date.now() - 5 * 60 * 1000;
    const members = users.map(user => ({
      ...user,
      isOnline: Boolean(user.lastSeenAt && new Date(user.lastSeenAt).getTime() >= onlineCutoff)
    }));
    res.set('Cache-Control', 'private, no-store');
    res.json({ users: members, total, page, limit });
  } catch (error) {
    console.error('Get community directory failed', error);
    res.status(500).json({ message: 'Unable to load the community directory.' });
  }
};

const getPublicProfile = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid profile id' });
    const user = await User.findById(req.params.id).select('name role location rating completedTransactions profilePhoto bio followers following isIdVerified isFarmVerified isTopSeller createdAt');
    if (!user || !user.isActive) return res.status(404).json({ message: 'Seller profile not found' });
    const products = await Product.find({ seller: user._id, isSoldOut: false, isPaused: { $ne: true } }).sort({ createdAt: -1 }).limit(30);
    let isFollowing = false;
    const authorization = req.headers.authorization || '';
    if (authorization.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authorization.slice(7), getJwtSecret());
        const viewer = await User.findById(decoded.id).select('following');
        isFollowing = Boolean(viewer?.following?.some(id => String(id) === String(user._id)));
      } catch { isFollowing = false; }
    }
    const totalLikes = products.reduce((sum, product) => sum + (product.likes?.length || 0), 0);
    res.json({
      user: {
        ...user.toObject(),
        followerCount: user.followers?.length || 0,
        followingCount: user.following?.length || 0,
        totalLikes,
        isFollowing,
        followers: undefined,
        following: undefined
      },
      products
    });
  } catch (error) {
    console.error('Get public profile failed', error);
    res.status(500).json({ message: 'Unable to load seller profile' });
  }
};

const toggleFollow = async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(targetId)) return res.status(400).json({ message: 'Invalid seller id' });
    if (String(req.user._id) === String(targetId)) return res.status(400).json({ message: 'You cannot follow your own account' });
    const target = await User.findOne({ _id: targetId, isActive: true });
    if (!target) return res.status(404).json({ message: 'Seller not found' });
    const alreadyFollowing = (req.user.following || []).some(id => String(id) === String(targetId));
    const operation = alreadyFollowing ? '$pull' : '$addToSet';
    await Promise.all([
      User.updateOne({ _id: req.user._id }, { [operation]: { following: target._id } }),
      User.updateOne({ _id: target._id }, { [operation]: { followers: req.user._id } })
    ]);
    const followerCount = await User.countDocuments({ followers: target._id });
    res.json({ following: !alreadyFollowing, followerCount });
  } catch (error) {
    console.error('Toggle follow failed', error);
    res.status(500).json({ message: 'Unable to update follow status' });
  }
};

const toggleProductLike = async (req, res) => {
  try {
    const productId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(productId)) return res.status(400).json({ message: 'Invalid product id' });
    const product = await Product.findById(productId).select('likes');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const liked = (product.likes || []).some(id => String(id) === String(req.user._id));
    const update = liked ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } };
    const updated = await Product.findByIdAndUpdate(productId, update, { new: true }).select('likes');
    res.json({ liked: !liked, likes: updated.likes.length });
  } catch (error) {
    console.error('Toggle product like failed', error);
    res.status(500).json({ message: 'Unable to update product like' });
  }
};

module.exports = { getPublicProfile, getCommunityDirectory, toggleFollow, toggleProductLike };
