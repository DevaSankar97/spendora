# Ledger — Expense Tracker Frontend

A modern, multi-user expense tracker frontend with a full admin panel, built with React 18 + Vite.

## Quick start

```bash
npm install
cp .env.example .env   # then edit VITE_API_URL if your API isn't on localhost:5000
npm run dev
```

The app runs at `http://localhost:5173` by default and expects a REST API at the URL
configured in `VITE_API_URL` (defaults to `http://localhost:5000/api`).

## Scripts

- `npm run dev` — start the Vite dev server with hot reload
- `npm run build` — production build to `dist/`
- `npm run preview` — locally preview the production build

## Environment variables

| Variable       | Default                        | Description                     |
|----------------|---------------------------------|----------------------------------|
| `VITE_API_URL` | `http://localhost:5000/api`     | Base URL for all backend calls  |

## Project structure

```
src/
  api/          axios wrapper + one module per resource (auth, expenses, budgets, ...)
  components/   shared UI (Sidebar, Topbar, cards, charts, forms, modals)
  context/      AuthContext (JWT/session state)
  pages/        one file per route, plus pages/admin/* for the admin panel
  routes/       ProtectedRoute and AdminRoute guards
  styles/       theme.scss — the custom Bootstrap override / design system
```

## Design system

The look is defined entirely in `src/styles/theme.scss`, which overrides Bootstrap's
`--bs-*` CSS custom properties and Sass variables rather than using stock Bootstrap
styling. Key tokens: deep indigo primary (`#14213D`), teal secondary (`#0F6E6E`), warm
amber accent (`#E8A33D`), green/coral for positive/negative money states. Headings and
all monetary figures use Manrope with tabular numerals; body copy uses Inter.

## Notes / known limitations

- This is a frontend-only build; it expects a compatible REST API (see the `src/api/*`
  modules for the exact endpoints and payload shapes expected).
- Auth persists the JWT and user object in `localStorage`; a 401 response from any
  request automatically logs the user out and redirects to `/login`.
- Receipt upload previews use `URL.createObjectURL` and are sent as `multipart/form-data`
  only when a file is attached; otherwise expense payloads are sent as JSON.
