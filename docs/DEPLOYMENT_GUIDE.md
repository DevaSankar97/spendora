# Deployment Guide — Free Hosting Stack

Stack: **MongoDB Atlas** (database, free M0) + **Render** (backend API, free web service) + **Vercel** (frontend, free). Total cost: $0/month. Estimated time: 30–45 minutes.

Push the project to a GitHub repo first — all three platforms deploy from a GitHub repo.

```
cd expense-tracker
git init
git add .
git commit -m "Initial commit: MERN expense tracker"
gh repo create expense-tracker --private --source=. --push
# or create a repo on github.com and follow its "push an existing repo" instructions
```

## 1. Database — MongoDB Atlas

1. Go to mongodb.com/cloud/atlas/register and create a free account.
2. Create a new project, then "Build a Database" → choose the free **M0** tier, any cloud provider, a region close to you.
3. Create a database user (username + password — save these, you'll need them in the connection string).
4. Network Access → "Add IP Address" → **Allow access from anywhere** (`0.0.0.0/0`). This is required because Render's free tier uses dynamic IPs. This is safe as long as your database user has a strong password and you never expose the connection string.
5. Click "Connect" → "Drivers" → copy the connection string. It looks like:
   `mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`
6. Add a database name to the path: `.../expense-tracker?retryWrites=true...` — keep this string, it's your `MONGO_URI`.

## 2. Backend — Render

1. Go to render.com, sign up, and connect your GitHub account.
2. "New" → "Web Service" → select your `expense-tracker` repo.
3. Configure:
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
4. Add environment variables (Render dashboard → Environment):
   - `MONGO_URI` = the Atlas connection string from step 1
   - `JWT_SECRET` = a long random string (generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
   - `JWT_EXPIRES_IN` = `7d`
   - `NODE_ENV` = `production`
   - `CLIENT_URL` = your Vercel URL (you'll set this after step 3 — Render lets you edit env vars any time and it redeploys)
   - `PORT` — leave unset; Render sets this automatically and the app reads `process.env.PORT`.
5. Deploy. Watch the logs for `MongoDB connected` and `Server running on port...`. Note your service URL, e.g. `https://expense-tracker-api.onrender.com`.

**Free tier caveat:** Render's free web services spin down after ~15 minutes of no traffic and take ~30-50 seconds to wake up on the next request. Fine for a personal/demo app; if that's a problem later, a paid Render instance or Railway removes the cold start.

**Receipt uploads — set up Cloudinary (recommended before going live):** Render's free tier has an ephemeral filesystem — without Cloudinary, uploaded receipt images are wiped on every redeploy/restart. The app already supports Cloudinary out of the box:
1. Sign up free at cloudinary.com — no card required for the free tier.
2. From your Cloudinary dashboard, copy the **Cloud name**, **API Key**, and **API Secret**.
3. Add all three as Render environment variables: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
4. Redeploy. Receipt uploads now go straight to Cloudinary and survive restarts. Leave these unset for local dev if you don't want to bother — uploads just stay on local disk instead.

**Recurring expenses — cron caveat:** the backend runs a daily job that generates due recurring expenses for every user automatically. Because Render's free tier spins the service down after ~15 minutes idle, that daily job can get skipped if nothing woke the app up around 1am server time. Two ways to make it reliable for free:
- Add a free scheduled ping from something like a GitHub Actions workflow or cron-job.org hitting your Render URL once a day (this also keeps the free instance "warm" generally).
- Or just click "Generate due now" on the Recurring page yourself when you check the app — the manual trigger always works regardless of the cron.

**Email verification & password reset — set up SMTP (recommended before sharing the live app):** without SMTP configured, verification/reset links are only written to the Render server logs, which isn't useful once anyone besides you is using the app. To send real emails:
1. Get free SMTP credentials — Brevo (formerly Sendinblue) offers a free tier (300 emails/day) that's simple to set up, or use Gmail with an "app password" for light personal use.
2. Add on Render: `SMTP_HOST`, `SMTP_PORT` (587 for most providers), `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` (e.g. `"Expense Tracker <no-reply@yourdomain.com>"`, or your Gmail address if using Gmail).
3. Redeploy and test by registering a new account — you should receive a real verification email.

## 3. Frontend — Vercel

1. Go to vercel.com, sign up, connect GitHub.
2. "Add New" → "Project" → select your repo.
3. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite (auto-detected)
   - **Build Command:** `npm run build` (default)
   - **Output Directory:** `dist` (default)
4. Environment variable:
   - `VITE_API_URL` = `https://expense-tracker-api.onrender.com/api` (your Render URL + `/api`)
5. Deploy. Note your frontend URL, e.g. `https://expense-tracker-yourname.vercel.app`.

## 4. Connect them

Go back to Render → Environment → set `CLIENT_URL` to your exact Vercel URL (no trailing slash) → save (triggers a redeploy). This is required for CORS to allow the frontend to call the API.

## 5. Create your admin account

1. Open your live frontend, register a normal account.
2. In MongoDB Atlas, go to your cluster → "Browse Collections" → `expense-tracker` database → `users` collection → find your user → edit the document → change `"role": "user"` to `"role": "admin"` → save.
3. Log out and back in on the site; the Admin section will now appear in the sidebar.

## Verifying the deploy

- Visit the frontend URL, register, log in, add an expense, set a budget, check the dashboard chart renders.
- Hit `https://your-render-url.onrender.com/api/auth/me` directly with a browser — you should get a 401 (expected, no token), not a 500 or a connection error, confirming the API is live.

## Optional: custom domain

Both Render and Vercel support free custom domains if you own one — add it under each platform's "Settings → Domains" and update your DNS records as instructed (Vercel/Render will show exact CNAME/A records).
