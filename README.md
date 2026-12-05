# Airbnb India (`airbnb.co.in`) Recreation

Full-stack recreation separated into standalone **`frontend/`** and **`backend/`** folders for independent deployment.

## Project Structure

```text
airbnb/
├── frontend/          # React 19 + Vite SPA (deploy to Vercel / Netlify / Cloudflare Pages)
│   ├── src/
│   │   ├── api/       # Fetch client with JWT bearer auth
│   │   ├── components/
│   │   ├── data/
│   │   └── styles/
│   ├── .env.example
│   └── vercel.json
└── backend/           # Zero-dependency Node.js HTTP REST API (deploy to Render / Railway / Docker)
    ├── src/
    │   ├── middleware/
    │   ├── routes/    # /api/auth/* & /api/user/*
    │   ├── store/     # File-backed JSON persistence (users, wishlists, trips)
    │   └── utils/     # scrypt password hashing + HS256 JWT
    ├── tests/
    ├── .env.example
    └── Dockerfile
```

## Local Development

Start the backend API (port `5000`):

```powershell
cd backend
npm run dev
```

Start the frontend Vite dev server (port `5173`, proxies `/api` to `http://localhost:5000`):

```powershell
cd frontend
npm run dev
```

## Authentication Endpoints

- `POST /api/auth/signup` — Create credentials (`name`, `email` or `phone`, `password` min 8 chars)
- `POST /api/auth/login` — Authenticate with `identifier` (email or phone) and `password`
- `GET /api/auth/me` — Verify Bearer JWT and hydrate user profile, wishlist, and trips
- `PUT /api/user/wishlist` — Persist saved listings for authenticated users
- `POST /api/user/trips` — Persist confirmed reservations for authenticated users

Demo credentials seeded on first boot: `demo@airbnb.co.in` / `Airbnb@2026`.

## Deployment

- **Backend (`backend/`)**: Deploy as a Node Web Service (Root Directory: `backend`, Start Command: `npm start`) or via `backend/Dockerfile`. Set `JWT_SECRET` and `CORS_ORIGIN` (your frontend URL).
- **Frontend (`frontend/`)**: Deploy as a Vite static site (Root Directory: `frontend`, Build Command: `npm run build`, Output Directory: `dist`). Set `VITE_API_URL` to your deployed backend origin.
