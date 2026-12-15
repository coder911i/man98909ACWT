# astro-backend

Astrologer Web Backend API built using Node.js, Express, Prisma ORM, and PM2.

## Table of Contents
- [Architecture Overview](#architecture-overview)
- [Tech Stack](#tech-stack)
- [Directory Structure](#directory-structure)
- [Prisma Models](#prisma-models)
- [API Routes](#api-routes)
- [Getting Started](#getting-started)
- [Deployment with PM2](#deployment-with-pm2)

---

## Tech Stack
- **Runtime**: Node.js
- **Framework**: Express.js
- **ORM**: Prisma ORM
- **Database**: MySQL (configurable in `.env`)
- **Payments**: PayU (hosted checkout, hash-based)
- **Process Manager**: PM2

---

## Directory Structure
```text
astro-backend/
├── prisma/
│   └── schema.prisma         - Prisma DB schema with User, Astrologer, Order, and Payment models
├── src/
│   ├── config/
│   │   ├── db.js             - Prisma Client initialization
│   │   ├── env.js            - Env validator and configuration exporter
│   │   └── payu.js           - PayU merchant credentials and base URL resolver
│   ├── controllers/
│   │   ├── auth.controller.js  - Sign up, login, and user profile handlers
│   │   ├── order.controller.js - Order creation and listing handlers
│   │   └── payment.controller.js - PayU success/failure postback handlers
│   ├── middleware/
│   │   ├── auth.js           - JWT protect middleware
│   │   ├── errorHandler.js   - Global app error handling middleware
│   │   └── role.js           - User role restriction middleware
│   ├── models/
│   │   └── index.js          - Exporter of database model client delegates
│   ├── routes/
│   │   ├── auth.routes.js    - Authentication route paths
│   │   ├── index.js          - Routes aggregator and health check
│   │   ├── order.routes.js   - Order endpoint paths
│   │   └── payment.routes.js - PayU success/failure postback paths (public)
│   ├── services/
│   │   ├── notification.service.js - Simulated user and payment email alerts
│   │   ├── order.service.js   - Order database interactions and business flows
│   │   └── payu.service.js    - PayU hash generation and postback verification
│   └── utils/
│       └── response.js       - Standardized API success/error formatting helpers
├── .env                      - Environment configuration (secrets & keys)
├── ecosystem.config.js       - PM2 cluster deployment configuration
├── package.json              - Application dependencies & NPM scripts
└── server.js                 - Main application entrypoint
```

---

## Getting Started

### Prerequisites
- Node.js (v16+)
- MySQL Database

### Installation
1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up your `.env` file based on `.env` template:
   ```env
   PORT=5000
   DATABASE_URL="mysql://username:password@localhost:3306/astro_db"
   JWT_SECRET="your_jwt_secret"
   PAYU_MERCHANT_KEY="..."
   PAYU_MERCHANT_SALT="..."
   PAYU_SURL="https://your-api-domain/api/v1/payments/payu/success"
   PAYU_FURL="https://your-api-domain/api/v1/payments/payu/failure"
   ```

4. Run Prisma migrations:
   ```bash
   npx prisma migrate dev
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

---

## Deployment with PM2

Runs as a single instance (fork mode) — appropriate for shared/resource-capped
hosting. Do not switch `instances` to `"max"`/cluster mode on shared hosting:
`os.cpus()` there often reports the host's full core count, not the slice
your plan is actually allotted, and each extra instance also spawns its own
Prisma query-engine process, quickly exhausting the account's process quota.

```bash
# Start the application
pm2 start ecosystem.config.js

# Start in production mode specifically
pm2 start ecosystem.config.js --env production
```

---

## Uploaded images and deploys

Images uploaded from the admin panel (products, subcategories, consultants,
services, product-on-demand) are **user content, not code**: they are not in
git, and a deploy that replaces the app folder deletes everything inside it.

Keep them outside the app folder by setting **`UPLOADS_DIR`** to an absolute
path on the server, for example:

```
UPLOADS_DIR=/home/<account>/domains/<domain>/nodejs/uploads
```

Set it once in the host's Node.js environment variables (hPanel) and restart.
Every upload is then written to, and served from, that folder, and deploys
cannot touch it. On start-up the server logs `[uploads] Storing images in ...`,
warns (in production) if that folder is still inside the app, and copies any
images committed in the repo's own `uploads/` folder into `UPLOADS_DIR`
without overwriting or deleting anything there.

Back that folder up - it is the only copy of the images.

---

## Product videos

Each product can have **one** video (MP4 or WebM, up to 50 MB) beside its photos.
Videos are stored in `UPLOADS_DIR/products/<productId>/` and recorded in the
`product_videos` table. The server does not convert videos, so use MP4 (H.264),
which plays in every browser.

The table has to be created once, by running just its migration file against the
database in `DATABASE_URL`:

```bash
npx prisma db execute --file prisma/migrations/20261201100000_add_product_videos/migration.sql --schema prisma/schema.prisma
```

(Pasting that file into phpMyAdmin does the same.) Until it is run, the shop works
as before, products simply have no video, and an upload answers with a message
saying the migration is needed.

> **Do not run `npx prisma migrate dev` against the live database.** Its migration
> history is incomplete, and `migrate dev` can offer to reset the database, which
> erases all data.
