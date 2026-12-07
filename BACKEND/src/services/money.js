const { LEGACY_CURRENCY } = require('../constants/currencies');

const ZERO_DECIMAL_CURRENCIES = new Set(['JPY']);

function currencyDigits(currency) {
  const code = currency || LEGACY_CURRENCY;
  return ZERO_DECIMAL_CURRENCIES.has(code) ? 0 : 2;
}

function toMinorUnits(amount, currency) {
  const value = Number(amount);
  if (!Number.isFinite(value)) throw new TypeError('Amount must be finite');
  return Math.round((value + Number.EPSILON) * (10 ** currencyDigits(currency)));
}

function fromMinorUnits(amount, currency) {
  return amount / (10 ** currencyDigits(currency));
}

function groupAmountsByCurrency(items, amountOf, currencyOf) {
  const totals = new Map();
  for (const item of items) {
    const rawCurrency = currencyOf(item);
    const currency = rawCurrency ? String(rawCurrency).toUpperCase() : LEGACY_CURRENCY;
    const amount = Number(amountOf(item));
    if (!Number.isFinite(amount)) continue;
    totals.set(currency, (totals.get(currency) || 0) + toMinorUnits(amount, currency));
  }
  return [...totals].map(([currency, amount]) => ({
    currency,
    amount: fromMinorUnits(amount, currency)
  }));
}

module.exports = { currencyDigits, toMinorUnits, fromMinorUnits, groupAmountsByCurrency };
