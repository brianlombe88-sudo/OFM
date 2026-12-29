# OFM Phase 7 — Testing and Verification Plan

This plan is for validating the stable `main` branch. It does not enable payments, change production data, or claim that a workflow is verified until its test evidence is recorded.

## Automated checks

The required GitHub Actions workflow runs on pull requests into `main` and pushes to `main`:

1. Install backend dependencies with `npm ci` using the committed lockfile.
2. Run the backend Node.js test suite with `npm test`.
3. Install frontend dependencies with `npm ci` using the committed lockfile.
4. Build the frontend with `npm run build`.

## Manual end-to-end scenarios

Use test accounts and non-production/test data wherever possible. Do not use real payment details or place real fulfilment requests during verification.

### Public browsing and accounts
- Public visitor can load the marketplace and browse product listings without signing in.
- Registration, login, logout and session restoration behave correctly.
- Invalid credentials and unavailable API responses show clear errors.
- A user cannot open a workspace belonging to another role by entering its URL directly.

### Seller and buyer
- Seller can create, edit and remove their own listing; another seller's listing cannot be modified.
- Buyer can view product details, add/remove cart items and adjust quantities.
- Unavailable or changed stock is handled without crashing or silently submitting an invalid order.
- Checkout validates required delivery/pickup information.
- Cash-on-pickup and cash-on-delivery order requests follow the supported backend rules.
- Online payment remains unavailable until a verified payment provider is integrated and explicitly approved.

### Order and delivery lifecycle
- Seller status transitions follow the permitted order state machine.
- Buyer can see order progress and receipt confirmation where applicable.
- Delivery requests are associated with the correct order and transporter.
- Transporter actions are restricted to assigned deliveries.
- Delivery proof and event history are recorded as designed.
- Optional notification failure does not reverse or duplicate a successful core operation.

### Admin and security
- Admin-only routes reject non-admin accounts.
- Account moderation and listing moderation actions enforce server-side authorization.
- Invalid or forged ownership, role and payment-state fields are rejected.
- Secrets and tokens are not exposed in client responses or logs.

### Mobile and accessibility
- Check narrow screens including 360px and iPhone XR-sized viewports.
- No unintended horizontal page overflow; tables may scroll inside their own container.
- Forms remain usable and buttons have practical touch targets.
- Keyboard focus and accessible error messages remain visible.

## Evidence and limitations

For each scenario, record: pass/fail, environment, date, and a short note. A successful CI run proves only the automated tests and build passed. It does not prove the full browser journey, production API behaviour, payment processing, or every mobile device combination.

Production verification must not create or modify real orders, accounts, payments, or customer data without explicit approval.
