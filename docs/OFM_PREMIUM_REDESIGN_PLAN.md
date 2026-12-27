# OFM Premium Redesign — Engineering Plan

**Branch:** `redesign/ofm-premium-mobile-2026-12`  
**Base branch:** `main`  
**Base commit:** `8b8b4eecd853afaacf487fbd6f5f51f9417921dc`  
**Frontend root:** `FRONTEND`  
**Production frontend:** `https://ofm-nine.vercel.app`  
**Production API:** `https://ofm-backend.onrender.com`

This file is the durable project brief for the OFM redesign. Keep it updated as phases are completed so future contributors can find the design decisions and implementation status in one predictable place.

## Safety boundary

- All redesign work belongs on this branch only.
- Do not merge, push to `main`, or deploy to production without explicit owner approval.
- Do not change either Vercel configuration file, Vercel project settings, root directory, build/install commands, output directory, rewrites, environment variables, backend deployment, secrets, or database.
- Do not change backend routes, schemas, auth, order, payment, delivery, or API contracts as part of a visual redesign.
- Preserve all existing user-facing routes and working flows.
- Do not replace live API data with mock data or invent reviews, ratings, seller verification, sales, or trust claims.
- Do not add dependencies unless a concrete need is demonstrated and the owner approves.
- Keep changes small and reviewable. Build and test after each coherent phase.
- A GitHub branch does not include uncommitted files that exist only on a developer's local computer. Reconcile any local-only work before opening a pull request.

## Repository audit — baseline

The repository is a public GitHub project with `main` as its default branch. The current main commit is the base SHA recorded above.

### Frontend

- React 18, Vite 5, React Router 6, Tailwind CSS 3 and Bootstrap 5.3.
- Vercel frontend root is `FRONTEND`; there are Vercel rewrite/build configuration files at repository root and in `FRONTEND`. Neither is in redesign scope.
- Existing public routes: home, marketplace, product details, login and registration.
- Existing authenticated routes: add product, cart, orders, order detail, seller dashboard, buyer dashboard, transporter dashboard and admin dashboard.
- Existing marketplace browsing loads real API listings and supports search, category, currency, sort, price range, province and pagination filters.
- Seller currency preferences and per-listing currencies are already represented in the frontend and backend.
- Existing product details include seller/listing information, stock, cart/order actions and buyer reviews.
- Existing dashboards use actual API data and role checks.
- Existing CSS already defines the OFM forest-green / cream design tokens, shared controls, cards, responsive breakpoints and reduced-motion handling. Extend and refine it rather than replacing the styling system.
- Existing frontend dependencies do not include a dedicated icon package. Prefer accessible inline SVG/CSS icon components or use existing capabilities; do not add a package casually.
- The frontend imports Bootstrap CSS and then the custom OFM stylesheet. Preserve this order unless a tested reason requires otherwise.

### Backend capabilities relevant to the UI

- Existing models include users, products, carts, orders, reviews, transactions and delivery requests.
- Existing API route groups cover auth, products, cart, orders, delivery, reviews and admin.
- Product data includes seller, category, price, currency, unit, quantity, location, images and stock status.
- Orders preserve original listing currency and include order/payment/delivery fields.
- Delivery requests have pickup/dropoff information, transporter assignment and a delivery status lifecycle.
- The frontend must not display unsupported capabilities such as in-app chat, push notifications, saved searches, wishlist persistence, seller verification, live GPS tracking or proof-of-delivery uploads unless a real implementation is confirmed.

## Design direction

Create a premium African agricultural marketplace: editorial, warm, confident, modern and distinctive. Maintain the existing OFM forest-green, deep evergreen, sage, ivory, white and harvest-gold palette.

Design principles:
- Strong editorial typography and photography-led storytelling.
- Full-width, well-proportioned layouts with a sensible maximum content width.
- Clear hierarchy and deliberate whitespace; avoid generic dashboard templates.
- Product imagery with consistent aspect ratios and graceful fallbacks.
- Cohesive outline iconography; no emoji used as functional icons.
- Purposeful motion only, with reduced-motion support.
- Accessible contrast, keyboard focus and touch-friendly controls.
- The public marketplace remains browseable without signup.
- Do not fabricate data or trust signals.

## Implementation phases

1. **Design foundation:** audit existing CSS and reusable UI patterns; refine tokens, typography, buttons, fields, cards, focus states, containers and responsive foundations.
2. **Public storefront:** refine navigation, homepage hero, category browsing, featured live listings, marketplace filters, product cards and product details.
3. **Buyer journey:** refine cart, checkout presentation, orders and order details without changing API behavior.
4. **Workspaces:** refine seller, buyer, transporter and admin dashboards while retaining role authorization and real API data.
5. **Android and iPhone:** optimize from 320px upward; mobile navigation, product browsing, filters, forms, tables, dashboards, safe areas, virtual keyboards and touch controls.
6. **PWA readiness:** add install metadata, a scalable app icon, production-only service-worker registration and a privacy-safe public-shell cache. Keep API, authentication and transactional data network-only; verify installation on real devices.
7. **Verification:** run production build and available tests; check routes, role flows, API wiring, accessibility, console errors and representative viewport sizes. Clearly distinguish emulation from real-device testing.

## Current status

- [x] Repository and default branch identified.
- [x] Main branch base commit recorded.
- [x] Separate redesign branch created.
- [x] Frontend routes, core marketplace components, API client, styles, package/configuration and key backend models/routes inspected.
- [ ] Local-only uncommitted work reconciled (cannot be observed through the GitHub repository connection).
- [ ] Phase 1 implementation.
- [ ] Phases 1–5 implementation.
- [x] Phase 6 PWA foundation implemented on a feature branch; build, browser and real-device verification pending.
- [ ] Phase 7 release verification.

## Naming convention

Keep this document at `docs/OFM_PREMIUM_REDESIGN_PLAN.md`. Use descriptive filenames for future design notes and implementation records, for example `docs/OFM_MOBILE_COMPATIBILITY_AUDIT.md` and `docs/OFM_RELEASE_CHECKLIST.md`.
