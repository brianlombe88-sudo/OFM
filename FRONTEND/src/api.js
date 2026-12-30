const USE_SAME_ORIGIN_GATEWAY = import.meta.env.PROD && !import.meta.env.VITE_API_URL
const API_URL = import.meta.env.VITE_API_URL || (
  import.meta.env.PROD
    ? ''
    : 'http://localhost:5000'
)

const IS_RENDER_BACKEND = USE_SAME_ORIGIN_GATEWAY || /\.onrender\.com(?:\/|$)/i.test(API_URL)
const IS_LOCAL_BACKEND = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(API_URL)
const HEALTH_CHECK_TIMEOUT_MS = 7000
const BACKEND_WAKE_TIMEOUT_MS = 75000
const BACKEND_RETRY_DELAY_MS = 2500

const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))

const USER_SERVICE_ERROR = 'OFM is having trouble connecting right now. Please try again shortly.'

// Parse API responses defensively. Proxies and hosting platforms sometimes
// return HTML error pages; never expose their markup or JSON parser errors.
async function parseApiResponse(response) {
  const raw = await response.text()
  if (!raw) return {}

  try {
    return JSON.parse(raw)
  } catch (error) {
    console.error('OFM API returned a non-JSON response:', {
      status: response.status,
      contentType: response.headers.get('content-type'),
      error
    })
    return {
      success: false,
      message: USER_SERVICE_ERROR,
      statusCode: response.status
    }
  }
}


export async function waitForBackend() {
  if (!IS_RENDER_BACKEND) return

  const deadline = Date.now() + BACKEND_WAKE_TIMEOUT_MS

  while (Date.now() < deadline) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS)
    let response

    try {
      response = await fetch(`${API_URL}/health`, {
        cache: 'no-store',
        signal: controller.signal
      })
    } catch {
      // A network error is transient while the free service is starting.
    } finally {
      clearTimeout(timeout)
    }

    if (response?.ok) return
    if (response && ![502, 503, 504].includes(response.status)) {
      throw new Error(`OFM could not connect to its service (HTTP ${response.status}).`)
    }

    if (Date.now() >= deadline) break
    await delay(BACKEND_RETRY_DELAY_MS)
  }

  throw new Error('The marketplace is unavailable right now. Please try again shortly.')
}

async function sendAuthRequest(path, data, timeoutMs) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: controller.signal
    })
  } finally {
    clearTimeout(timeout)
  }
}

async function submitAuthRequest(path, data) {
  try {
    // Bound the first attempt so a sleeping or unreachable backend cannot
    // leave the sign-in/register button spinning indefinitely.
    let response
    try {
      response = await sendAuthRequest(path, data, 12000)
    } catch (error) {
      if (error instanceof TypeError && IS_LOCAL_BACKEND) {
        throw new Error('The local OFM backend is not reachable. Start the backend, or sign in at https://ofm-nine.vercel.app/login.')
      }
      if (!IS_RENDER_BACKEND) throw error

      // A timeout/network failure may mean Render is still waking up.
      await waitForBackend()
      response = await sendAuthRequest(path, data, 20000)
    }

    if (IS_RENDER_BACKEND && [502, 503, 504].includes(response.status)) {
      await waitForBackend()
      response = await sendAuthRequest(path, data, 20000)
    }

    return await parseApiResponse(response)
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The OFM server did not respond in time. Please try again.')
    }
    throw error
  }
}

async function fetchReadJson(url, options = {}) {
  let response

  try {
    response = await fetch(url, options)
  } catch {
    await waitForBackend()
    response = await fetch(url, options)
  }

  if ([502, 503, 504].includes(response.status)) {
    await waitForBackend()
    response = await fetch(url, options)
  }

  return parseApiResponse(response)
}

// Auth
export async function health() {
  const res = await fetch(`${API_URL}/health`);
  return parseApiResponse(res);
}

export async function register(user) {
  return submitAuthRequest('/api/auth/register', user)
}

export async function login(creds) {
  return submitAuthRequest('/api/auth/login', creds)
}

export async function bootstrapOwner(details) {
  return submitAuthRequest('/api/auth/owner-setup', details)
}

export async function getMe(token) {
  const res = await fetch(`${API_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  const data = await parseApiResponse(res)
  return { ...data, statusCode: res.status }
}

export async function updateProfile(profile, token) {
  const res = await fetch(`${API_URL}/api/auth/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(profile)
  })
  return parseApiResponse(res);
}

// Products
export async function getProducts(filters = {}) {
  const params = new URLSearchParams();
  if (filters.q) params.append('q', filters.q);
  if (filters.category) params.append('category', filters.category);
  if (filters.minPrice) params.append('minPrice', filters.minPrice);
  if (filters.maxPrice) params.append('maxPrice', filters.maxPrice);
  if (filters.province) params.append('province', filters.province);
  if (filters.currency) params.append('currency', filters.currency);
  if (filters.sort) params.append('sort', filters.sort);
  if (filters.page) params.append('page', filters.page);
  if (filters.limit) params.append('limit', filters.limit);
  
  return fetchReadJson(`${API_URL}/api/products?${params}`)
}

export async function getCategories() {
  return fetchReadJson(`${API_URL}/api/products/categories`)
}

export async function getProduct(id) {
  return fetchReadJson(`${API_URL}/api/products/${id}`)
}

export async function getMyProducts(token) {
  const res = await fetch(`${API_URL}/api/products/mine`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  return parseApiResponse(res)
}

export async function createProduct(product, token) {
  const res = await fetch(`${API_URL}/api/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(product)
  })
  return parseApiResponse(res);
}

export async function updateProduct(id, product, token) {
  const res = await fetch(`${API_URL}/api/products/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(product)
  })
  return parseApiResponse(res);
}

export async function deleteProduct(id, token) {
  const res = await fetch(`${API_URL}/api/products/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  })
  return parseApiResponse(res);
}

// Cart
export async function getCart(token) {
  const res = await fetch(`${API_URL}/api/cart`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  return parseApiResponse(res);
}

export async function addToCart(productId, quantity, token) {
  const res = await fetch(`${API_URL}/api/cart/add`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ productId, quantity }) })
  const data = await parseApiResponse(res)
  if (res.ok) window.dispatchEvent(new Event('ofm:cart-updated'))
  return data
}

export async function removeFromCart(productId, token) {
  const res = await fetch(`${API_URL}/api/cart/remove`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ productId }) })
  const data = await parseApiResponse(res)
  if (res.ok) window.dispatchEvent(new Event('ofm:cart-updated'))
  return data
}

export async function updateCartItem(productId, quantity, token) {
  const res = await fetch(`${API_URL}/api/cart/update`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ productId, quantity }) })
  const data = await parseApiResponse(res)
  if (res.ok) window.dispatchEvent(new Event('ofm:cart-updated'))
  return data
}

export async function clearCart(token) {
  const res = await fetch(`${API_URL}/api/cart/clear`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
  const data = await parseApiResponse(res)
  if (res.ok) window.dispatchEvent(new Event('ofm:cart-updated'))
  return data
}

// Orders
export async function checkout(items, deliveryMethod, deliveryAddress, paymentMethod, token) {
  const res = await fetch(`${API_URL}/api/orders/checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ items, deliveryMethod, deliveryAddress, paymentMethod })
  })
  return parseApiResponse(res);
}

export async function createOrder(productId, quantity, deliveryMethod, deliveryAddress, token) {
  const res = await fetch(`${API_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ productId, quantity, deliveryMethod, deliveryAddress })
  })
  return parseApiResponse(res);
}

export async function getOrders(role, token) {
  const res = await fetch(`${API_URL}/api/orders?role=${role || 'buyer'}`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  return parseApiResponse(res);
}

export async function getOrder(id, token) {
  const res = await fetch(`${API_URL}/api/orders/${id}`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  return parseApiResponse(res);
}

export async function updateOrderStatus(id, status, token) {
  const res = await fetch(`${API_URL}/api/orders/${id}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status })
  })
  return parseApiResponse(res);
}

export async function confirmDelivery(orderId, token) {
  const res = await fetch(`${API_URL}/api/orders/${orderId}/confirm-delivery`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }
  })
  return parseApiResponse(res)
}

export async function openOrderDispute(orderId, reason, description, token) {
  const res = await fetch(`${API_URL}/api/orders/${orderId}/disputes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ reason, description })
  })
  return parseApiResponse(res)
}

export async function confirmPayment(orderId, paymentRef, token) {
  const res = await fetch(`${API_URL}/api/orders/payment/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ orderId, paymentRef })
  })
  return parseApiResponse(res);
}

// Reviews
export async function createReview(orderId, rating, comment, type, token, tags = []) {
  const res = await fetch(`${API_URL}/api/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ orderId, rating, comment, type, tags })
  })
  return parseApiResponse(res);
}

export async function getProductReviews(productId) {
  return fetchReadJson(`${API_URL}/api/review/product/${productId}`)
}

export async function getUserReviews(userId) {
  return fetchReadJson(`${API_URL}/api/review/user/${userId}`)
}

export async function getAvailableDeliveryJobs(filters = {}, token) {
  const params = new URLSearchParams()
  if (filters.page) params.set('page', filters.page)
  if (filters.limit) params.set('limit', filters.limit)
  if (filters.province) params.set('province', filters.province)
  if (filters.district) params.set('district', filters.district)
  return fetch(`${API_URL}/api/delivery?${params}`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => parseApiResponse(res))
}

export async function getMyDeliveries(token) {
  return fetch(`${API_URL}/api/delivery/my`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => parseApiResponse(res))
}

export async function acceptDelivery(deliveryRequestId, token) {
  return fetch(`${API_URL}/api/delivery/accept`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ deliveryRequestId })
  }).then(res => parseApiResponse(res))
}

export async function updateDeliveryStatus(deliveryRequestId, status, token, proof = {}) {
  return fetch(`${API_URL}/api/delivery/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ deliveryRequestId, status, receivedBy: proof.receivedBy, note: proof.note })
  }).then(res => parseApiResponse(res))
}

export async function getAdminDashboard(token) {
  return fetch(`${API_URL}/api/admin/dashboard`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => parseApiResponse(res))
}

export async function getAdminTransactions(token, page = 1) {
  const params = new URLSearchParams({ page: String(page), limit: '20' })
  return fetch(`${API_URL}/api/admin/transactions?${params}`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => parseApiResponse(res))
}

export async function getAdminProducts(token, page = 1) {
  const params = new URLSearchParams({ page: String(page), limit: '8' })
  return fetch(`${API_URL}/api/admin/products?${params}`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => parseApiResponse(res))
}

// Public community counts for the marketplace landing page
export async function getCommunityStats() {
  const data = await fetchReadJson(`${API_URL}/api/community/stats`)
  if (data.message && !data.stats) throw new Error(data.message)
  return data
}

export async function trackAnalyticsEvent(event) {
  try {
    const res = await fetch(`${API_URL}/api/analytics/event`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event), keepalive: true })
    return res.ok
  } catch { return false }
}
export async function getSellerAnalytics(token) {
  return fetchReadJson(`${API_URL}/api/analytics/seller`, { headers: { Authorization: `Bearer ${token}` } })
}
export async function getAdminIntelligence(token) {
  return fetchReadJson(`${API_URL}/api/analytics/admin`, { headers: { Authorization: `Bearer ${token}` } })
}
export async function getPublicProfile(userId) { return fetchReadJson(`${API_URL}/api/users/${userId}`) }
export async function getCommunityDirectory(role, page = 1, search = '') {
  const apiRole = ({ farmers: 'farmer', marketeers: 'marketeer', buyers: 'buyer', transporters: 'transporter' })[role] || role;
  const params = new URLSearchParams({ page: String(page), limit: '30' });
  if (search.trim()) params.set('q', search.trim());
  const data = await fetchReadJson(`${API_URL}/api/users/directory/${encodeURIComponent(apiRole)}?${params}`);
  if (data.statusCode === 404) throw new Error('This directory will become available when the OFM backend update is released.');
  if (data.message && !Array.isArray(data.users)) throw new Error(data.message);
  return data;
}
export async function followUser(userId, token) {
  const res = await fetch(`${API_URL}/api/users/${userId}/follow`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
  return parseApiResponse(res)
}
export async function likeProduct(productId, token) {
  const res = await fetch(`${API_URL}/api/products/${productId}/like`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
  return parseApiResponse(res)
}
export async function bulkUpdateProducts(productIds, action, value, token) {
  const payload = { productIds, action, ...(action === 'discount' ? { percent: value } : action === 'stock' ? { quantity: value } : {}) }
  const res = await fetch(`${API_URL}/api/products/bulk`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) })
  return parseApiResponse(res)
}

export async function getNotifications(token) {
  const res = await fetch(`${API_URL}/api/notifications`, { headers: { Authorization: `Bearer ${token}` } })
  return parseApiResponse(res)
}

export async function markNotificationRead(id, token) {
  const res = await fetch(`${API_URL}/api/notifications/${id}/read`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}` }
  })
  return parseApiResponse(res)
}

// Public OFM asking-price summaries (not verified transaction prices)
export async function getMarketPrices(filters = {}) {
  const params = new URLSearchParams()
  if (filters.province) params.set('province', filters.province)
  if (filters.category) params.set('category', filters.category)
  if (filters.currency) params.set('currency', filters.currency)

  // Some deployed API versions do not yet expose this endpoint. Check that
  // the response is JSON before trying to use it; HTML error pages must never
  // be passed to JSON parsing or shown to marketplace users.
  try {
    const summary = await fetchReadJson(`${API_URL}/api/market-prices?${params}`)
    if (Array.isArray(summary?.prices)) return summary
  } catch {
    // Continue with the public-listings compatibility path below.
  }

  const listingResult = await getProducts({ limit: 100 })
  const listings = Array.isArray(listingResult?.products) ? listingResult.products : []
  const groups = new Map()
  listings.filter(item => !item.isSoldOut && !item.isPaused && Number(item.price) > 0).forEach(item => {
    const currencyCode = item.currency || 'NGN'
    const provinceName = item.location?.province || 'Not specified'
    const categoryName = item.category || 'Other'
    const unitName = item.unit || 'unit'
    if (filters.province && filters.province !== provinceName) return
    if (filters.category && filters.category !== categoryName) return
    if (filters.currency && filters.currency !== currencyCode) return
    const key = [categoryName, provinceName, currencyCode, unitName].join('|')
    const group = groups.get(key) || { category: categoryName, province: provinceName, currency: currencyCode, unit: unitName, listingCount: 0, lowest: Infinity, highest: 0, total: 0, latestListing: item.createdAt }
    const price = Number(item.price)
    group.listingCount += 1
    group.lowest = Math.min(group.lowest, price)
    group.highest = Math.max(group.highest, price)
    group.total += price
    if (new Date(item.createdAt) > new Date(group.latestListing || 0)) group.latestListing = item.createdAt
    groups.set(key, group)
  })
  const prices = Array.from(groups.values()).map(group => ({
    ...group, average: Math.round(group.total / group.listingCount * 100) / 100,
    lowest: Math.round(group.lowest * 100) / 100, highest: Math.round(group.highest * 100) / 100
  })).sort((a, b) => a.province.localeCompare(b.province) || a.category.localeCompare(b.category))
  return {
    source: 'OFM active seller listings', priceType: 'asking_prices',
    disclaimer: 'These are asking prices from active OFM listings, not verified market transaction prices or official market quotations.',
    updatedAt: new Date().toISOString(), prices,
    filters: {
      provinces: [...new Set(listings.map(item => item.location?.province).filter(Boolean))].sort(),
      categories: [...new Set(listings.map(item => item.category).filter(Boolean))].sort()
    }
  }
}


// Buyer offers and pre-order requests
export async function getOffers(token) { const res = await fetch(API_URL + '/api/offers', { headers: { Authorization: 'Bearer ' + token } }); return parseApiResponse(res) }
export async function createOfferRequest(payload, token) { const res = await fetch(API_URL + '/api/offers', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(payload) }); return parseApiResponse(res) }
export async function respondToOffer(id, payload, token) { const res = await fetch(API_URL + '/api/offers/' + id + '/respond', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(payload) }); return parseApiResponse(res) }


// Storage & collection network
export async function getStorageFacilities() { return fetchReadJson(`${API_URL}/api/storage/facilities`) }
export async function getManagedStorageFacilities(token) { return fetch(`${API_URL}/api/storage/facilities/manage`, { headers: { Authorization: `Bearer ${token}` } }).then(res => parseApiResponse(res)) }
export async function getMyStorageFacilities(token) { return fetch(`${API_URL}/api/storage/facilities/mine`, { headers: { Authorization: `Bearer ${token}` } }).then(res => parseApiResponse(res)) }
export async function createStorageFacility(payload, token) { return fetch(`${API_URL}/api/storage/facilities`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) }).then(res => parseApiResponse(res)) }
export async function updateStorageFacility(id, status, token) { return fetch(`${API_URL}/api/storage/facilities/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ status }) }).then(res => parseApiResponse(res)) }
export async function getStorageRequests(token) { return fetch(`${API_URL}/api/storage/requests`, { headers: { Authorization: `Bearer ${token}` } }).then(res => parseApiResponse(res)) }
export async function createStorageRequest(payload, token) { return fetch(`${API_URL}/api/storage/requests`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) }).then(res => parseApiResponse(res)) }
export async function updateStorageRequest(id, action, note, token) { return fetch(`${API_URL}/api/storage/requests/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, note }) }).then(res => parseApiResponse(res)) }


// Private Admin Control & Security Centre
async function adminSecurityRequest(path, token, options = {}) {
  const response = await fetch(`${API_URL}/api/admin/security${path}`, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`, ...(options.headers || {}) }
  });
  const data = await parseApiResponse(response);
  if (!response.ok) throw new Error(data.message || 'Admin request failed.');
  return data;
}
export async function getSecurityUsers(token, params = {}) {
  const query = new URLSearchParams(params);
  return adminSecurityRequest(`/users?${query}`, token);
}
export async function updateSecurityUser(token, payload) {
  return adminSecurityRequest('/users/status', token, { method: 'PATCH', body: JSON.stringify(payload) });
}
export async function moderateSecurityListing(token, payload) {
  return adminSecurityRequest('/listings/moderate', token, { method: 'PATCH', body: JSON.stringify(payload) });
}
export async function getSecurityAlerts(token, status = 'open') {
  return adminSecurityRequest(`/security-alerts?status=${encodeURIComponent(status)}`, token);
}
export async function updateSecurityAlert(token, payload) {
  return adminSecurityRequest('/security-alerts', token, { method: 'PATCH', body: JSON.stringify(payload) });
}
export async function getAdminAuditLogs(token) {
  return adminSecurityRequest('/audit-logs', token);
}
export async function getAdminPromotions(token) {
  return adminSecurityRequest('/promotions', token);
}
export async function featureAdminListing(token, payload) {
  return adminSecurityRequest('/promotions/featured', token, { method: 'POST', body: JSON.stringify(payload) });
}

export async function getSecurityListings(token, params = {}) {
  const query = new URLSearchParams(params);
  return adminSecurityRequest(`/listings?${query}`, token);
}


// Phase 12 · facility agent operations and controlled account onboarding
export async function getAgentDashboard(token) {
  const response = await fetch(`${API_URL}/api/storage/agent/dashboard`, { headers: { Authorization: `Bearer ${token}` } })
  return parseApiResponse(response)
}
export async function createAgentAccount(payload, token) {
  const response = await fetch(`${API_URL}/api/storage/agent/accounts`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload)
  })
  return parseApiResponse(response)
}
export async function recordStorageFee(id, payload, token) {
  const response = await fetch(`${API_URL}/api/storage/agent/requests/${id}/fee`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload)
  })
  return parseApiResponse(response)
}
export async function confirmStoragePayment(id, payload, token) {
  const response = await fetch(`${API_URL}/api/storage/agent/requests/${id}/payments`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload)
  })
  return parseApiResponse(response)
}
export async function createAdminAccount(payload, token) {
  const response = await fetch(`${API_URL}/api/admin/accounts`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload)
  })
  return parseApiResponse(response)
}

export async function assignStorageAgent(id, agentEmail, token) {
  const response = await fetch(`${API_URL}/api/storage/facilities/${id}/agent`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ agentEmail })
  })
  return parseApiResponse(response)
}


// Phase 12 · private agent invitations and administrator-only approval
export async function createAgentInvitation(email, token) {
  const response = await fetch(`${API_URL}/api/storage/agent/invitations`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email })
  })
  return { ...(await parseApiResponse(response)), statusCode: response.status }
}
export async function acceptAgentInvitation(payload) {
  const response = await fetch(`${API_URL}/api/storage/agent-invitations/accept`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  })
  return { ...(await parseApiResponse(response)), statusCode: response.status }
}
export async function getPendingAgentApprovals(token) {
  const response = await fetch(`${API_URL}/api/admin/agent-approvals`, { headers: { Authorization: `Bearer ${token}` } })
  return { ...(await parseApiResponse(response)), statusCode: response.status }
}
export async function reviewAgentApproval(id, action, token) {
  const response = await fetch(`${API_URL}/api/admin/agent-approvals/${id}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action })
  })
  return { ...(await parseApiResponse(response)), statusCode: response.status }
}


export async function revokeAgentInvitation(id, token) {
  const response = await fetch(`${API_URL}/api/storage/agent/invitations/${id}/revoke`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}` }
  })
  return { ...(await parseApiResponse(response)), statusCode: response.status }
}
