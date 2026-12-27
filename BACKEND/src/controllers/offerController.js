const mongoose = require('mongoose');
const Offer = require('../models/Offer');
const Product = require('../models/Product');
const Notification = require('../models/Notification');

async function notify(user, title, message) {
  await Notification.create({ user, type: 'marketplace_offer', title, message });
}
async function listOffers(req, res) {
  try {
    const filter = req.user.role === 'buyer' ? { buyer: req.user._id }
      : ['farmer', 'marketeer'].includes(req.user.role) ? { seller: req.user._id }
        : req.user.role === 'admin' ? {} : { buyer: req.user._id };
    const offers = await Offer.find(filter).populate('buyer', 'name role').populate('seller', 'name role')
      .populate('product', 'title images price currency unit').sort({ updatedAt: -1 }).limit(100);
    res.json({ offers });
  } catch (error) {
    console.error('List offers failed', error);
    res.status(500).json({ message: 'Unable to load offers right now.' });
  }
}
async function createOffer(req, res) {
  try {
    if (req.user.role !== 'buyer') return res.status(403).json({ message: 'Only buyers can send an offer or pre-order request.' });
    const { productId, quantity, offeredPrice, kind = 'offer', expectedDate, message = '' } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(productId)) return res.status(400).json({ message: 'Choose a valid produce listing.' });
    if (!['offer', 'preorder'].includes(kind)) return res.status(400).json({ message: 'Choose an offer or pre-order.' });
    const product = await Product.findById(productId);
    if (!product || product.isPaused || product.seller.equals(req.user._id) ||
        (kind === 'offer' && (product.isSoldOut || product.quantity < Number(quantity))))
      return res.status(400).json({ message: 'This listing is unavailable or does not have enough stock for a price offer.' });
    const qty = Number(quantity), price = Number(offeredPrice);
    if (!Number.isFinite(qty) || qty <= 0 || (kind === 'offer' && qty > product.quantity) || !Number.isFinite(price) || price <= 0 || String(message).length > 500)
      return res.status(400).json({ message: 'Enter a valid quantity, price and message.' });
    if (kind === 'preorder' && (!expectedDate || Number.isNaN(Date.parse(expectedDate)) || new Date(expectedDate) <= new Date()))
      return res.status(400).json({ message: 'Choose an expected availability date in the future.' });
    const offer = await Offer.create({
      buyer: req.user._id, seller: product.seller, product: product._id, productTitle: product.title,
      currency: product.currency || 'ZMW', unit: product.unit || 'unit', kind, quantity: qty,
      askingPrice: product.price, offeredPrice: price,
      expectedDate: kind === 'preorder' ? new Date(expectedDate) : undefined,
      message: String(message).trim(),
      events: [{ actor: req.user._id, action: 'created', price, note: String(message).trim() }]
    });
    await notify(product.seller, kind === 'preorder' ? 'New pre-order request' : 'New price offer',
      (req.user.name || 'A buyer') + ' sent a request for ' + product.title + '.');
    res.status(201).json({ offer, message: 'Your request has been sent to the seller.' });
  } catch (error) {
    console.error('Create offer failed', error);
    res.status(500).json({ message: 'Unable to send your request right now.' });
  }
}
async function respondToOffer(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid request.' });
    const { action, price, note = '' } = req.body || {};
    if (!['accept', 'reject', 'counter', 'withdraw'].includes(action)) return res.status(400).json({ message: 'Choose a valid response.' });
    if (String(note).length > 500) return res.status(400).json({ message: 'Message is too long.' });
    const offer = await Offer.findById(req.params.id);
    if (!offer) return res.status(404).json({ message: 'Request not found.' });
    const isBuyer = offer.buyer.equals(req.user._id), isSeller = offer.seller.equals(req.user._id);
    if (!isBuyer && !isSeller) return res.status(403).json({ message: 'You cannot access this request.' });
    if (['accepted', 'rejected', 'withdrawn'].includes(offer.status)) return res.status(409).json({ message: 'This request is already closed.' });
    if (action === 'withdraw' && (!isBuyer || offer.status !== 'pending_seller')) return res.status(403).json({ message: 'Only the buyer can withdraw a request awaiting the seller.' });
    if (action !== 'withdraw' && ((offer.status === 'pending_seller' && !isSeller) || (offer.status === 'pending_buyer' && !isBuyer)))
      return res.status(403).json({ message: 'It is the other party’s turn to respond.' });
    if (action === 'counter') {
      const nextPrice = Number(price);
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) return res.status(400).json({ message: 'Enter a valid counter-offer price.' });
      offer.offeredPrice = nextPrice;
      offer.status = isSeller ? 'pending_buyer' : 'pending_seller';
      offer.events.push({ actor: req.user._id, action: 'countered', price: nextPrice, note: String(note).trim() });
    } else if (action === 'accept') {
      offer.status = 'accepted'; offer.events.push({ actor: req.user._id, action: 'accepted', price: offer.offeredPrice, note: String(note).trim() });
    } else if (action === 'reject') {
      offer.status = 'rejected'; offer.events.push({ actor: req.user._id, action: 'rejected', note: String(note).trim() });
    } else {
      offer.status = 'withdrawn'; offer.events.push({ actor: req.user._id, action: 'withdrawn', note: String(note).trim() });
    }
    await offer.save();
    await notify(isBuyer ? offer.seller : offer.buyer, 'Offer update', 'The other party updated the request for ' + offer.productTitle + '.');
    res.json({ offer, message: 'Your response has been saved.' });
  } catch (error) {
    console.error('Respond to offer failed', error);
    res.status(500).json({ message: 'Unable to update this request right now.' });
  }
}
module.exports = { listOffers, createOffer, respondToOffer };
