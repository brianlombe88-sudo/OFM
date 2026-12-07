# OFM — Our Farm Market frontend

The Vite + React frontend provides a public product marketplace and authenticated
buyer, seller, transporter, and admin workspaces.

Run:

```bash
npm install
npm run dev
```

Set `VITE_API_URL` to override the API endpoint. Development defaults to
`http://localhost:5000`; production defaults to `https://ofm-backend.onrender.com`.
Sellers can set an account default currency and override it for each listing.
Listing, cart, and order amounts are kept in their original currency; OFM does
not convert prices.
