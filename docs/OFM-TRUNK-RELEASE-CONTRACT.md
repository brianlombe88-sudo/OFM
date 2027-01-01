# OFM trunk and release contract

## Purpose

The OFM production trunk is the stable platform foundation. New capabilities are branches of the product and must not silently change the behaviour of existing accounts, authentication, database selection, or unrelated dashboards.

## Trunk contracts

1. **Authentication is a protected shared contract.** A feature may add role-specific checks, but must preserve successful login for existing active administrators, buyers, farmers, marketeers, and transporters unless a separately approved account-policy change explicitly says otherwise.
2. **Existing records are supported.** New user fields must be additive and optional or have safe defaults. A new feature must not require historical records to contain fields that did not exist when those records were created.
3. **Database selection is explicit.** Production must use only its configured production database. Missing or unreachable production database configuration must fail startup; it must never silently connect to a local, in-memory, test, or newly-created database.
4. **Environment boundaries are strict.** Production frontend/backend deployments must not point at the testing service or testing database. Test jobs must use disposable test data and must never write to production.
5. **Feature isolation is enforced server-side.** Hiding a dashboard or button is not authorization. New routes must have backend authentication and role checks, and must not broaden existing permissions.
6. **Changes to shared trunk files need regression evidence.** Any change to authentication, user schema, database startup, API base URL/gateway, common middleware, or server route registration must include tests for the existing contracts it touches.
7. **Schema changes are backward-compatible.** Prefer additive fields and additive routes. Destructive migrations, role renames, default changes, and bulk rewrites require a separate migration plan, backup/restore test, and explicit release approval.
8. **Health checks identify the deployed service.** Readiness must mean the configured database connection is ready, not merely that the HTTP process responds. Health output must not disclose secrets or connection strings.

## Required pre-production release gate

- [ ] Pull request is based on the current main branch and reviewed as a complete diff.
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

## Current known limitation

Repository automation currently runs backend tests and frontend builds on pull requests to main. GitHub branch-protection/ruleset status could not be verified through the connected repository permission, so required status checks and a no-direct-push rule must be confirmed in GitHub repository settings by an administrator.
