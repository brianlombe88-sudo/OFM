# OFM trunk and release contract

## Purpose

The OFM production trunk is the single stable platform foundation. New capabilities are product branches that integrate with this foundation through existing APIs, models, middleware, and contracts. A feature must not introduce a competing implementation of a shared foundation component.

## Canonical shared foundation

These existing main-branch files are authoritative. Feature branches must import and reuse them rather than copy, rename, shadow, or replace them:

- `BACKEND/src/middleware/auth.js` — authentication and role-authorization middleware.
- `BACKEND/src/middleware/security.js` — shared security headers, CORS policy, rate limiting, and gateway protection.
- `BACKEND/src/models/User.js` — the single User account model and account-schema contract.
- `BACKEND/src/controllers/authController.js` — the existing login and account-authentication controller.
- `BACKEND/src/server.js` — the main backend bootstrap, middleware order, database connection, and API route registration.
- `FRONTEND/src/api.js` — the shared frontend API client and backend target configuration.

Feature code must call the canonical middleware, use the canonical User model, and register routes through the existing server. It must not create parallel auth/security middleware, a second User model, a separate login controller, or another backend bootstrap that can shadow or diverge from the main service.

If a feature genuinely requires a change to one of these shared files, stop and handle it as a separate, explicitly reviewed trunk-foundation change. Show the complete before/after diff, explain compatibility impact, add focused regression tests, and obtain release approval before merging. Do not smuggle shared-core changes into an ordinary feature PR.

## Trunk contracts

1. **Authentication is a protected shared contract.** Preserve successful login for existing active administrators, buyers, farmers, marketeers, and transporters unless a separately approved account-policy change explicitly says otherwise.
2. **Existing records are supported.** New user fields must be additive and optional or have safe defaults. A new feature must not require historical records to contain fields that did not exist when those records were created.
3. **Database selection is explicit and fail-closed.** Production must use only its configured production database. Missing or unreachable production database configuration must fail startup; it must never silently connect to a local, in-memory, test, or newly-created database. Local/in-memory fallback is permitted only in an explicitly selected local-development or isolated-test environment.
4. **Environment boundaries are strict.** Production frontend/backend deployments must not point at the testing service or testing database. Test jobs must use disposable test data and must never write to production.
5. **Feature isolation is enforced server-side.** Hiding a dashboard or button is not authorization. New routes must have backend authentication and role checks, and must not broaden existing permissions.
6. **Changes to shared trunk files need regression evidence.** Any approved change to authentication, user schema, database startup, API base URL/gateway, common middleware, or server route registration must include tests for the existing contracts it touches.
7. **Schema changes are backward-compatible.** Prefer additive fields and additive routes. Destructive migrations, role renames, default changes, and bulk rewrites require a separate migration plan, backup/restore test, and explicit release approval.
8. **Health checks identify the deployed service.** Readiness must mean the configured database connection is ready, not merely that the HTTP process responds. Health output must not disclose secrets or connection strings.

## Required pre-production release gate

- [ ] Pull request is based on the current main branch and reviewed as a complete diff.
- [ ] Feature PR does not modify canonical shared-foundation files or add competing implementations.
- [ ] Backend dependency audit, backend tests, frontend dependency audit, and frontend production build pass.
- [ ] Admin login regression test passes using a seeded administrator in an isolated test database.
- [ ] Existing buyer, farmer, marketeer, and transporter login regression tests pass.
- [ ] Legacy account records without newly-added fields still authenticate.
- [ ] Role and route authorization tests cover both allowed and denied access.
- [ ] Frontend production API target and backend production environment are checked without printing secret values.
- [ ] Staging smoke tests pass against the shared testing service and its separate database.
- [ ] Database identity is verified by a safe non-secret environment/database label; no test writes reach production.
- [ ] Deployment SHA and service identity match the reviewed commit.
- [ ] Production rollout has a verified rollback target and a post-deploy health/login check.

## Release rule

A green build is necessary but not sufficient. A feature is not production-ready until the existing-account and environment-boundary regression checks above pass. Do not merge or deploy a feature merely because its own new routes and UI build successfully.

## Current known limitations requiring resolution

- The production Render service has no visible `NODE_ENV` variable. The proposed startup change therefore treats an absent environment marker as non-local and fails closed: local/in-memory fallback requires both an explicit `OFM_ALLOW_LOCAL_DB_FALLBACK=true` opt-in and `NODE_ENV=development` or `test`. Do not enable that opt-in on hosted services.
- The production Atlas project contains multiple OFM-named databases. The proposed backend startup log records only the connected database name (never the URI or credentials). Verify the actual production database name from a controlled deployment log before any database cleanup or migration. The currently live production version has not yet emitted this diagnostic.
- Repository automation currently runs backend tests and frontend builds on pull requests to main. GitHub branch-protection/ruleset status could not be verified through the connected repository permission, so required status checks and a no-direct-push rule must be confirmed in GitHub repository settings by an administrator.
