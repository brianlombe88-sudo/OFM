const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { SUPPORTED_CURRENCIES, DEFAULT_CURRENCY } = require('../constants/currencies');
const { getJwtSecret } = require('../services/jwtSecret');

const validRoles = ['buyer', 'farmer', 'marketeer', 'transporter'];
const profileFields = new Set(['name', 'phone', 'location', 'bio', 'profilePhoto', 'defaultCurrency']);
const profileLocationFields = new Set(['province', 'district', 'town', 'address']);

const normalizeRole = (role) => {
  const nextRole = String(role || 'buyer').trim().toLowerCase();
  return validRoles.includes(nextRole) ? nextRole : 'buyer';
};

const register = async (req, res) => {
  try {
    const jwtSecret = getJwtSecret();
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ message: 'Registration details are required' });
    }
    const { name, email, phone, password, role, location, defaultCurrency } = req.body;

    if (typeof name !== 'string' || typeof email !== 'string' ||
        typeof phone !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Name, email, phone and password are required' });
    }
    const normalizedName = name.trim();
    const normalizedEmail = email.trim();
    const normalizedPhone = phone.trim();
    if (!normalizedName || normalizedName.length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
        normalizedPhone.length < 6 || normalizedPhone.length > 40) {
      return res.status(400).json({ message: 'Registration details are invalid' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: 'Password must be between 8 and 128 characters' });
    }
    if (role !== undefined &&
        (typeof role !== 'string' || !validRoles.includes(role.trim().toLowerCase()))) {
      return res.status(400).json({ message: 'Role is not supported' });
    }
    const normalizedCurrency = defaultCurrency === undefined
      ? DEFAULT_CURRENCY
      : typeof defaultCurrency === 'string' ? defaultCurrency.toUpperCase() : '';
    if (!SUPPORTED_CURRENCIES.includes(normalizedCurrency)) {
      return res.status(400).json({ message: 'Currency is not supported' });
    }
    if (location !== undefined &&
        (!location || typeof location !== 'object' || Array.isArray(location) ||
          Object.keys(location).some(field => !profileLocationFields.has(field)) ||
          Object.values(location).some(value => typeof value !== 'string' || value.length > 200))) {
      return res.status(400).json({ message: 'Location is invalid' });
    }

    const safeRole = normalizeRole(role);
    
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) return res.status(400).json({ message: 'Email already registered' });
    
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      password,
      role: safeRole,
      defaultCurrency: normalizedCurrency,
      location
    });
    
    const token = jwt.sign(
      { id: user._id }, 
      jwtSecret,
      { expiresIn: '30d' }
    );
    
    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isFacilityAgent: Boolean(user.isFacilityAgent),
        defaultCurrency: user.defaultCurrency
      }
    });
  } catch (error) {
    if (error.code === 'JWT_SECRET_MISSING') {
      return res.status(503).json({ message: 'Authentication service is unavailable' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: 'Registration details are invalid' });
    }
    console.error('Registration failed', error);
    return res.status(500).json({ message: 'Unable to register account' });
  }
};

const login = async (req, res) => {
  try {
    const jwtSecret = getJwtSecret();
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) ||
        typeof req.body.email !== 'string' || typeof req.body.password !== 'string') {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const email = req.body.email.trim();
    const password = req.body.password;
    if (!email || !password || password.length > 128) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    
    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });
    
    if (!user.isActive) return res.status(401).json({ message: 'Account deactivated' });
    
    const token = jwt.sign(
      { id: user._id }, 
      jwtSecret,
      { expiresIn: '30d' }
    );
    
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isFacilityAgent: Boolean(user.isFacilityAgent),
        defaultCurrency: user.defaultCurrency
      }
    });
  } catch (error) {
    if (error.code === 'JWT_SECRET_MISSING') {
      return res.status(503).json({ message: 'Authentication service is unavailable' });
    }
    console.error('Login failed', error);
    return res.status(500).json({ message: 'Unable to log in' });
  }
};

const getMe = async (req, res) => {
  res.json({ user: req.user });
};

const updateProfile = async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ message: 'Profile must be an object' });
    }
    const unknownField = Object.keys(body).find(field => !profileFields.has(field));
    if (unknownField) return res.status(400).json({ message: `Unsupported profile field: ${unknownField}` });

    const updates = {};
    for (const field of ['name', 'phone', 'bio', 'profilePhoto']) {
      if (body[field] === undefined) continue;
      if (typeof body[field] !== 'string' || body[field].length > (field === 'bio' ? 2000 : 500)) {
        return res.status(400).json({ message: `${field} is invalid` });
      }
      updates[field] = body[field].trim();
    }
    if (body.defaultCurrency !== undefined) {
      if (!SUPPORTED_CURRENCIES.includes(body.defaultCurrency)) {
        return res.status(400).json({ message: 'Currency is not supported' });
      }
      updates.defaultCurrency = body.defaultCurrency;
    }
    if (body.location !== undefined) {
      if (!body.location || typeof body.location !== 'object' || Array.isArray(body.location)) {
        return res.status(400).json({ message: 'Location is invalid' });
      }
      const locationField = Object.keys(body.location).find(field => !profileLocationFields.has(field));
      if (locationField) return res.status(400).json({ message: `Unsupported location field: ${locationField}` });
      for (const value of Object.values(body.location)) {
        if (typeof value !== 'string' || value.length > 200) {
          return res.status(400).json({ message: 'Location is invalid' });
        }
      }
      updates.location = body.location;
    }
    if (!Object.keys(updates).length) return res.status(400).json({ message: 'Provide profile fields to update' });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true, runValidators: true }
    ).select('-password');
    res.json({ user });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: 'Profile details are invalid' });
    }
    console.error('Profile update failed', error);
    return res.status(500).json({ message: 'Unable to update profile' });
  }
};

module.exports = { register, login, getMe, updateProfile };
