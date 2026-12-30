const STORAGE_TRANSITIONS = Object.freeze({
  requested: ['approved', 'rejected', 'cancelled'],
  approved: ['received'],
  received: ['stored'],
  stored: ['dispatched', 'collected'],
  dispatched: ['collected'],
  collected: [],
  rejected: [],
  cancelled: []
});

function canTransitionStorageStatus(current, next) {
  return Object.prototype.hasOwnProperty.call(STORAGE_TRANSITIONS, current) &&
    STORAGE_TRANSITIONS[current].includes(next);
}

function canRequestStorage(order) {
  return Boolean(order && ['processing', 'ready'].includes(order.status) && order.deliveryMethod === 'pickup');
}

function availableCapacity(capacity, reserved) {
  return Math.max(0, Number(capacity || 0) - Number(reserved || 0));
}

module.exports = { STORAGE_TRANSITIONS, canTransitionStorageStatus, canRequestStorage, availableCapacity };
