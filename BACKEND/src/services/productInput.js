const { SUPPORTED_CURRENCIES, DEFAULT_CURRENCY } = require('../constants/currencies');

const PRODUCT_FIELDS = new Set([
  'title',
  'description',
  'category',
  'price',
  'currency',
  'unit',
  'quantity',
  'minQuantity',
  'location',
  'images'
]);
const LOCATION_FIELDS = new Set(['province', 'district', 'town']);
const ZERO_DECIMAL_CURRENCIES = new Set(['JPY']);

class ProductInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ProductInputError';
  }
}

function assertPlainObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ProductInputError(`${label} must be an object`);
  }
}

function validateText(value, field, maxLength, required = false) {
  if (typeof value !== 'string') {
    throw new ProductInputError(`${field} must be text`);
  }
  const normalized = value.trim();
  if ((required && !normalized) || normalized.length > maxLength) {
    throw new ProductInputError(`${field} is invalid`);
  }
  return normalized;
}

function validateProductInput(input, { partial = false, currentCurrency } = {}) {
  assertPlainObject(input, 'Product');

  const unknownFields = Object.keys(input).filter(field => !PRODUCT_FIELDS.has(field));
  if (unknownFields.length) {
    throw new ProductInputError(`Unsupported product field: ${unknownFields[0]}`);
  }

  if (!partial && (!Object.prototype.hasOwnProperty.call(input, 'title') ||
      !Object.prototype.hasOwnProperty.call(input, 'price'))) {
    throw new ProductInputError('Product title and price are required');
  }

  const result = {};
  const currency = input.currency === undefined
    ? currentCurrency || DEFAULT_CURRENCY
    : typeof input.currency === 'string' ? input.currency.toUpperCase() : '';
  if (input.currency !== undefined) {
    const normalizedCurrency = typeof input.currency === 'string' ? input.currency.toUpperCase() : '';
    if (!SUPPORTED_CURRENCIES.includes(normalizedCurrency)) {
      throw new ProductInputError('Currency is not supported');
    }
    result.currency = normalizedCurrency;
  }

  for (const [field, maxLength, required] of [
    ['title', 100, !partial],
    ['description', 1500, false],
    ['category', 60, false],
    ['unit', 24, false]
  ]) {
    if (Object.prototype.hasOwnProperty.call(input, field)) {
      result[field] = validateText(input[field], field, maxLength, required);
    }
  }

  for (const field of ['price', 'quantity', 'minQuantity']) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    const value = input[field];
    const digits = field === 'price' && ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2;
    const scale = 10 ** digits;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 ||
        Math.abs(value * scale - Math.round(value * scale)) > 1e-8) {
      throw new ProductInputError(`${field} must be a non-negative number with valid currency precision`);
    }
    if (field === 'price' && value <= 0) {
      throw new ProductInputError('price must be greater than zero');
    }
    if (field === 'minQuantity' && value < 1) {
      throw new ProductInputError('minQuantity must be at least one');
    }
    result[field] = value;
  }

  if (Object.prototype.hasOwnProperty.call(input, 'location')) {
    assertPlainObject(input.location, 'Location');
    const unknownLocationFields = Object.keys(input.location).filter(field => !LOCATION_FIELDS.has(field));
    if (unknownLocationFields.length) {
      throw new ProductInputError(`Unsupported location field: ${unknownLocationFields[0]}`);
    }
    result.location = {};
    for (const field of LOCATION_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(input.location, field)) {
        result.location[field] = validateText(input.location[field], `location.${field}`, 120);
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(input, 'images')) {
    if (!Array.isArray(input.images) || input.images.length > 5 ||
        input.images.some(image => typeof image !== 'string' || image.length > 2_500_000 ||
          !(/^(https:\/\/|data:image\/(?:jpeg|png|webp);base64,)/i).test(image))) {
      throw new ProductInputError('images must contain up to five valid image URLs or image data');
    }
    result.images = input.images;
  }

  return result;
}

module.exports = { ProductInputError, validateProductInput };
