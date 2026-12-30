# Phase 11 — Account Verification, Security Monitoring & Operational Resilience

## Scope
- All new accounts must verify ownership of their email address before activation or receiving a login token.
- Email verification uses a six-digit code, five-minute expiry, single-use records, hashed code storage, five verification attempts, and resend cooldown/rate limiting.
- SMS and WhatsApp OTP are deliberately not included.
- Buyers only need email verification.
- Farmers and marketeers must submit an identity document and selfie.
- Transporters must submit an identity document, selfie, vehicle document, and driving licence.
- Seller listing creation/updates and transporter delivery actions are blocked until an administrator approves identity verification.
- Private administrator review and audit logging are required for document access and decisions.

## Required runtime configuration — not yet configured
Email delivery uses the Resend HTTP API (Node's built-in fetch; no extra package):
- `RESEND_API_KEY`: secret API key from the email delivery account.
- `OFM_EMAIL_FROM`: sender address on a domain verified with the email provider.
- `EMAIL_OTP_SECRET`: dedicated random secret of at least 32 characters. If absent, the JWT secret is used as a temporary HMAC fallback; set the dedicated secret before production release.

Private identity-document storage:
- `OFM_IDENTITY_ENCRYPTION_KEY`: base64 encoding of exactly 32 cryptographically random bytes. Generate with `openssl rand -base64 32` and store only in the Render backend secret environment. Never put this value in source control, Vercel, frontend variables, logs, or support messages.

The code fails closed when email delivery or the identity encryption key is unavailable. This means registrations cannot be activated and identity documents cannot be accepted until the corresponding backend configuration is in place. No provider account, key, or production setting has been created or changed by this code change.

## Document handling
- Uploads accept JPEG/PNG and PDF, check file signatures, and are limited to 1 MB per file.
- Selfies accept images only.
- Documents are encrypted with AES-256-GCM before database storage. Ciphertext, IV, and authentication tag are excluded from ordinary model queries.
- Only the authenticated admin security routes can list submissions, view documents, or make decisions.
- Each document view and each decision creates an admin audit record.
- Documents are scheduled for automatic deletion 90 days after an administrator decision. Pending submissions are retained until reviewed.
- Public profiles and ordinary user endpoints do not expose identity document content.

## Important operational notes
- A provider account and verified sender domain are still needed for actual email delivery. The code alone cannot send email without those credentials.
- Before production release, configure the secrets directly in Render's environment settings; do not send credentials in chat or commit them.
- Test email delivery to Gmail and other common providers before enabling registrations publicly.
- Generate and securely back up the identity encryption key. If it is lost, encrypted documents cannot be recovered.
- This phase does not claim automated face matching, NRC/passport authenticity checks, or government database validation. An authorised administrator performs manual review.
- All accounts having been deleted before this phase means no legacy account migration is required.
