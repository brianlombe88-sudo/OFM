const Notification = require('../models/Notification');

function createBestEffortNotifier(createNotification, logger = console) {
  return async function sendNotification(notification) {
    if (!notification?.user) return false;
    try {
      await createNotification(notification);
      return true;
    } catch (error) {
      // Notifications are an optional branch of the order lifecycle. A storage
      // failure must never turn a successful order/delivery mutation into a
      // failed API response that encourages the user to retry the mutation.
      logger.warn('OFM notification could not be stored:', error?.message || 'Unknown error');
      return false;
    }
  };
}

const sendNotification = createBestEffortNotifier(
  notification => Notification.create(notification)
);

async function notify(user, order, type, title, message) {
  return sendNotification({ user, order: order?._id, type, title, message });
}

async function notifyOrderParties(order, type, title, message, transporter) {
  if (!order) return [];
  const recipients = [...new Set([order.buyer, order.seller, transporter].filter(Boolean).map(String))];
  return Promise.all(recipients.map(user => notify(user, order, type, title, message)));
}

module.exports = { createBestEffortNotifier, notify, notifyOrderParties };
