const Product = require('../models/Product');
const User = require('../models/User');
const mongoose = require('mongoose');
const { SUPPORTED_CURRENCIES, DEFAULT_CURRENCY } = require('../constants/currencies');
const { ProductInputError, validateProductInput } = require('../services/productInput');

const publicError = (res, error, operation) => {
  if (error instanceof ProductInputError || error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: error instanceof ProductInputError ? error.message : 'Invalid product data' });
  }
  console.error(`${operation} failed`, error);
  return res.status(500).json({ message: 'Unable to process the product request' });
};

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createProduct = async (req, res) => {
  try {
    const data = validateProductInput(req.body, {
      currentCurrency: req.user.defaultCurrency || DEFAULT_CURRENCY
    });
    data.currency = data.currency || req.user.defaultCurrency || DEFAULT_CURRENCY;
    data.isSoldOut = (data.quantity ?? 0) <= 0;
    const product = await Product.create({ ...data, seller: req.user._id });
    res.status(201).json({ product });
  } catch (error) {
    return publicError(res, error, 'Create product');
  }
};

const getMyProducts = async (req, res) => {
  try {
    const products = await Product.find({ seller: req.user._id }).sort({ createdAt: -1 });
    res.json({ products });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getProducts = async (req, res) => {
  try {
    const { q, category, currency, sort = 'newest', minPrice, maxPrice, province, district, sellerType, page = 1, limit = 20 } = req.query;
    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    if (!Number.isInteger(pageNumber) || pageNumber < 1 ||
        !Number.isInteger(limitNumber) || limitNumber < 1 || limitNumber > 100) {
      return res.status(400).json({ message: 'Invalid pagination values' });
    }
    if (currency && !SUPPORTED_CURRENCIES.includes(String(currency).toUpperCase())) {
      return res.status(400).json({ message: 'Currency is not supported' });
    }
    if (!['newest', 'price_asc', 'price_desc'].includes(sort)) {
      return res.status(400).json({ message: 'Invalid sort option' });
    }
    if (sort !== 'newest' && !currency) {
      return res.status(400).json({ message: 'Choose a currency when sorting by price' });
    }
    if ((minPrice !== undefined || maxPrice !== undefined) && !currency) {
      return res.status(400).json({ message: 'Choose a currency when filtering by price' });
    }
    const min = minPrice === undefined ? undefined : Number(minPrice);
    const max = maxPrice === undefined ? undefined : Number(maxPrice);
    if ((min !== undefined && (!Number.isFinite(min) || min < 0)) ||
        (max !== undefined && (!Number.isFinite(max) || max < 0)) ||
        (min !== undefined && max !== undefined && min > max)) {
      return res.status(400).json({ message: 'Invalid price range' });
    }

    const filter = { isSoldOut: false, isPaused: { $ne: true }, isAdminHidden: { $ne: true } };
    const clauses = [];

    if (q) {
      const safeQuery = escapeRegex(String(q).slice(0, 100));
      clauses.push({ $or: [
        { title: { $regex: safeQuery, $options: 'i' } },
        { description: { $regex: safeQuery, $options: 'i' } }
      ] });
    }
    if (category) filter.category = category;
    if (currency) {
      const code = String(currency).toUpperCase();
      if (code === 'NGN') {
        clauses.push({ $or: [{ currency: code }, { currency: { $exists: false } }] });
      } else {
        filter.currency = code;
      }
    }
    if (clauses.length) filter.$and = clauses;
    filter.$and = [...(filter.$and || []), { $or: [{ isFeatured: { $ne: true } }, { featuredUntil: { $gt: new Date() } }] }];
    if (min !== undefined || max !== undefined) {
      filter.price = {};
      if (min !== undefined) filter.price.$gte = min;
      if (max !== undefined) filter.price.$lte = max;
    }
    if (province) filter['location.province'] = province;
    if (district) filter['location.district'] = district;

    if (sellerType) {
      const sellers = await User.find({ role: sellerType }).select('_id');
      filter.seller = { $in: sellers.map(s => s._id) };
    }

    const skip = (pageNumber - 1) * limitNumber;
    const sortOrder = sort === 'price_asc' && currency
      ? { price: 1, createdAt: -1 }
      : sort === 'price_desc' && currency
        ? { price: -1, createdAt: -1 }
        : { createdAt: -1 };
    const products = await Product.find(filter)
      .sort({ isFeatured: -1, ...sortOrder })
      .skip(skip)
      .limit(limitNumber)
      .populate('seller', 'name role defaultCurrency rating location.province location.district location.town');
    
    const total = await Product.countDocuments(filter);
    res.json({ products, total, page: pageNumber, pages: Math.ceil(total / limitNumber) });
  } catch (error) {
    console.error('List products failed', error);
    res.status(500).json({ message: 'Unable to load products' });
  }
};

const getProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }
    const product = await Product.findById(req.params.id)
      .populate('seller', 'name role defaultCurrency rating completedTransactions location.province location.district location.town');
    if (!product || product.isAdminHidden) return res.status(404).json({ message: 'Product not found' });
    res.json({ product });
  } catch (error) {
    console.error('Get product failed', error);
    res.status(500).json({ message: 'Unable to load product' });
  }
};

const updateProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (!product.seller.equals(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const updates = validateProductInput(req.body, { partial: true, currentCurrency: product.currency });
    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: 'Provide at least one supported product field' });
    }
    product.set(updates);
    if (Object.prototype.hasOwnProperty.call(updates, 'quantity')) {
      product.isSoldOut = updates.quantity <= 0;
    }
    await product.save();
    res.json({ product });
  } catch (error) {
    return publicError(res, error, 'Update product');
  }
};

const deleteProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product id' });
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (!product.seller.equals(req.user._id)) {
      return res.status(403).json({ message: req.user.role === 'admin' ? 'Use the admin moderation centre to hide listings while preserving marketplace records.' : 'Not authorized' });
    }
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: 'Product deleted' });
  } catch (error) {
    console.error('Delete product failed', error);
    res.status(500).json({ message: 'Unable to delete product' });
  }
};

const bulkUpdateProducts = async (req, res) => {
  try {
    const { productIds, action, percent, quantity } = req.body || {};
    if (!Array.isArray(productIds) || productIds.length < 1 || productIds.length > 100 || productIds.some(id => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({ message: 'Select between 1 and 100 valid listings' });
    }
    const filter = { _id: { $in: productIds }, seller: req.user._id };
    let update;
    if (action === 'pause' || action === 'unpause') update = { $set: { isPaused: action === 'pause' } };
    else if (action === 'discount' && Number.isFinite(Number(percent)) && Number(percent) > 0 && Number(percent) <= 90) update = { $mul: { price: 1 - Number(percent) / 100 } };
    else if (action === 'stock' && Number.isFinite(Number(quantity)) && Number(quantity) >= 0) update = { $set: { quantity: Number(quantity), isSoldOut: Number(quantity) <= 0 } };
    else return res.status(400).json({ message: 'Choose a valid bulk action and value' });
    const result = await Product.updateMany(filter, update, { runValidators: true });
    return res.json({ matchedCount: result.matchedCount, modifiedCount: result.modifiedCount });
  } catch (error) {
    console.error('Bulk product update failed', error);
    return res.status(500).json({ message: 'Unable to update selected listings' });
  }
};

const getCategories = async (req, res) => {
  try {
    const categories = await Product.distinct('category');
    res.json({ categories: categories.filter(c => c) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createProduct,
  getMyProducts,
  getProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  bulkUpdateProducts,
  getCategories
};
