const NEXT_ORDER_STATUSES = Object.freeze({
  pending: ['cancelled'],
  paid: ['processing'],
  processing: ['ready'],
  ready: ['shipped'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
});

function canTransitionOrderStatus(current, next) {
  return Object.prototype.hasOwnProperty.call(NEXT_ORDER_STATUSES, current) &&
    NEXT_ORDER_STATUSES[current].includes(next);
}

module.exports = { NEXT_ORDER_STATUSES, canTransitionOrderStatus };
