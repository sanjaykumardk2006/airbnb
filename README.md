# Airbnb India (`airbnb.co.in`) Recreation

Full-stack recreation separated into standalone **`frontend/`** and **`backend/`** folders with **zero external database dependency** (pure Node.js in-memory + atomic JSON persistence in `backend/data/db.json`).

## Project Structure

```text
airbnb/
├── package.json       # Unified dev/test/build runner scripts
├── scripts/dev.mjs    # Starts both backend (:5000) & frontend (:5173)
├── frontend/          # React 19 + Vite SPA (deploy to Vercel / Netlify / Cloudflare Pages)
│   ├── src/
│   │   ├── api/       # Fetch client with JWT bearer auth
│   │   ├── context/   # AuthContext, BookingContext, LocaleContext
│   │   ├── hooks/     # useScrollCompact, useOutsideClick
│   │   ├── pages/     # HomePage, SearchResultsPage, ListingDetailPage, WishlistsPage, TripsPage, CostManagerPage
│   │   ├── components/
│   │   └── data/
│   └── vercel.json
└── backend/           # Zero-dependency Node.js HTTP REST API (deploy to Render / Railway / Docker)
    ├── src/
    │   ├── middleware/
    │   ├── routes/    # /api/auth/*, /api/listings/*, /api/host/*, /api/user/*
    │   ├── store/     # Atomic JSON + in-memory persistence (no DB required)
    │   └── utils/     # scrypt password hashing + HS256 JWT + token revocation
    └── tests/
```

## Quick Start (Both Servers Together)

From the root `d:\12345\airbnb`:

```powershell
npm run dev
```

This runs the **Backend API** on `http://localhost:5000` and **Frontend Vite** on `http://localhost:5173` (with `/api` automatically proxied to `:5000`).

## Implemented Backend Endpoints

- **Auth (`backend/src/routes/auth.js`)**
  - `POST /api/auth/signup` — Register with name, email or `+91` phone, and `scrypt`-hashed password
  - `POST /api/auth/login` — Authenticate and receive HS256 JWT (`jti` session ID) + user resources
  - `GET /api/auth/me` — Verify JWT (rejects revoked tokens) and hydrate profile + resources
  - `PATCH /api/auth/profile` — Update name, email, or phone
  - `POST /api/auth/change-password` — Verify current password and update hash
  - `POST /api/auth/logout` — Revoke active JWT `jti` on the server
- **Listings & Reviews (`backend/src/routes/listings.js`)**
  - `GET /api/listings`, `GET /api/listings/:id`, `POST /api/listings/:id/reviews`, `GET /api/destinations`
- **Hosting (`backend/src/routes/host.js`)**
  - `GET /api/host/estimate`, `POST /api/host/listings`
- **User Resources (`backend/src/routes/user.js`)**
  - `GET/PUT /api/user/wishlist`, `GET/PUT /api/user/collections`, `GET/POST /api/user/trips`, `PATCH /api/user/trips/:id/cancel`, `GET/PATCH/DELETE /api/user/notifications`, `GET/PUT /api/user/budget`, `GET/POST /api/user/messages`

Demo credentials seeded on first boot: `demo@airbnb.co.in` / `Airbnb@2026`.
