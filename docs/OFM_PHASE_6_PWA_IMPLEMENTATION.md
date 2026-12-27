# OFM Phase 6 — PWA implementation and safety notes

**Branch:** `feature/ofm-pwa-readiness-2026-12`  
**Scope:** Frontend-only Progressive Web App readiness. Production configuration, backend APIs, authentication, database and payment flows are unchanged.

## Implemented

- Added `FRONTEND/public/manifest.webmanifest` with OFM identity, standalone display, start URL, scope, orientation, theme/background colours and scalable app icon.
- Added a scalable OFM SVG icon under `FRONTEND/public/icons/ofm-icon.svg`.
- Added PWA metadata and manifest/icon links to `FRONTEND/index.html`.
- Registered `/sw.js` in production builds only, and only when the browser supports service workers.
- Added an offline fallback page explaining that private data is not available offline.
- Added a conservative service worker:
  - precaches only the public app entry page, offline fallback and public icon;
  - caches versioned Vite assets and the public icon only;
  - never caches `/api/`, login, registration or owner-setup requests;
  - does not cache cart, orders, dashboards, account data or payment responses;
  - uses network-only navigation with a generic offline fallback;
  - removes older OFM caches when the new worker activates.

## Deliberate limitations

- This is an installability foundation, not a complete offline marketplace. Product listings, account pages, carts, orders and dashboards still require a network connection.
- The icon is vector-based. Browser installation and iOS home-screen icon selection must be checked on real supported devices; add platform-specific raster icons if device testing identifies a compatibility gap.
- Install prompts are browser-controlled. The site does not force an install prompt.
- Service-worker registration is enabled only in production, not Vite development mode.

## Verification required before release

- Run the frontend production build and repository CI.
- Inspect the manifest and service worker from the Vercel preview.
- Confirm the service worker controls the preview origin and that the offline fallback appears when navigation is attempted offline.
- Confirm API/auth/transaction requests are never returned from Cache Storage.
- Test Android Chrome install flow and iOS Safari Add to Home Screen on physical devices.
- Do not merge to production without owner approval.
