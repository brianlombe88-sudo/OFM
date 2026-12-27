const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCategorySignals } = require('../src/services/intelligenceMetrics');

test('category signals combine demand and active supply without inventing missing values', () => {
  const result = buildCategorySignals(
    [{ _id: 'Vegetables', orders: 8 }, { _id: 'Grains', orders: 2 }],
    [{ _id: 'Vegetables', listings: 4 }, { _id: 'Fruit', listings: 3 }]
  );
  assert.deepEqual(result, [
    { category: 'Vegetables', orders30d: 8, activeListings: 4, ordersPerListing: 2 },
    { category: 'Grains', orders30d: 2, activeListings: 0, ordersPerListing: null },
    { category: 'Fruit', orders30d: 0, activeListings: 3, ordersPerListing: 0 }
  ]);
});

test('category signals handle empty inputs', () => {
  assert.deepEqual(buildCategorySignals(), []);
});
