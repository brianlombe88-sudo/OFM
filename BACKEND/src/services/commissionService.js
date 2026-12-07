const { LEGACY_CURRENCY } = require('../constants/currencies');
const { toMinorUnits, fromMinorUnits } = require('./money');

const configuredRate = process.env.COMMISSION_RATE;
const COMMISSION_RATE = configuredRate === undefined ? 0.01 : Number(configuredRate);
if (!Number.isFinite(COMMISSION_RATE) || COMMISSION_RATE < 0 || COMMISSION_RATE > 1) {
  throw new Error('COMMISSION_RATE must be a number between 0 and 1');
}

function calculateCommission(amount, currency = LEGACY_CURRENCY) {
  const amountMinor = toMinorUnits(amount, currency);
  return fromMinorUnits(Math.round(amountMinor * COMMISSION_RATE), currency);
}

function calculateOrderTotals(productPrice, quantity, deliveryFee = 0, currency = LEGACY_CURRENCY) {
  const subtotalMinor = toMinorUnits(productPrice * quantity, currency);
  const deliveryFeeMinor = toMinorUnits(deliveryFee, currency);
  const platformFeeMinor = Math.round(subtotalMinor * COMMISSION_RATE);
  const deliveryFeeTaxMinor = Math.round(deliveryFeeMinor * COMMISSION_RATE);
  const subtotal = fromMinorUnits(subtotalMinor, currency);
  const platformFee = fromMinorUnits(platformFeeMinor, currency);
  const normalizedDeliveryFee = fromMinorUnits(deliveryFeeMinor, currency);
  const deliveryFeeTax = fromMinorUnits(deliveryFeeTaxMinor, currency);
  const totalAmount = fromMinorUnits(
    subtotalMinor + platformFeeMinor + deliveryFeeMinor + deliveryFeeTaxMinor,
    currency
  );

  return {
    subtotal,
    platformFee,
    deliveryFee: normalizedDeliveryFee,
    deliveryFeeTax,
    totalAmount,
    sellerReceives: subtotal
  };
}

module.exports = {
  calculateCommission,
  calculateOrderTotals
};
