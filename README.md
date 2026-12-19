# Airbnb India — Full-Stack Clone

**Student:** Sanjay Kumar | **Domain:** Full Stack  
**Repository:** https://github.com/sanjaykumardk2006/airbnb  
**Deployment Config:** Vercel (`frontend/vercel.json`), Netlify (`frontend/public/_redirects`), Docker (`backend/Dockerfile`)

## 1. Overview

Full-stack recreation of **Airbnb India (`airbnb.co.in`)** built with a decoupled React SPA client (`frontend/`) and REST API server (`backend/`). Travellers can discover Homes, Experiences, and Services across Indian cities, filter on an interactive Web-Mercator OpenStreetMap, book stays with GST-itemized INR pricing and split payments, manage trips and travel budgets, save custom wishlist collections, and publish listings as hosts.

## 2. Tech stack

- **Frontend:** React `19.3.1`, Vite `8.4.0`, `@vitejs/plugin-react` `6.3.0`, ESLint `10.15.0`, CSS custom design tokens (`tokens.css`), responsive layouts (`375px` mobile, `768px` tablet, desktop)
- **Backend:** Node.js (`>=20.0.0`, ESM `node:http` REST API), MongoDB Node Driver (`mongodb ^7.10.0`) connected to MongoDB Atlas (with automatic `json`/`memory` fallback modes for isolated testing)
- **Authentication & Security:** `crypto.scrypt` password hashing, HS256 JWT (`jti` revocation blacklist on logout), security headers middleware (`security.js`), rate limiting (`rateLimit.js`), central error middleware (`errorHandler.js`), PCI-tokenized Stripe-ready PaymentIntents & HMAC-SHA256 webhook verification (`stripe.js`)
- **API Docs & Tests:** OpenAPI 3.0 (`backend/docs/openapi.yaml`), Postman Collection (`backend/postman_collection.json`), Node Test Runner (`node --test tests/*.test.js`)

## 3. Features

- [x] **Homes, Experiences & Services Discovery:** Multi-pillar navigation, aligned category icon bars, horizontal carousels, and tax-inclusive (`+12% GST`) pricing toggle
- [x] **Interactive Map & Bounds Search:** Pan/zoom Web-Mercator OpenStreetMap tiles, marker clustering, price pins, "Search as I move the map" bounds API, and floating listing previews
- [x] **Advanced Filters & Deep-Link SPA Routing:** 15+ filters (price range, property type, rooms/beds, amenities, Instant Book, self check-in, pets allowed, Guest Favourite, Luxe, accessibility, host language) and refresh-safe URL routing (`/listings/:id`, `/search`, `/wishlists`, `/trips`, `/cost-manager`)
- [x] **Authentication & Profile Management:** Signup/login via email or Indian `+91` phone, JWT session persistence, profile editing, password change, and token-revoking logout
- [x] **Bookings, Stripe-Ready Payments & GST Invoices:** Real-time availability checks, server-computed quotes, UPI / tokenized Card / NetBanking checkout, idempotent PaymentIntents, Pay-part-now / Split-pay balance settlement, trip cancellation, and downloadable SAC `996311` GST receipts
- [x] **Wishlists, Travel Cost Manager & Live Alerts:** Custom wishlist collections, spend vs. budget progress tracker with GSTIN defaults, split-cost calculator, host messaging inbox, price-drop notification sync, and Help Centre support tickets
- [x] **Hosting Dashboard:** City-based monthly earnings estimator and authenticated host CRUD (create, edit, and delete listings)
- [x] **Loading, Empty & Error States:** Skeleton loaders, API retry banners, and "No results" empty states across discovery, map search, and deep-linked detail routes

## 4. Screenshots

| Home Discovery (Desktop) | Search Results & Map |
| --- | --- |
| ![Home](screenshots/home.png) | ![Search and Map](screenshots/search-map.png) |

| Listing Detail (Deep Link) | Mobile Responsive (`375px`) |
| --- | --- |
| ![Listing Detail](screenshots/listing-detail.png) | ![Mobile](screenshots/mobile.png) |

## 5. Getting started

1. `git clone https://github.com/sanjaykumardk2006/airbnb.git && cd airbnb`
2. `npm install` *(automatically installs both `backend/` and `frontend/` dependencies)*
3. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`, then fill in your environment values
4. `npm run dev` *(starts the backend API on `http://localhost:5000` and frontend dev server on `http://localhost:5173`)*

> **Note on deployed hosting:** If hosting the backend on a free Render instance, the service sleeps when idle and the initial request can take 30–50 seconds to wake up.

## 6. Environment variables

### Backend (`backend/.env`)

| Name | What it is |
| --- | --- |
| `PORT` | Port the HTTP API server listens on (default `5000`) |
| `HOST` | Bind address for the API server (`0.0.0.0` in production) |
| `JWT_SECRET` | Secret key used to sign and verify HS256 JWT tokens |
| `CORS_ORIGIN` | Allowed frontend origin(s), e.g. `http://localhost:5173` or deployed Vercel URL |
| `STORAGE_MODE` | Storage adapter (`mongodb`, `json`, or `memory`) |
| `MONGODB_URI` | MongoDB Atlas connection string (`mongodb+srv://...`) |
| `MONGODB_DB_NAME` | Target MongoDB database name (default `airbnb_india`) |
| `STRIPE_PUBLISHABLE_KEY` | Optional Stripe publishable key (`pk_test_...`) |
| `STRIPE_SECRET_KEY` | Optional Stripe secret key (`sk_test_...`) for live PaymentIntents |
| `STRIPE_WEBHOOK_SECRET` | Optional Stripe signing secret (`whsec_...`) for webhook verification |

### Frontend (`frontend/.env`)

| Name | What it is |
| --- | --- |
| `VITE_API_URL` | Deployed backend API origin in production (leave blank locally to use Vite proxy) |
| `VITE_PROXY_TARGET` | Local Vite `/api` dev proxy target (default `http://localhost:5000`) |

## 7. API reference

Full machine-readable specifications are included in [`backend/docs/openapi.yaml`](backend/docs/openapi.yaml) and [`backend/postman_collection.json`](backend/postman_collection.json).

| Method | Route | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Service health, storage mode, and MongoDB connection status |
| `POST` | `/api/auth/signup` | No | Register a new account and receive a JWT session token |
| `POST` | `/api/auth/login` | No | Authenticate via email or phone and return JWT + user state |
| `GET` | `/api/auth/me` | Yes | Validate JWT and return user profile + saved resources |
| `PATCH` | `/api/auth/profile` | Yes | Update user name, email, phone, bio, avatar, or location |
| `POST` | `/api/auth/change-password` | Yes | Verify current password and update stored password hash |
| `POST` | `/api/auth/logout` | Optional | Revoke the active JWT `jti` on the server |
| `GET` | `/api/destinations` | No | Fetch suggested Indian destinations and footer inspiration tabs |
| `GET` | `/api/listings` | No | Filter and sort Homes, Experiences, and Services |
| `GET` | `/api/listings/:id` | No | Fetch a single listing with merged guest reviews |
| `GET` | `/api/listings/:id/availability` | No | Check check-in / check-out availability |
| `POST` | `/api/listings/:id/reviews` | Yes | Submit a rating and review for a listing |
| `POST` | `/api/listings/:id/report` | Optional | File a safety/trust report for a listing |
| `GET` | `/api/map/listings` | No | Filter listings within map bounds (`north/south/east/west`) + viewport price summary |
| `POST` | `/api/bookings/quote` | No | Calculate itemized INR subtotal, fees, 12% GST, and split-pay amounts |
| `GET` | `/api/payments/config` | No | Return public payment gateway configuration |
| `POST` | `/api/payments/intent` | Yes | Create idempotent, server-priced INR payment intent |
| `POST` | `/api/payments/confirm` | Yes | Confirm payment intent and create reservation + ledger entry |
| `POST` | `/api/payments/webhook/stripe` | Webhook | Verify Stripe `Stripe-Signature` HMAC and reconcile async payments |
| `POST` | `/api/payments/trips/:tripId/settle` | Yes | Settle remaining balance for a split-pay booking |
| `GET` | `/api/payments/history` | Yes | List authenticated user's payment transactions |
| `GET` | `/api/host/estimate` | No | Estimate monthly hosting income by city and nights |
| `GET` / `POST` | `/api/host/listings` | Yes | List or publish host-owned properties |
| `PATCH` / `DELETE` | `/api/host/listings/:id` | Yes | Update or delete a listing owned by the authenticated host |
| `GET` | `/api/host/earnings` | Yes | Fetch host earnings breakdown |
| `GET` / `PUT` | `/api/user/wishlist` | Yes | Read or save wishlist listing IDs |
| `GET` / `PUT` | `/api/user/collections` | Yes | Read or update wishlist collections |
| `GET` / `POST` | `/api/user/trips` | Yes | List or create confirmed trips |
| `GET` | `/api/user/trips/:id/receipt` | Yes | Generate SAC `996311` GST tax invoice for a reservation |
| `PATCH` | `/api/user/trips/:id/cancel` | Yes | Cancel a confirmed trip |
| `GET` / `PATCH` / `DELETE` | `/api/user/notifications` | Yes | Manage user alerts and notifications |
| `GET` / `PUT` | `/api/user/budget` | Yes | Read or update travel budget limit and default GSTIN |
| `GET` / `PUT` | `/api/user/preferences` | Yes | Read or save currency and language preferences |
| `GET` / `POST` | `/api/user/messages` | Yes | List host threads or send a message to a host |
| `GET` / `POST` | `/api/user/updates` | Yes | Poll unread alert snapshot or trigger price-drop sync |
| `GET` / `POST` | `/api/support/tickets` | Mixed | Fetch topics or create/view Help Centre support tickets |

## 8. Tests

Run the backend API integration test suite (runs cleanly in isolated in-memory mode with no database writes):

```powershell
npm test
```

Check frontend code quality and production bundling:

```powershell
npm run lint
npm run build
```

## 9. Known limitations

- When `STRIPE_SECRET_KEY` is omitted or left at placeholder values in `backend/.env`, checkout runs through the built-in tokenized payment simulator rather than live Stripe charges.
- Listing photography relies on external HTTPS image URLs (`images.unsplash.com`) and interactive maps load OpenStreetMap raster tiles (`tile.openstreetmap.org`), so internet connectivity is required for media and map tiles.
- No live Vercel/Render deployment URL is published from this workspace yet; deployment configs (`frontend/vercel.json`, `frontend/public/_redirects`, `backend/Dockerfile`) are included and verified for local production builds.
