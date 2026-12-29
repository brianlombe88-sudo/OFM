# Phase 10B — Protected API gateway

## Objective
Put the public OFM API behind the Vercel CDN gateway and reject direct requests to the Render API unless they carry a private server-to-server credential.

## Implementation
- Production browser API calls use same-origin paths, so requests pass through the official OFM Vercel domain.
- Vercel route transforms proxy `/api/*` to the configured Render origin and replace any client-supplied `x-ofm-gateway-key` header with the private `OFM_GATEWAY_SECRET` environment value.
- Backend middleware checks the gateway key using a timing-safe comparison before any `/api/*` route is reached. Missing server configuration fails closed with HTTP 503; absent or incorrect credentials receive HTTP 401.
- Public `/` and `/health` health endpoints remain available. The Vercel `/health` route forwards to Render health without exposing a secret.
- API rewrite caching is disabled to avoid caching personalised responses.
- The API gateway uses Vercel's CDN route transform, not a serverless function, so it does not introduce the Functions 4.5 MB request-body limit. This preserves existing product-photo JSON uploads up to the backend's current 8 MB parser limit.
- Preview deployment is configured to use the separate OFM staging Render service; production routing will use the production backend.

## Secret rollout gate
The code expects the same high-entropy `OFM_GATEWAY_SECRET` to be stored privately in:
1. Vercel project environment, Production target.
2. Render OFM-backend service environment.

Do not merge or deploy the backend guard to production until both values are set and verified by key name only. The secret must never be placed in source control, browser variables (for example `VITE_*`), build output, logs, or chat messages. Environment values are not read back or displayed.

The preview uses `OFM_BACKEND_URL=https://ofm-staging.onrender.com` scoped only to this branch. Production uses `https://ofm-backend.onrender.com`.

## Verification plan
- Unit tests cover missing, incorrect, and correct gateway credentials.
- GitHub CI runs backend tests and frontend build.
- Vercel preview confirms route configuration and API forwarding to staging.
- Manual checks: public listings, login, registration, profile, product creation/photo upload, cart, orders, delivery and admin access.
- Direct production API requests must return 401 after the secret is installed and backend guard is deployed; public `/` and `/health` must continue to respond.
- No production data, payment settings, accounts, DNS, or firewall blocking rules are changed in this phase.
