# Airbnb India

**Student:** Sanjay Kumar | **Domain:** Full Stack  
**Repository:** https://github.com/sanjaykumardk2006/airbnb  
**Live Frontend (Vercel):** https://airbnb-booking-60.vercel.app  
**Live Backend API (Render):** https://airbnb-h896.onrender.com  
**Deployment Config:** Vercel (`frontend/vercel.json`), Netlify (`frontend/public/_redirects`), Docker (`backend/Dockerfile`)

## 1. Overview

Full-stack web application recreating **Airbnb India (`airbnb.co.in`)** with separated **`frontend/`** (React SPA) and **`backend/`** (Express 5 REST API + Mongoose 9 / MongoDB Atlas) directories for independent deployment. Travellers can browse Homes, Experiences, and Services across Indian cities, filter on an interactive OpenStreetMap, book stays with real-time availability conflict blocking and GST-itemized INR pricing, post verified-stay reviews, manage trips and travel budgets, organize wishlists, and publish or manage properties from a role-based Host Dashboard.

### Project Structure

```text
airbnb/
├── package.json              # Unified root install, dev, lint, build, and test scripts
├── scripts/dev.mjs           # Runs backend (:5000) and frontend (:5173) concurrently
├── screenshots/              # Verified desktop, map search, detail, and mobile captures
├── frontend/                 # React 19 + Vite SPA
│   ├── public/               # Favicon, SVG icons, and Netlify _redirects
│   ├── src/
│   │   ├── api/              # REST client with JWT Bearer auth & Idempotency-Key support
│   │   ├── components/       # Header, Discovery, InteractiveMap, ListingDetail, Modals, Footer
│   │   ├── context/          # AuthContext, BookingContext, LocaleContext
│   │   ├── data/             # India destinations and curated catalog definitions
│   │   ├── hooks/            # useScrollCompact, useOutsideClick
│   │   ├── pages/            # HomePage, SearchResultsPage, ListingDetailPage, WishlistsPage, TripsPage, CostManagerPage
│   │   ├── styles/           # Design tokens and responsive breakpoints (375px / 768px / 1440px)
│   │   └── utils/            # Currency conversion, date helpers, Stripe tokenization helper
│   ├── .env.example
│   └── vercel.json           # SPA rewrite rules for deep-link refresh support
└── backend/                  # Express 5 REST API + Mongoose 9 ODM (MongoDB Atlas)
    ├── docs/openapi.yaml     # OpenAPI 3.0.3 specification
    ├── postman_collection.json
    ├── src/
    │   ├── models/           # Mongoose 9 schemas for users, listings, reviews, trips & payments
    │   ├── middleware/       # auth, requireRole ('guest' | 'host'), errorHandler, rateLimit, security
    │   ├── routes/           # Express routers: auth, listings, bookings, payments, host, user, updates, support
    │   ├── store/            # MongoDatabase (Mongoose 9) + JsonDatabase/memory adapters
    │   └── utils/            # scrypt hashing, HS256 JWT, input validation, pricing, Razorpay/Stripe HMAC
    ├── tests/api.test.js     # Isolated in-memory integration test suite (node:test)
    ├── .env.example
    └── Dockerfile
```

## 2. Tech stack

- **Frontend:** React `19.3.1` with `React.lazy` / `Suspense` route & modal code splitting, Vite `8.4.1`, `@vitejs/plugin-react`, ESLint, CSS design tokens (`tokens.css`), responsive mobile/tablet/desktop layouts, OpenStreetMap Web-Mercator tile map (`InteractiveMap.jsx`)
- **Backend:** Node.js (`>=20.0.0`), **Express `^5.3.0`**, **Mongoose `^9.13.6`** (`mongodb ^7.10.0`) backed by MongoDB Atlas (`airbnb_india`), with JSON/in-memory adapters for isolated local/CI tests
- **Authentication & Security:** `bcryptjs` password hashing (with legacy `scrypt` backwards compatibility), HS256 JWT (`jti` token revocation on logout), role-based access control (`guest` / `host` via `requireRole`), centralized Express error handling (`errorHandler.js`), rate limiting (`rateLimit.js`), security headers (`security.js`), strict input/query validation (`validate.js`), and PCI-tokenized Razorpay / Stripe-ready PaymentIntents with HMAC-SHA256 webhook verification (`razorpay.js`, `stripe.js`)
- **API Docs & Tests:** OpenAPI 3.0 (`backend/docs/openapi.yaml`), Postman Collection (`backend/postman_collection.json`), Node Test Runner (`node --test tests/*.test.js`)

## 3. Features

- [x] **Homes, Experiences & Services Discovery:** Three-pillar navigation, aligned category icon bars, horizontal carousels, and tax-inclusive (`+12% GST`) pricing toggle
- [x] **Interactive Map & Bounds Search:** Pan/zoom Web-Mercator OpenStreetMap tiles, marker clustering, live INR price pins, "Search as I move the map" viewport filtering, and listing preview cards
- [x] **Advanced Filters & Deep-Link SPA Routing:** 15+ filters (price range, property type, rooms/beds, amenities, Instant Book, self check-in, pets allowed, Guest Favourite, Luxe, accessibility, host language) and refresh-safe URL routing (`/listings/:id`, `/search`, `/wishlists`, `/trips`, `/cost-manager`)
- [x] **Authentication & Profile Management:** Signup/login via email or mobile number with country code selector, JWT persistence, profile updates (`name`, `email`, `phone`, `bio`, `location`, `avatar`), password change, and token-revoking logout
- [x] **Bookings, Stripe-Ready Payments & GST Invoices:** Live availability checks, server-calculated INR quotes, UPI / tokenized Card / NetBanking checkout, idempotent PaymentIntents, Pay-part-now / Split-pay balance settlement, cancellation, and downloadable SAC `996311` GST receipts
- [x] **Wishlists, Travel Cost Manager & Live Alerts:** Custom wishlist collections, spend vs. budget tracker with GSTIN defaults, split-cost calculator, host messaging inbox, price-drop notification sync, and Help Centre support tickets
- [x] **Hosting Dashboard & Role-Based Access:** Role switching (`PATCH /api/auth/role`), Host Dashboard (`GET /api/host/bookings`), city earnings estimator, and authenticated host CRUD (create, full field edit, and delete listings with host ownership enforcement)
- [x] **Dynamic Reviews & Verified Stays:** Backend-computed `categoryRatings` and `ratingDistribution`, `Verified stay` reviewer badges, and author review deletion (`DELETE /api/listings/:id/reviews/:reviewId`)
- [x] **Loading, Empty & Error States:** Skeleton loaders, calendar booked-date conflict prevention, API retry banners, and "No results" empty states across discovery, map search, and deep-linked detail routes

## 4. Screenshots

| Home Discovery (Desktop) | Search Results & Map |
| --- | --- |
| ![Home](screenshots/home.png) | ![Search and Map](screenshots/search-map.png) |

| Listing Detail (Deep Link) | Mobile Responsive (`375px`) |
| --- | --- |
| ![Listing Detail](screenshots/listing-detail.png) | ![Mobile](screenshots/mobile.png) |

## 5. Getting started

1. Clone the repository and install all workspace dependencies (`backend/` and `frontend/`):
   ```bash
   git clone https://github.com/sanjaykumardk2006/airbnb.git
   cd airbnb
   npm install
   ```
2. Configure environment variables:
   - Copy `backend/.env.example` to `backend/.env` and set your `JWT_SECRET` and `MONGODB_URI` (or set `STORAGE_MODE=json` for local file storage).
   - Copy `frontend/.env.example` to `frontend/.env` (optional for local dev; Vite proxies `/api` to `http://localhost:5000` by default).
3. Start both servers concurrently:
   ```bash
   npm run dev
   ```
   - Backend API: `http://localhost:5000`
   - Frontend App: `http://localhost:5173`

Other helpful root scripts:
- `npm run dev:backend` / `npm run dev:frontend` — run backend or frontend individually
- `npm run lint` — run ESLint across `frontend/`
- `npm run build` — build production bundle in `frontend/dist`
- `npm test` — run backend integration tests

> **Note on deployed hosting:** If deploying the backend on a free Render instance, the service sleeps when idle and the initial request can take 30–50 seconds to wake up.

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
| `RAZORPAY_KEY_ID` | Razorpay Key ID (`rzp_test_...`) for Indian UPI / Card / NetBanking Checkout |
| `RAZORPAY_KEY_SECRET` | Razorpay Key Secret used to create orders and verify HMAC-SHA256 signatures |
| `STRIPE_PUBLISHABLE_KEY` | Optional Stripe publishable key (`pk_test_...`) |
| `STRIPE_SECRET_KEY` | Optional Stripe secret key (`sk_test_...`) for live PaymentIntents |
| `STRIPE_WEBHOOK_SECRET` | Optional Stripe signing secret (`whsec_...`) for webhook verification |

### Frontend (`frontend/.env`)

| Name | What it is |
| --- | --- |
| `VITE_API_URL` | Deployed backend API origin in production (leave blank locally to use Vite proxy) |
| `VITE_PROXY_TARGET` | Local Vite `/api` dev proxy target (default `http://localhost:5000`) |

## 7. API reference

Machine-readable API documentation is available in [`backend/docs/openapi.yaml`](backend/docs/openapi.yaml) and [`backend/postman_collection.json`](backend/postman_collection.json).

| Method | Route | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Service health, storage mode, and MongoDB connection status |
| `POST` | `/api/auth/signup` | No | Register a new account and receive a JWT session token |
| `POST` | `/api/auth/login` | No | Authenticate via email or phone and return JWT + user state |
| `GET` | `/api/auth/me` | Yes | Validate JWT and return user profile + saved resources |
| `PATCH` | `/api/auth/profile` | Yes | Update user name, email, phone, bio, avatar, or location |
| `PATCH` | `/api/auth/role` | Yes | Switch account role between `guest` and `host` |
| `POST` | `/api/auth/change-password` | Yes | Verify current password and update stored password hash |
| `POST` | `/api/auth/logout` | Optional | Revoke the active JWT `jti` on the server |
| `GET` | `/api/destinations` | No | Fetch suggested Indian destinations and footer inspiration tabs |
| `GET` | `/api/listings` | No | Filter and sort Homes, Experiences, and Services |
| `GET` | `/api/listings/:id` | No | Fetch a single listing with merged reviews, category ratings & rating distribution |
| `GET` | `/api/listings/:id/availability` | No | Check check-in / check-out date availability & booked ranges |
| `POST` | `/api/listings/:id/reviews` | Yes | Submit a rating and review for a listing (`verifiedBooking` flagged automatically) |
| `DELETE` | `/api/listings/:id/reviews/:reviewId` | Yes | Delete a review created by the authenticated author |
| `POST` | `/api/listings/:id/report` | Yes | File a safety/trust report for a listing |
| `GET` | `/api/map/listings` | No | Filter listings within map bounds (`north/south/east/west`) + viewport summary |
| `POST` | `/api/bookings/quote` | No | Calculate itemized INR subtotal, fees, 12% GST, and split-pay amounts |
| `GET` | `/api/payments/config` | No | Return public payment gateway configuration |
| `POST` | `/api/payments/intent` | Yes | Create idempotent, server-priced INR payment intent |
| `POST` | `/api/payments/confirm` | Yes | Confirm payment intent and create reservation + ledger entry |
| `POST` | `/api/payments/webhook/stripe` | Webhook | Verify Stripe `Stripe-Signature` HMAC and reconcile async payments |
| `POST` | `/api/payments/trips/:tripId/settle` | Yes | Settle remaining balance for a split-pay booking |
| `GET` | `/api/payments/history` | Yes | List authenticated user's payment transactions |
| `GET` | `/api/host/estimate` | No | Estimate monthly hosting income by city and nights |
| `GET` / `POST` | `/api/host/listings` | Yes (Host) | List or publish host-owned properties |
| `PATCH` / `DELETE` | `/api/host/listings/:id` | Yes (Host) | Update or delete a listing owned by the authenticated host |
| `GET` | `/api/host/bookings` | Yes (Host) | List incoming guest reservations across host listings |
| `GET` | `/api/host/earnings` | Yes (Host) | Fetch host earnings breakdown |
| `GET` / `PUT` | `/api/user/wishlist` | Yes | Read or save wishlist listing IDs |
| `GET` / `PUT` | `/api/user/collections` | Yes | Read or update wishlist collections |
| `GET` / `POST` | `/api/user/trips` | Yes | List or create confirmed trips |
| `GET` | `/api/user/trips/:id/receipt` | Yes | Generate SAC `996311` GST tax invoice for a reservation |
| `PATCH` | `/api/user/trips/:id/cancel` | Yes | Cancel a confirmed trip |
| `GET` | `/api/user/notifications` | Yes | List user alerts and notifications |
| `PATCH` / `DELETE` | `/api/user/notifications/:id` | Yes | Mark read (`/read`) or delete a notification |
| `POST` | `/api/user/notifications/read-all` | Yes | Mark all notifications as read |
| `GET` / `PUT` | `/api/user/budget` | Yes | Read or update travel budget limit and default GSTIN |
| `GET` / `PUT` | `/api/user/preferences` | Yes | Read or save currency and language preferences |
| `GET` / `POST` | `/api/user/messages` | Yes | List host threads or send a message to a host |
| `GET` | `/api/user/updates` | Yes | Poll unread alert and reservation snapshot |
| `POST` | `/api/user/updates/sync` | Yes | Sync live price-drop alerts |
| `GET` | `/api/support/topics` | No | Fetch Help Centre topics and support helpline |
| `GET` / `POST` | `/api/support/tickets` | Mixed | List authenticated user tickets or submit a new support ticket |

## 8. Tests

Run the backend API integration test suite (executes strictly in isolated in-memory mode with ephemeral runtime values and zero MongoDB Atlas writes):

```bash
npm test
```

Verify frontend linting and production bundle build:

```bash
npm run lint
npm run build
```

## 9. Known limitations

- When `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` (or `STRIPE_SECRET_KEY`) are omitted or left at placeholder values in `backend/.env`, checkout runs through the built-in tokenized payment simulator rather than an external payment gateway.
- Listing photography relies on external HTTPS URLs (`images.unsplash.com`) and interactive maps load OpenStreetMap raster tiles (`tile.openstreetmap.org`), so internet access is required for media and map tiles.
- Deployment configs (`frontend/vercel.json`, `frontend/public/_redirects`, `backend/Dockerfile`) are active in production on Vercel (`https://airbnb-booking-60.vercel.app`) and Render (`https://airbnb-h896.onrender.com`).
