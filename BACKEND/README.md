# Farm Market — Backend

Run locally:

```bash
cd BACKEND
npm install
npm run dev
```

Configure `MONGODB_URI` and a strong `JWT_SECRET` in the local environment.
The server refuses to start without `JWT_SECRET`; authentication never uses a
development fallback secret.

Health: `GET /health` (also available at `GET /`)
Register: `POST /api/auth/register`
Login: `POST /api/auth/login`
Products: `GET /api/products`, `POST /api/products` (auth)
Orders: `POST /api/orders` (auth)
Payment confirmation: `POST /api/orders/payment/confirm` (returns `503` until a
real server-side payment provider is integrated and transaction verification is
implemented). Do not treat client-submitted references as proof of payment.
Admin: `GET /api/admin/users` (admin)

Seller accounts can choose a default currency for new product listings. Products
and orders store their currency code alongside the amount. Existing records
without a currency retain the legacy NGN display; no currency conversion is
performed. Financial totals are reported separately for each currency.

The current payment service is deliberately fail-closed: its former mock
success/verification responses have been removed. To enable payments, integrate
a provider using server-side credentials, verify provider status, amount,
currency, merchant and order ownership, verify callback signatures, and make
confirmation/idempotency and inventory reservation atomic before enabling paid
order transitions. No provider credentials or production environment settings
were changed by this audit.
