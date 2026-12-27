const CACHE_NAME = 'ofm-public-shell-v1'
const APP_SHELL = ['/', '/offline.html', '/icons/ofm-icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('ofm-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)

  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // Never cache API responses, authentication, account setup, or transactions.
  if (url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/owner-setup') ||
      url.pathname.startsWith('/login') ||
      url.pathname.startsWith('/register')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME)
        return (await cache.match('/offline.html')) || Response.error()
      })
    )
    return
  }

  // Cache only versioned Vite assets and the app icon. All other requests stay network-only.
  const isVersionedAsset = url.pathname.startsWith('/assets/')
  const isAppIcon = url.pathname === '/icons/ofm-icon.svg'
  if (!isVersionedAsset && !isAppIcon) return

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request)
      if (cached) return cached

      const response = await fetch(request)
      if (response.ok && response.type === 'basic') {
        cache.put(request, response.clone())
      }
      return response
    })
  )
})
