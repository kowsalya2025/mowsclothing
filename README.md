# MOWS Kids Clothing — E-Commerce Store (React + Core PHP 8.3 + MySQL)

A complete, mobile-first B2C e-commerce web application for **MOWS Kids Clothing** (*Little styles. Big personalities.*), built to match the MOWS homepage design and Business Requirements Document (BRD) while keeping recurring hosting costs minimal for deployment on **GoDaddy cPanel shared hosting**.

## Tech Stack
- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Lucide Icons (`frontend/`)
- **Backend:** Core PHP 8.3 OOP REST API with PDO prepared statements & HMAC-SHA256 JWT auth (`api/`)
- **Database:** MySQL 8.0 / MariaDB (`database/schema.sql`, `database/seed.sql`)

---

## Project Structure
```
mowsclothing/
├── api/                    # Core PHP REST API (deploy to /public_html/api)
│   ├── config/             # config.example.php -> config.php, database.php
│   ├── controllers/        # Storefront, Product, Order, Auth, Engagement, Admin
│   ├── helpers/            # Response, Auth (JWT), Validator, Uploader
│   └── index.php           # Front controller & router
├── database/
│   ├── schema.sql          # Full MySQL schema (11 tables)
│   └── seed.sql            # 5 MOWS collections, 22 initial products, settings, coupon MOWS10
└── frontend/               # React + Vite + Tailwind storefront & Admin dashboard
    ├── public/assets/      # Brand visuals & drop-in slot for master mows-logo.png
    └── src/
```

---

## Local Development Setup

### 1. Import Database (MySQL 8.0)
Open MySQL Workbench, phpMyAdmin, or CLI and run:
1. `database/schema.sql`
2. `database/seed.sql`

Default seeded admin credentials (change immediately after first login):
- **URL:** `http://localhost:5173/admin`
- **Email:** `admin@mowskids.com`
- **Password:** `MowsAdmin@2026`

### 2. Configure & Run PHP API
1. Verify `api/config/config.php` (copied from `api/config/config.example.php`) matches your local MySQL host, username, and password.
2. Start the PHP built-in server from the project root:
   ```powershell
   php -S 127.0.0.1:8000 -t . api/index.php
   ```

### 3. Run React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` and `/uploads` directly to `http://127.0.0.1:8000`.

---

## Deploying to GoDaddy cPanel Shared Hosting

1. **Build the React frontend:**
   ```powershell
   cd frontend
   npm run build
   ```
   This outputs static files into `frontend/dist/`.
2. **Create MySQL Database in cPanel:**
   - Open **MySQL Databases** in GoDaddy cPanel, create a database & user, and grant All Privileges.
   - Open **phpMyAdmin**, select the new database, and import `database/schema.sql` then `database/seed.sql` (remove or update the `USE mows_clothing;` line if your cPanel database has a prefix like `cpaneluser_mows`).
3. **Upload Files to `public_html/`:**
   - Upload the contents of `frontend/dist/` directly into `public_html/` (ensure `.htaccess` is included for React Router SPA fallback).
   - Upload the `api/` folder into `public_html/api/`.
   - Create `public_html/uploads/` (writable `755`) for admin image uploads.
4. **Configure `public_html/api/config/config.php`:**
   - Copy `config.example.php` to `config.php`.
   - Set `db.host` (`localhost`), `db.name`, `db.user`, `db.pass`.
   - Set a strong 64-character random `app.jwt_secret` and set `app.env` to `'production'`.
   - Restrict `app.cors_allowed_origins` to `['https://yourdomain.com', 'https://www.yourdomain.com']`.
   - When your Razorpay merchant account is approved, set `razorpay.enabled => true` and enter `key_id` & `key_secret` (also include Razorpay checkout script in `frontend/index.html`).
5. **Connect Your GoDaddy Domain & SSL:**
   - If your GoDaddy domain and hosting are in the same account, point the domain to `public_html` and enable **AutoSSL / Free SSL** in cPanel so HTTPS is active.

---

## Brand Asset & Launch Checklist (BRD Section 17)
- Place the brand owner's transparent high-resolution logo at `frontend/public/assets/mows-logo.png` (or upload via Admin -> Settings).
- Replace sample product illustrations with real product & model photos via `/admin` -> **Products & Stock**.
- Confirm final prices, fabric GSM/composition, wash care, GST/legal business details, and shipping/return rules before going live.
