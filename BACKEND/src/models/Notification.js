const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  type: { type: String, required: true, maxlength: 60 },
  title: { type: String, required: true, maxlength: 120 },
  message: { type: String, required: true, maxlength: 500 },
  readAt: { type: Date, default: null }
}, { timestamps: true });

NotificationSchema.index({ user: 1, readAt: 1, createdAt: -1 });
module.exports = mongoose.model('Notification', NotificationSchema);
