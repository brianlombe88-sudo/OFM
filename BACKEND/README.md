# Farm Market — Backend

Run locally:

```bash
cd BACKEND
npm install
npm run dev
```

Ensure `.env` contains `MONGODB_URI` and `JWT_SECRET` (already present).

Health: `GET /health` (also available at `GET /`)
Register: `POST /api/auth/register`
Login: `POST /api/auth/login`
Products: `GET /api/products`, `POST /api/products` (auth)
Orders: `POST /api/orders` (auth)
Payment webhook: `POST /api/payments/webhook` (stub)
Admin: `GET /api/admin/users` (admin)

Seller accounts can choose a default currency for new product listings. Products
and orders store their currency code alongside the amount. Existing records
without a currency retain the legacy NGN display; no currency conversion is
performed.
