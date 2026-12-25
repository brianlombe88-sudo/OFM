const NEXT_ORDER_STATUSES = Object.freeze({
  pending: ['processing', 'cancelled'],
  paid: ['processing', 'cancelled'],
  processing: ['ready', 'cancelled'],
  ready: ['shipped', 'delivered', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
});

function canTransitionOrderStatus(current, next) {
  return Object.prototype.hasOwnProperty.call(NEXT_ORDER_STATUSES, current) &&
    NEXT_ORDER_STATUSES[current].includes(next);
}

module.exports = { NEXT_ORDER_STATUSES, canTransitionOrderStatus };
