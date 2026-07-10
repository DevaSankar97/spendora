# Expense Tracker (MERN)

A full-featured, multi-user expense tracker with a custom Bootstrap 5 UI and a complete admin panel, built on MongoDB, Express, React (Vite), and Node.js.

## What's inside

- `backend/` — Express + MongoDB API: JWT auth (with email verification + password reset), expenses, categories, admin-manageable payment methods, budgets with alerts, recurring expenses, **loans — both money you've lent and loans you've taken (open-ended interest or fixed installment/EMI plans), with admin-manageable interest-rate presets**, **split expenses shared with friends**, **a daily email-reminder job for upcoming due dates and budget thresholds**, reports/CSV export, receipt uploads (local disk or Cloudinary), per-user currency preference, and an admin API (users, all-expense oversight, platform stats, global categories, global payment methods, global interest-rate presets). 120 automated tests (Jest + Supertest + mongodb-memory-server).
- `frontend/` — React 19 + Vite app with a custom indigo/teal/amber theme (not stock Bootstrap), collapsible sidebar layout, dashboard charts (Chart.js), and a full admin section.
- `docs/DEPLOYMENT_GUIDE.md` — step-by-step guide to deploy both pieces for free.
- `docs/RECOMMENDATIONS.md` — market research summary, design rationale, security notes, and next-step recommendations.

## Quick start (local)

**Backend**
```
cd backend
npm install
cp .env.example .env   # edit JWT_SECRET, MONGO_URI
npm run dev             # http://localhost:5000
```

**Frontend**
```
cd frontend
npm install
cp .env.example .env    # VITE_API_URL=http://localhost:5000/api
npm run dev              # http://localhost:5173
```

You need a MongoDB instance for the backend to run against — either a local `mongod`, a free MongoDB Atlas cluster (recommended, see deployment guide), or run `node start-mongo.js` in `backend/` for a disposable in-memory instance during local dev/demo.

## First admin user

There's no public "become admin" endpoint (by design — that would be a security hole). Register a normal account, then promote it to admin directly in the database:

```js
// in mongosh, connected to your database
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
```

## Currency & payment methods

Every user has a `currency` preference (defaults to **INR ₹**), changeable on the Profile page — the whole app (dashboard, expenses, budgets, reports) reformats amounts with the right symbol automatically. Supported: INR, USD, EUR, GBP, JPY, AUD, CAD, SGD, AED, CNY. This only changes how amounts are *displayed* — there's no currency conversion, so keep all your entries in one currency.

Payment methods (Cash, UPI, Credit Card, etc.) work exactly like categories: admins manage a global list under Admin → Payment Methods, and any user can also add their own personal ones. Seven common methods are seeded automatically on first run.

**If you're upgrading an existing deployment**, the first server start after this update will automatically migrate any expenses that used the old hardcoded payment-method values over to the new admin-manageable ones — no manual steps needed, just deploy and restart as usual.

## Loans — money you've lent, and loans you've taken

The Loans page tracks any personal loan you're involved in, in either direction — a toggle at the top switches between **"Money I've lent"** (an asset owed to you) and **"Loans I've taken"** (a liability you owe, e.g. a bank home loan or a personal loan from someone). Both use the exact same tracking underneath — borrower/lender name/contact, the amount, an interest or repayment plan, and a running log of payments — only the labels change depending on which direction you're looking at. The two directions are kept completely separate everywhere: the summary cards, the list, and the overdue count for "lent" money never mix with "taken" loans.

For each loan you record who the other party is, the amount, when it was given/received, and a repayment plan:
- **Open-ended + interest** — no fixed end date, simple interest on the original principal (percent-per-month, a flat amount-per-month, or none), with an optional expected return date and a monthly interest-due-day reminder.
- **Fixed installments** — a set number of equal weekly or monthly payments (e.g. 10 weekly payments of ₹1,250, or a 240-month home loan EMI), with an optional late fee for any due date that passes unpaid. The due dates never move if one is missed — the borrower just owes more next time — and once a late fee is incurred it stays incurred even if they catch up later with a lump sum.

As repayments come in, log them against the loan and the app tracks accrued interest/late fees, what's been paid, and what's still pending automatically. Interest is calculated as simple interest on the original principal (not a reducing balance, not compounding) — see `docs/RECOMMENDATIONS.md` for why, and its limits. Loans are private to your account only; there's no admin oversight of other users' loans, unlike expenses.

Interest rates work like categories and payment methods too — admins manage a global preset list under Admin → Interest Rates (seeded with 1%/2%/3% per month and "No interest"), and picking one just fills in the type/rate on the loan form. A loan keeps its own copy of the rate, so editing or deleting a preset later never changes a loan that already used it.

## Planning tools: Home Loan Calculator & Expense Planner

Two standalone calculators under **Tools** in the sidebar — neither requires anything to be saved, they're just for figuring numbers out:

- **Home Loan Calculator** (`/loan-calculator`) — the standard bank EMI formula (reducing balance, monthly compounding). Two modes: enter a loan amount directly to see the EMI and full month-by-month amortization schedule, or enter your (and optionally a co-applicant's, for a joint loan) monthly salary to see how much you could realistically afford at a given EMI-to-income ratio. Either way, there's a "Save & track monthly EMI payments" button that creates a real "loan I've taken" with a fixed-installment plan already set up with the calculated EMI and tenure — no need to re-enter anything.
- **Expense Planner** (`/expense-planner`) — enter your monthly salary and see a suggested breakdown across common categories (rent, food, transport, utilities, EMI/loans, savings, entertainment, misc), with editable percentages. A "Create these as budgets" button turns the suggestion directly into real Budget entries for the current month, creating any missing categories along the way.

## Net Worth, Debt Payoff Planner & Split Expenses

Three more pages that build on the Loans data rather than adding new tracking of their own:

- **Net Worth** (`/net-worth`) — your net position at a glance: money owed to you (active loans given) minus money you owe (active loans taken), plus a budget-health snapshot for the current month. Purely a combined view of numbers already tracked elsewhere - nothing new to enter.
- **Debt Payoff Planner** (`/debt-payoff`) — for your active "loans I've taken", projects a payoff order and date using either the **avalanche** method (highest-interest first, saves the most money) or **snowball** method (smallest balance first, fewer loans to juggle sooner). Enter how much extra you can put toward debt each month and it simulates paying minimums on everything while piling the extra onto whichever loan is first in line, rolling it to the next once that one's paid off.
- **Split Expenses** (`/split-expenses`) — for one-off shared costs with friends (a dinner bill, a trip) where you fronted the money. Split evenly or enter custom amounts per person, then record payments as people pay you back - the expense automatically flips to "Settled" once everyone has. Like Loans, participants are just names you enter, not other accounts on this app, and this only tracks the "I paid, they owe me" direction.

## Email reminders

A daily background job (see `backend/src/jobs/reminderJob.js`, scheduled for 8am) checks two things across every user: any loan (given or taken) with an interest or installment due date exactly one day away, and any budget that has crossed its alert threshold for the current month. Each only emails once per occurrence - a due date won't re-email once it's already been flagged, and a budget alert won't repeat every day for the rest of the month once it's fired. Emails go out via the same SMTP setup used for email verification and password reset (see `.env.example`); without `SMTP_HOST` configured, reminders are logged to the console instead of sent, so this works out of the box in dev. You can also trigger a check on demand for your own account via `POST /api/reminders/send-now`.

## Deploying for free

See `docs/DEPLOYMENT_GUIDE.md` — MongoDB Atlas (database) + Render (backend) + Vercel (frontend), all on free tiers.
