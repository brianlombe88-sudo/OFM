const Cart = require('../models/Cart');
const Product = require('../models/Product');
const mongoose = require('mongoose');

function isValidCartQuantity(quantity) {
  return typeof quantity === 'number' && Number.isFinite(quantity) && quantity > 0 &&
    Math.abs(quantity * 100 - Math.round(quantity * 100)) < 1e-8;
}

const getCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id })
      .populate('items.product', 'title price currency unit quantity images');
    if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const addToCart = async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    if (!mongoose.Types.ObjectId.isValid(productId) || !isValidCartQuantity(quantity)) {
      return res.status(400).json({ message: 'A valid product id and positive quantity are required' });
    }
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.isSoldOut || product.quantity < quantity || quantity < product.minQuantity) {
      return res.status(400).json({ message: 'Requested quantity is not available' });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });

    const existing = cart.items.find(i => i.product.toString() === productId);
    if (existing) {
      if (existing.quantity + quantity > product.quantity ||
          existing.quantity + quantity < product.minQuantity) {
        return res.status(400).json({ message: 'Requested quantity is not available' });
      }
      existing.quantity += Number(quantity);
    } else {
      cart.items.push({
        product: productId,
        quantity: Number(quantity),
        priceAtAdd: product.price
      });
    }

    await cart.save();
    await cart.populate('items.product', 'title price currency unit images');
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const removeFromCart = async (req, res) => {
  try {
    const { productId } = req.body;
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    cart.items = cart.items.filter(i => i.product.toString() !== productId);
    await cart.save();
    await cart.populate('items.product', 'title price currency unit images');
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateCartItem = async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    if (!mongoose.Types.ObjectId.isValid(productId) || !isValidCartQuantity(quantity)) {
      return res.status(400).json({ message: 'A valid product id and positive quantity are required' });
    }
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    const item = cart.items.find(i => i.product.toString() === productId);
    if (!item) return res.status(404).json({ message: 'Item not in cart' });

    const product = await Product.findById(productId);
    if (!product || product.isSoldOut || quantity > product.quantity || quantity < product.minQuantity) {
      return res.status(400).json({ message: 'Requested quantity is not available' });
    }
    item.quantity = quantity;
    await cart.save();
    await cart.populate('items.product', 'title price currency unit images');
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const clearCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });
    cart.items = [];
    await cart.save();
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getCart,
  addToCart,
  removeFromCart,
  updateCartItem,
  clearCart
};
