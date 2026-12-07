class PaymentProviderUnavailableError extends Error {
  constructor() {
    super('Payment confirmation is unavailable until a payment provider is configured');
    this.name = 'PaymentProviderUnavailableError';
    this.statusCode = 503;
  }
}

async function processPayment() {
  throw new PaymentProviderUnavailableError();
}

async function verifyPayment() {
  throw new PaymentProviderUnavailableError();
}

module.exports = {
  processPayment,
  verifyPayment,
  PaymentProviderUnavailableError
};
