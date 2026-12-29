# OFM Phase 10 — Security hardening

## Safety rules
- Keep main as the stable production trunk. Work only on the Phase 10 feature branch until preview checks and owner review pass.
- Do not read, print, change, or rotate production secrets in this phase.
- Do not change live MongoDB data, account records, payment settings, DNS, or production deployment settings without separate approval.
- Keep the public marketplace accessible. Do not put a login wall in front of public listings.
- Treat security controls as layered defenses; no single control makes a site unhackable.

## Initial findings
- The API is a separate public Render service, so Vercel's frontend firewall does not protect direct requests to the Render API hostname.
- The backend currently uses unrestricted cors().
- The backend has request-body parsing but no visible global or authentication-specific rate limiter.
- Security monitoring records some suspicious activity but does not replace preventive controls.
- Vercel reports no custom firewall configuration; platform default firewall and automatic DDoS mitigation still apply.
- Vercel's last-day attack status query returned no anomalies. This is not proof that the site has never been attacked.
- Preview deployments are SSO protected.

## Phase 10A — Application perimeter
- Restrict browser CORS to the official OFM domain, OFM Vercel previews, and explicitly configured origins.
- Add baseline API security headers and no-store headers for authentication and administrator responses.
- Add bounded per-IP rate limits for the API, login, registration, and one-time owner setup.
- Add matching security headers to the public Vercel frontend.
- Add automated tests for origin allowlists, headers, and rate-limit behavior.
- Preserve existing public GET endpoints and legitimate checkout flows.

## Phase 10B — Platform firewall
- Review the Vercel firewall and stage low-risk detection rules in log-only mode first.
- Review traffic before enforcing blocks or challenges.
- Do not geo-block Zambia or any other region; OFM must remain accessible to legitimate customers and partners.
- Vercel firewall rules protect the Vercel-hosted frontend, not direct traffic to the Render API.

## Phase 10C — Identity, data, and operations
- Review admin authorization, JWT lifetime/revocation strategy, owner bootstrap, and account recovery.
- Verify MongoDB network access and least-privilege database credentials without exposing secrets.
- Verify backup schedule, retention, and restore procedure.
- Add incident response and security monitoring procedures.
- Review upload validation, object ownership, and authorization on every mutation route.

## Verification
- Backend automated tests.
- Frontend production build.
- npm audit for backend and frontend.
- Preview deployment and manual marketplace smoke tests.
- Verify response headers, allowed/disallowed browser origins, and rate-limit behavior.
- No production merge until the user has inspected and approved the preview.


Backend dependency upgrades are being verified against the full backend test suite; the repaired npm lockfile will be committed before merge so deployments install the same audited versions.


## Current implementation status
- Phase 10A API and frontend security controls are implemented on the feature branch.
- Backend dependencies have been upgraded to Mongoose 9 and MongoDB Node driver 7.10.x; the Mongoose 9 password hook compatibility change is included.
- The repaired backend package lockfile is committed. CI now uses deterministic `npm ci` and audits both backend and frontend dependencies.
- Vercel WAF has a live reconnaissance-path rule in **log-only** mode, and selected managed rule groups are also in log-only mode. No deny or challenge action is enabled. This WAF protects the Vercel-hosted frontend only, not direct requests to the Render API.
