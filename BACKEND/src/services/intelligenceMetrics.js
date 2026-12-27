function buildCategorySignals(demand = [], supply = []) {
  const rows = new Map();
  demand.forEach(item => {
    const category = String(item._id || 'Other');
    rows.set(category, { category, orders30d: Number(item.orders) || 0, activeListings: 0 });
  });
  supply.forEach(item => {
    const category = String(item._id || 'Other');
    const row = rows.get(category) || { category, orders30d: 0, activeListings: 0 };
    row.activeListings = Number(item.listings) || 0;
    rows.set(category, row);
  });
  return [...rows.values()]
    .map(row => ({
      ...row,
      ordersPerListing: row.activeListings
        ? Math.round((row.orders30d / row.activeListings) * 100) / 100
        : null
    }))
    .sort((a, b) => b.orders30d - a.orders30d || a.category.localeCompare(b.category));
}

module.exports = { buildCategorySignals };
