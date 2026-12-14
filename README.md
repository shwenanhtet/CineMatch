# CineMatch — Movie Discovery, Recommendation & Review Management System

A university-level Business Information Systems full-stack project built with **React + TypeScript + Vite** (frontend) and **PHP 8+ REST API + Supabase (PostgreSQL)** (backend).

> React never connects to the database directly. All database credentials exist only in the PHP API layer.

---

## Table of Contents

- [Architecture](#architecture)
- [Features](#features)
- [Running with Docker (Recommended)](#option-1-running-with-docker-recommended)
- [Running with XAMPP](#option-2-running-with-xampp)
- [Demo Credentials](#demo-credentials)
- [API Endpoints](#api-endpoints)
- [Verification Checklist](#verification-checklist)
- [Project Structure](#project-structure)
- [Important Notes](#important-notes)

---

## Architecture

```
┌──────────────────────────┐     HTTP/JSON      ┌──────────────────────┐     SQL (TLS)  ┌────────────────────┐
│  React + TypeScript +    │ ──────────────────▸ │  PHP 8+ REST API     │ ─────────────▸ │  Supabase          │
│  Vite + Tailwind CSS     │                     │  (cinematch-api/)    │                │  PostgreSQL 17     │
│  (Frontend - Port 5173)  │ ◂────────────────── │  (Port 8080/80)      │ ◂───────────── │  (Supavisor Pooler)│
└──────────────────────────┘                     └──────────────────────┘                └────────────────────┘
```

---

## Features

- **Authentication** — Registration with unique username/email, format-only email validation, 6-character minimum password, login/logout with PHP sessions, `password_hash()` / `password_verify()`
- **User Roles** — User and admin roles with banned-user login blocking
- **Movie Catalogue** — MySQL-backed movies with search by title, genre, director and cast
- **Filters & Sorting** — Genre/year filters, title/rating/newest/oldest sorting
- **Movie Details** — Poster, trailer, cast, plot, runtime and calculated average ratings
- **Ratings** — One rating per user/movie from 1.0–10.0; re-submitting updates the existing rating
- **Reviews** — Create/edit/delete own reviews; admins can delete any review
- **Watch Later** — MySQL-backed watchlist with duplicate prevention
- **Recommendations** — Deterministic content-based recommendations using high ratings, preferred genres and movie quality; popular fallback for users without history
- **Pagination** — Server-side paginated movie lists with page navigation on both user and admin sides
- **Real-Time Search** — Debounced as-you-type search (300ms) across the movies page and admin movie management
- **Profile Page** — User profile with activity stats
- **Admin Dashboard** — Statistics, movie CRUD, user ban/unban, role management and review moderation
- **Responsive Dark UI** — Cinema-themed dark UI with gold accents, loading/empty/error states

---

## Option 1: Running with Docker (Recommended)

> **Prerequisites:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running.

### Step 1 — Clone or extract the project

Place the project folder anywhere on your system.

### Step 2 — Open a terminal in the project folder

```bash
cd path/to/cinematch-pro-main
```

### Step 3 — Build and start all services

```bash
docker compose up --build
```

This single command:
- Builds the **PHP 8.3 (`pdo_pgsql`)** API container and **Node 22** frontend container
- Connects the PHP API over TLS (`sslmode=require`) to **Supabase PostgreSQL** via the `DATABASE_URL` / `DB_*` values in `.env` (see `.env.example`)
- Starts the Vite dev server on port `5173` and the PHP REST API on port `8080`

> ⏱ **First run takes 1–3 minutes** while Docker builds images and installs dependencies.

### Step 4 — Access the application

| Service      | URL                                      |
|--------------|------------------------------------------|
| **Frontend** | http://localhost:5173                     |
| **PHP API**  | http://localhost:8080/cinematch-api       |
| **Database** | Supabase PostgreSQL (`cinematch_db_supabase.sql`) |

### Docker Commands Reference

| Action                        | Command                      |
|-------------------------------|------------------------------|
| Start (after first build)     | `docker compose up`          |
| Start in background           | `docker compose up -d`       |
| Stop all services             | `docker compose down`        |
| Wipe database and rebuild     | `docker compose down -v && docker compose up --build` |
| View API logs                 | `docker compose logs api`    |
| View frontend logs            | `docker compose logs frontend` |
| View all logs                 | `docker compose logs -f`     |

---

## Option 2: Running with XAMPP

> **Prerequisites:**
> - Windows 10/11
> - [XAMPP](https://www.apachefriends.org/) with Apache + MySQL
> - PHP 8+
> - [Node.js 18+](https://nodejs.org/)
> - phpMyAdmin (included with XAMPP)

### Step 1 — Copy the backend

Copy the `cinematch-api` folder to:

```
C:\xampp\htdocs\cinematch-api
```

If XAMPP MySQL uses port `3307`, edit `cinematch-api/database.php` and change `DB_PORT` to `3307`.

### Step 2 — Import the database

1. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. Open http://localhost/phpmyadmin/
3. Click **Import**.
4. Choose the file `cinematch-api/cinematch_db.sql`.
5. Click **Go** to run the import.

The SQL script creates:
- Database `cinematch_db`
- All required tables with indexes, foreign keys and unique constraints
- 22 seed movies
- A demo administrator account

### Step 3 — Copy and run the frontend

Copy the frontend project folder to:

```
C:\xampp\htdocs\cinematch-pro-main
```

Open a terminal in that folder and run:

```bash
npm install
npm run dev
```

### Step 4 — Access the application

Open http://localhost:5173/

The default API URL is `http://localhost/cinematch-api`. To override it, create a `.env` file:

```env
VITE_API_BASE_URL=http://localhost/cinematch-api
```

### Windows folder layout

```
C:\xampp\htdocs\
├── cinematch-pro-main\      # React + TypeScript frontend
└── cinematch-api\           # PHP REST API + cinematch_db.sql
```

---

## Production Deployment (Railway + Cloudflare Workers + Supabase)

### 1. Backend on Railway (`Dockerfile.api` + `railway.json`)

`railway.json` is preconfigured to build `Dockerfile.api` and health-check `/cinematch-api/health.php`.

1. Create a new Railway project from this GitHub repository.
2. Add these **Variables** on the Railway service:
   - `DATABASE_URL` — Supabase Supavisor IPv4 Transaction Pooler URI (`port 6543`, `sslmode=require`)
   - `CLOUDINARY_URL` (or `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, optional `CLOUDINARY_FOLDER=cinematch/posters`)
   - `CORS_ORIGIN` — your Cloudflare Workers URL (e.g. `https://shwenanhtet-cinematch.<subdomain>.workers.dev`, no trailing slash)
   - `COOKIE_SAMESITE=None`
   - `COOKIE_SECURE=1`
3. Under **Settings → Networking**, click **Generate Domain** and verify `https://<your-api>.up.railway.app/cinematch-api/health.php`.

### 2. Frontend on Cloudflare Workers

`npm run build` outputs a Cloudflare Workers bundle (`.output/server/wrangler.json` + `.wrangler/deploy/config.json`).

1. In **Cloudflare Dashboard → Workers & Pages → Create application → Connect to Git**, select this repository.
2. Set **Build command** to `npm run build` and **Deploy command** to `npx wrangler deploy`.
3. Add **Build variables** (required at build time for Vite):
   - `VITE_API_BASE_URL=https://<your-api>.up.railway.app/cinematch-api`
   - `VITE_SUPABASE_URL=https://<project-ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>`
4. Deploy, then set `CORS_ORIGIN` on Railway to the generated `https://cinematch.<subdomain>.workers.dev` URL.

---

## Demo Credentials

| Role  | Email                  | Password   |
|-------|------------------------|------------|
| Admin | `admin@cinematch.com`  | `admin123` |

> ⚠ Change the admin password if deploying outside localhost.

---

## API Endpoints

### Authentication

| Method | Endpoint                | Description           |
|--------|-------------------------|-----------------------|
| POST   | `/auth/register.php`    | Register a new user   |
| POST   | `/auth/login.php`       | Log in                |
| POST   | `/auth/logout.php`      | Log out               |
| GET    | `/auth/session.php`     | Check current session |

### Movies

| Method | Endpoint                | Description                          |
|--------|-------------------------|--------------------------------------|
| GET    | `/movies/list.php`      | List movies (supports `search`, `genre`, `year`, `sort`, `page`, `limit`) |
| GET    | `/movies/get.php?id=1`  | Get movie details + reviews          |
| POST   | `/movies/create.php`    | Create a movie (admin only)          |
| POST   | `/movies/update.php`    | Update a movie (admin only)          |
| POST   | `/movies/delete.php`    | Delete a movie (admin only)          |
| POST   | `/movies/upload_poster.php` | Upload file or mirror URL to Cloudinary (admin only) |

### Reviews & Ratings

| Method | Endpoint                | Description            |
|--------|-------------------------|------------------------|
| GET    | `/reviews/list.php`     | List reviews           |
| POST   | `/reviews/create.php`   | Submit rating/review   |
| POST   | `/reviews/update.php`   | Update own review      |
| POST   | `/reviews/delete.php`   | Delete review          |

### Watch Later

| Method | Endpoint                | Description                |
|--------|-------------------------|----------------------------|
| GET    | `/watchlist/list.php`   | List user's watchlist      |
| POST   | `/watchlist/add.php`    | Add movie to watchlist     |
| POST   | `/watchlist/remove.php` | Remove movie from watchlist|

### Recommendations

| Method | Endpoint                              | Description                    |
|--------|---------------------------------------|--------------------------------|
| GET    | `/recommendations/recommendations.php`| Get personalized recommendations|

### Administration

| Method   | Endpoint               | Description                        |
|----------|------------------------|------------------------------------|
| GET      | `/admin/dashboard.php` | Dashboard statistics               |
| GET/POST | `/admin/users.php`     | List users / ban/unban/role change |
| GET/POST | `/admin/reviews.php`   | List reviews / delete review       |

---

## Verification Checklist

1. Register a new account (e.g. `test@gmail.com`) with a 6+ character password.
2. Confirm the account can log in and log out.
3. Search for `Nolan`, `Inception`, or an actor name — results should appear in real-time as you type.
4. Filter by genre and year.
5. Navigate through pages using the pagination controls.
6. Open a movie and submit a rating such as `8.5`.
7. Submit a written review and edit it.
8. Submit the rating again to verify it updates instead of duplicating.
9. Add the movie to Watch Later, refresh, and remove it.
10. Rate several Science Fiction movies highly and open **Recommended**.
11. Log in as `admin@cinematch.com` / `admin123`.
12. Verify dashboard statistics.
13. Search and paginate through the movie list in Movie Management.
14. Create, edit and delete a movie.
15. Ban a test user and confirm the banned user cannot log in.
16. Change a user's role.
17. Delete a review from the Review Moderation area.

---

## Project Structure

```
cinematch-pro-main/
├── cinematch-api/               # PHP REST API (backend)
│   ├── auth/                    #   Authentication endpoints
│   ├── movies/                  #   Movie CRUD endpoints
│   ├── reviews/                 #   Review/rating endpoints
│   ├── watchlist/               #   Watchlist endpoints
│   ├── recommendations/         #   Recommendation engine
│   ├── admin/                   #   Admin dashboard & management
│   ├── bootstrap.php            #   CORS, session, helpers
│   ├── database.php             #   MySQL PDO connection
│   └── cinematch_db.sql         #   Database schema + seed data
├── src/                         # React + TypeScript (frontend)
│   ├── components/              #   Reusable UI components
│   │   ├── MovieCard.tsx
│   │   ├── Navbar.tsx
│   │   ├── Footer.tsx
│   │   ├── Pagination.tsx
│   │   ├── StarRating.tsx
│   │   ├── States.tsx
│   │   ├── Poster.tsx
│   │   └── ui/                  #   shadcn/ui primitives
│   ├── routes/                  #   TanStack Router pages
│   │   ├── index.tsx            #     Home page
│   │   ├── movies.tsx           #     Browse movies (paginated)
│   │   ├── movie.$id.tsx        #     Movie detail page
│   │   ├── admin.tsx            #     Admin dashboard
│   │   ├── login.tsx            #     Login page
│   │   ├── register.tsx         #     Registration page
│   │   ├── watchlist.tsx        #     Watch Later list
│   │   ├── recommended.tsx      #     Recommendations
│   │   └── profile.tsx          #     User profile
│   ├── lib/                     #   API client, auth context, utils
│   └── hooks/                   #   Custom React hooks
├── docker-compose.yml           # Docker multi-service config
├── Dockerfile.api               # PHP API container
├── Dockerfile.frontend          # Node/Vite frontend container
├── package.json                 # Frontend dependencies
├── vite.config.ts               # Vite + TanStack Start config
└── README.md                    # This file
```

---

## Important Notes

- This project intentionally does **not** use Firebase, Supabase, MongoDB, cloud databases, email verification, OTP, or localStorage as a data source for authentication, watchlist, ratings or recommendations.
- All data is stored in and served from **Supabase (PostgreSQL)** through the **PHP REST API** (`pdo_pgsql`).
- Passwords are hashed with `password_hash()` and verified with `password_verify()` — plaintext passwords are never stored.
- Row Level Security (RLS) is enabled on all `public` tables with `anon` and `authenticated` privileges revoked; the PHP API connects using a dedicated least-privilege Postgres role.
