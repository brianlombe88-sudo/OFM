const Notification = require('../models/Notification');
const mongoose = require('mongoose');

async function listNotifications(req, res) {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 }).limit(50);
    const unreadCount = await Notification.countDocuments({ user: req.user._id, readAt: null });
    res.json({ notifications, unreadCount });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load notifications.' });
  }
}

async function markNotificationRead(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid notification id.' });
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) return res.status(404).json({ message: 'Notification not found.' });
    res.json({ notification });
  } catch (error) {
    res.status(500).json({ message: 'Unable to update notification.' });
  }
}

module.exports = { listNotifications, markNotificationRead };
