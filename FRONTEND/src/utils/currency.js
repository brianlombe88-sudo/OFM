export const DEFAULT_SELLER_CURRENCY = 'ZMW'
export const LEGACY_PRODUCT_CURRENCY = 'NGN'

export const CURRENCY_OPTIONS = [
  ['ZMW', 'Zambian Kwacha'], ['USD', 'US Dollar'], ['NGN', 'Nigerian Naira'],
  ['ZAR', 'South African Rand'], ['GBP', 'British Pound'], ['EUR', 'Euro'],
  ['KES', 'Kenyan Shilling'], ['TZS', 'Tanzanian Shilling'], ['UGX', 'Ugandan Shilling'],
  ['GHS', 'Ghanaian Cedi'], ['BWP', 'Botswana Pula'], ['RWF', 'Rwandan Franc'],
  ['CAD', 'Canadian Dollar'], ['AUD', 'Australian Dollar'], ['INR', 'Indian Rupee'],
  ['CNY', 'Chinese Yuan'], ['AED', 'UAE Dirham'], ['JPY', 'Japanese Yen'],
  ['CHF', 'Swiss Franc'], ['SAR', 'Saudi Riyal']
].map(([code, name]) => ({ code, name }))

const supported = new Set(CURRENCY_OPTIONS.map(option => option.code))

export function normalizeCurrency(currency, fallback = LEGACY_PRODUCT_CURRENCY) {
  const code = String(currency || '').toUpperCase()
  return supported.has(code) ? code : fallback
}

export function getProductCurrency(product) {
  return normalizeCurrency(product?.currency)
}

export function formatCurrency(amount, currency = LEGACY_PRODUCT_CURRENCY) {
  const code = normalizeCurrency(currency)
  const value = Number(amount)
  const safeValue = Number.isFinite(value) ? value : 0
  try {
    const formatted = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2
    }).format(safeValue)
    return `${formatted} ${code}`
  } catch {
    return `${code} ${safeValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
  }
}

export function groupAmountsByCurrency(items, amountOf, currencyOf) {
  const groups = new Map()
  items.forEach(item => {
    const currency = normalizeCurrency(currencyOf(item))
    groups.set(currency, (groups.get(currency) || 0) + Number(amountOf(item) || 0))
  })
  return [...groups].map(([currency, amount]) => ({ currency, amount }))
}
