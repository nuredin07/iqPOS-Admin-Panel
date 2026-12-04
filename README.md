# iqPOS — Admin Panel

React + TypeScript + Vite admin console for the Grafiq café POS. It talks only to the POS API in
`../POS System/POS-System/server` (Express + MySQL).

## Run

```bash
# Terminal 1 — POS API (in POS System/POS-System)
npm run dev:api            # http://127.0.0.1:3001

# Terminal 2 — admin panel (this folder)
npm install
npm run dev                # http://localhost:5174  (proxies /api → 127.0.0.1:3001)
```

`npm run build` type-checks and builds. `npm run lint` runs ESLint.

## Sign-in

- Admin accounts live in the database table `admin_accounts` (email + bcrypt password hash).
  The server checks both email and password (`POST /api/admin/login`).
- Create an account or reset a forgotten password (in `POS System/POS-System`): `npm run admin:account`
- Change the password from **Settings → Change password**. Other signed-in browsers are signed out.
- Sessions are httpOnly cookies (8 h). Nothing sensitive is stored in the browser.
- 5 wrong attempts lock sign-in for 5 minutes. A successful sign-in resets the counter.

## Access

The admin session reaches **every café** directly (all data endpoints are under
`/api/admin/cafes/:id/...`). No staff PIN is needed and switching cafés is instant. Staff PINs are only
for signing in to the POS itself.

## Adding a café

**Settings → New café**, or the sidebar café switcher → **New café**, creates a café the POS can use
immediately: the café and business code, its first owner (PIN for POS sign-in), starter tables, and optionally a
copy of another café's menu. Everything goes in one database transaction. The floor-plan room is created
automatically the first time it's opened.

## Endpoints used (all under `/api/admin`)

`/login`, `/logout`, `/session`, `/account/password` (PATCH),
`/cafes` (GET/POST), `/cafes/setup` (POST — complete POS-ready café in one transaction), `/cafes/:id` (PATCH/DELETE — delete needs `{ confirm: business code }`), `/cafes/:id/summary` (GET),
`/cafes/:id/staff` (GET/POST), `/cafes/:id/staff/:userId` (PATCH/DELETE),
`/cafes/:id/tables` (GET/PUT), `/cafes/:id/tables/:tableId` (DELETE),
`/cafes/:id/menu-items` (GET/PUT), `/cafes/:id/menu-items/:itemId` (DELETE),
`/cafes/:id/menu-categories` (PUT), `/cafes/:id/orders` (GET). Plus `/api/health`.

The admin and POS routes share one implementation (`server/cafeData.ts`), so the same rules apply to both.

## Database setup

- Schema changes go through `npm run db:migrate` (in `POS-System`). It asks for the MySQL **root** password,
  because the app user `pos_app` deliberately can't change tables.
- Rules the backend enforces: staff delete refuses a café's last active owner; table delete refuses while the
  table has an open order.
- Not in the backend: customer records (orders are anonymous, so the Customers page shows guest insights).

## Structure

```
src/
  api/          client.ts (Axios + error/401 handling), admin.ts, cafe.ts  ← all HTTP lives here
  types/        models.ts (mirrors the server JSON / MySQL schema)
  lib/          format, orders (totals, revenue, analytics), menu (modifier parsing), image (photo resize)
  hooks/        useAsync (loading / error / reload)
  context/      AuthContext (admin session), CafeContext (cafés + selected café's data)
  components/   ui/ (design system), layout/ (sidebar, topbar, route guard), CafeGate, charts
  pages/        Dashboard, Orders, Tables, Menu, Categories, Staff, Customers, Reports, Settings, Login
```
