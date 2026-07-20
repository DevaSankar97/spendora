# Expense Tracker - Backend

A production-quality Node.js/Express + MongoDB (Mongoose) backend for a multi-user Expense Tracker
web app with an admin panel API. Auth is JWT-based (Bearer tokens), with role-based access control
for a `user` / `admin` split.

## Setup

```bash
npm install
cp .env.example .env
# edit .env and set MONGO_URI, JWT_SECRET, CLIENT_URL etc.
npm run dev      # starts the server with nodemon, connects to MongoDB, seeds default categories
```

Run the test suite (uses `mongodb-memory-server`, no real MongoDB instance required):

```bash
npm test
```

## Environment variables

See `.env.example`:

- `PORT` - port the server listens on
- `MONGO_URI` - MongoDB connection string
- `JWT_SECRET` - secret used to sign JWTs (use a long random string in production)
- `JWT_EXPIRES_IN` - JWT expiry (e.g. `7d`)
- `NODE_ENV` - `development` / `production` / `test`
- `CLIENT_URL` - the exact origin allowed by CORS (no wildcards; comma-separated list supported)

All of the following are **optional** - the app works fully without any of them (local disk storage
for receipts, email links logged to the console instead of sent, and the cron job is skipped
entirely in `NODE_ENV=test`):

- `BASE_URL` - absolute base URL used to build local receipt URLs (`${BASE_URL}/uploads/<file>`).
  Only relevant when Cloudinary is not configured. Defaults to deriving from the incoming request's
  protocol + host if unset.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` - when ALL three are set,
  receipt uploads are streamed to Cloudinary and `receiptUrl` is Cloudinary's `secure_url`. If any is
  missing, uploads fall back to local disk automatically.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` - SMTP config for verification /
  password-reset emails. If `SMTP_HOST` is unset, emails are logged to the console instead of sent.

## API Endpoints

All endpoints are prefixed with `/api`. Except for register/login, all routes require
`Authorization: Bearer <token>`. Admin routes additionally require `role === 'admin'`.

### Auth
- `POST /api/auth/register` - create a user, returns `{ user, token }` and triggers a verification
  email (dev/test convenience: response also includes `devVerificationToken` when not in production)
- `POST /api/auth/login` - returns `{ user, token }`
- `GET /api/auth/me` - current user profile
- `PUT /api/auth/profile` - update own name/email/password/currency. `currency` must be one of
  `INR, USD, EUR, GBP, JPY, AUD, CAD, SGD, AED, CNY` (400 if provided but not in this list). Users
  default to `INR`; existing users are backfilled to `INR` on server startup if the field is missing.
- `GET /api/auth/verify-email/:token` - verify email address from the emailed link
- `POST /api/auth/resend-verification` - resend verification email (no-op if already verified)
- `POST /api/auth/forgot-password` - always returns the same generic message (rate-limited)
- `POST /api/auth/reset-password/:token` - set a new password from the emailed reset link

### Expenses
- `GET /api/expenses` - filters: `category`, `dateFrom`, `dateTo`, `search`, `page`, `limit`
- `POST /api/expenses` - JSON or `multipart/form-data` with optional `receipt` image field
- `GET /api/expenses/:id`
- `PUT /api/expenses/:id`
- `DELETE /api/expenses/:id`

### Categories
- `GET /api/categories` - global + own personal categories
- `POST /api/categories` - create a personal category
- `PUT /api/categories/:id` - own personal, or global if admin
- `DELETE /api/categories/:id` - own personal, or global if admin

### Payment Methods
- `GET /api/payment-methods` - global + own personal payment methods
- `POST /api/payment-methods` - create a personal payment method
- `PUT /api/payment-methods/:id` - own personal, or global if admin
- `DELETE /api/payment-methods/:id` - own personal, or global if admin

Payment methods are a DB-backed entity (mirroring Categories) rather than a fixed string enum.
`Expense.paymentMethod` / `RecurringExpense.paymentMethod` store a `PaymentMethod` ObjectId, populated
as `{ name, icon, color }` in API responses. Legacy documents with the old string values (both the
old backend enum `cash|card|upi|bank|other` and the frontend's human labels like `"Credit Card"`) are
migrated automatically on server startup (see `src/config/migratePaymentMethods.js`).

### Budgets
- `GET /api/budgets`
- `GET /api/budgets/status?month=YYYY-MM` - spent/remaining/percentUsed per budget
- `POST /api/budgets`
- `PUT /api/budgets/:id`
- `DELETE /api/budgets/:id`

### Recurring Expenses
- `GET /api/recurring`
- `POST /api/recurring/generate-due` - generates due expenses and advances `nextRunDate`
- `POST /api/recurring`
- `PUT /api/recurring/:id`
- `DELETE /api/recurring/:id`

### Reports
- `GET /api/reports/summary?month=&year=` - total spent, category breakdown, prev-month comparison
- `GET /api/reports/export/csv?dateFrom=&dateTo=` - CSV download of expenses in range

### Admin (role === 'admin' required)
- `GET /api/admin/users` - search + paginate
- `PUT /api/admin/users/:id` - change `isActive` / `role`
- `DELETE /api/admin/users/:id` - cannot delete self
- `GET /api/admin/stats` - totalUsers, totalExpensesAmount, expensesThisMonth, topCategories, newUsersThisWeek
- `GET /api/admin/expenses` - all users' expenses, paginated + filterable
- `GET/POST/PUT/DELETE /api/admin/categories` - manage global categories
- `GET/POST/PUT/DELETE /api/admin/payment-methods` - manage global payment methods

## Security notes

- Passwords hashed with bcrypt (salt rounds >= 10), never returned in API responses.
- JWT auth via `Authorization: Bearer <token>`; user is re-fetched from the DB on every request.
- `helmet()`, scoped `cors` (single origin from `CLIENT_URL`), and `express-rate-limit` on auth routes.
- All ownership checks are enforced server-side from the verified JWT (`req.user.id`), never from
  client-supplied ids.
- Centralized error handler never leaks stack traces when `NODE_ENV=production`.

## Known limitations

- **Local disk uploads still don't persist on ephemeral hosts.** By default (no Cloudinary env vars
  set), receipts are stored on local disk (`backend/uploads`) and served as absolute URLs built from
  `BASE_URL` or the request's own host. This is resolved for production by setting
  `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`, which switches uploads to
  Cloudinary automatically (see Environment variables above). Without Cloudinary configured, local
  disk storage still will **not persist** on ephemeral hosts (e.g. Render's free tier, most
  serverless platforms) since the filesystem is wiped on redeploy/restart.
- **Scheduler caveat on ephemeral/serverless hosts.** `node-cron` now schedules
  `POST /api/recurring/generate-due`'s underlying logic to run daily at 1am automatically (see
  `src/jobs/recurringJob.js` / `src/server.js`), resolving the "no scheduler" gap for a normal
  long-running server process. However, this only fires while the Node process is actually running:
  on hosts that spin down idle instances (e.g. Render's free tier) or serverless platforms without a
  persistent process, the in-process cron may simply never fire (or fire unpredictably) unless
  something else keeps the service awake, or you swap to a platform-level cron trigger calling
  `POST /api/recurring/generate-due` instead.
