const jwt = require('jsonwebtoken');
const User = require('../models/User');

const validRoles = ['buyer', 'farmer', 'marketeer', 'transporter'];

const normalizeRole = (role) => {
  const nextRole = String(role || 'buyer').trim().toLowerCase();
  return validRoles.includes(nextRole) ? nextRole : 'buyer';
};

const register = async (req, res) => {
  try {
    const { name, email, phone, password, role, location, defaultCurrency } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone and password are required' });
    }

    const safeRole = normalizeRole(role);
    
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already registered' });
    
    const user = await User.create({
      name,
      email,
      phone,
      password,
      role: safeRole,
      defaultCurrency,
      location
    });
    
    const token = jwt.sign(
      { id: user._id }, 
      process.env.JWT_SECRET || 'secret', 
      { expiresIn: '30d' }
    );
    
    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        defaultCurrency: user.defaultCurrency
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    
    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });
    
    if (!user.isActive) return res.status(401).json({ message: 'Account deactivated' });
    
    const token = jwt.sign(
      { id: user._id }, 
      process.env.JWT_SECRET || 'secret', 
      { expiresIn: '30d' }
    );
    
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        defaultCurrency: user.defaultCurrency
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getMe = async (req, res) => {
  res.json({ user: req.user });
};

const updateProfile = async (req, res) => {
  try {
    const { name, phone, location, bio, profilePhoto, defaultCurrency } = req.body;
    const updates = { name, phone, location, bio, profilePhoto };
    if (defaultCurrency) updates.defaultCurrency = defaultCurrency;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true }
    ).select('-password');
    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { register, login, getMe, updateProfile };
