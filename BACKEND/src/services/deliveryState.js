const NEXT_DELIVERY_STATUSES = Object.freeze({
  accepted: 'pickedup',
  pickedup: 'intransit',
  intransit: 'delivered'
});

function getPreviousDeliveryStatus(nextStatus) {
  return Object.keys(NEXT_DELIVERY_STATUSES)
    .find(status => NEXT_DELIVERY_STATUSES[status] === nextStatus) || null;
}

function isAssignedTransporter(assignedTransporterId, actorId) {
  return Boolean(assignedTransporterId && actorId) &&
    String(assignedTransporterId) === String(actorId);
}

module.exports = { NEXT_DELIVERY_STATUSES, getPreviousDeliveryStatus, isAssignedTransporter };
