# LoomSlot
English textile shift planner for factory owners. React, Vite, TypeScript, Express, Mongoose and Zod.
See the [architecture guide](docs/architecture.md) for the client, server and shared npm workspaces. Use the root commands below. For frontend hot reload, keep npm start running on port 3000 and run npm run dev in a second terminal. The Vite development server proxies API requests to Express.


## Local setup
Use Node 24.12+ and run

    npm ci
    npm test
    npm run build
    npm start

Open http://localhost:3000 and choose Register a factory. Use fictional data. Select a shift, enter an order name and export the day to CSV. The moon switches themes.

Local development defaults to volatile memory. For persistence set MONGODB_URI with a database name. Production requires NODE_ENV=production, MONGODB_URI and a random JWT_SECRET of at least 32 characters. Serve the frontend and API together over HTTPS. Keep secrets outside Git.

## Phase 1
Each self-registered owner manages one isolated factory. Passwords use salted scrypt. The API derives the tenant from an eight-hour signed HttpOnly cookie. Logout clears the cookie and rotates the user's session version, revoking copied tokens. The unique MongoDB index on tenant, date and slot prevents double booking. Shifts use the start date in India. There are six starter machines and three shifts. Refresh to see updates.

## Phase 5

Phase 5 production hardening is active. Session revocation, password recovery, Brevo email delivery, email verification tokens, owner audit history and monthly reports are available. Set the Brevo variables in Render before enabling production account verification.

## Phase 6

Production verification is enforced for new accounts. Owners can resend verification emails, review activity history and inspect monthly net estimates. Mobile layouts collapse dashboard cards and audit tables for small screens. Reports are portfolio estimates and should not be used for statutory accounting.

Tests default to memory. Set TEST_MONGODB_URI to a fresh, disposable database to run npm test against MongoDB. Test records remain. Before production, configure proxy-aware rate limiting, add email verification, session revocation and password recovery. Email invitations are pending.

## Mill overview
Use Plan shifts to reserve a loom. Overview shows booked capacity by shift and open shifts per loom for the selected date in IST. These figures measure reservations, not physical production. Refresh to fetch other sessions’ changes.

## Factory operations

Owners rename the mill and create, edit or remove staff accounts. Use fictional demo accounts with unique passwords. Owners and managers maintain up to 100 machine records. Archive retired looms to preserve slot identifiers. Offline machines retain bookings but are excluded from active capacity. Keep one loom ready.

Supervisors, managers and owners can schedule shifts and record today's production in metres. Workers have read access. Production bars show each shift's share of daily output. CSV includes reported metres. All dates use IST. Machine edits replace the register, so refresh before editing and avoid simultaneous edits.

## Hosting

The Render blueprint runs the API and frontend together on a free web service. Supply MONGODB_URI privately through Render with a dedicated Atlas database and restrict Atlas network access to the service's outbound addresses. The blueprint generates JWT_SECRET. Free services may sleep. Use demo data only.

npm start loads an optional private .env file. Hosting environment variables take precedence. GET /healthz identifies memory mode or pings MongoDB and returns HTTP 503 on failure. Never use the application database for TEST_MONGODB_URI.

## Owner business tools

Customers stores billing addresses and optional GSTINs. Orders records one fabric per order with manually selected GST rate and supply type. Use GST invoice and Print / Save PDF for a draft. Reports use the browser print dialog. These drafts are for demonstrations only. They use current seller details and do not implement tax filing, validated GST registration, permanent invoice numbering or e-invoicing.

Inventory records receipts and issues in kg and rejects negative current balances. Payroll uses one attendance record per employee email and IST date. Rates are daily, half days pay 50%, and totals exclude statutory deductions. Avoid reusing employee emails. Expenses and payroll filter by month.

Only owners can access /api/books. Each factory has one versioned ledger document with optimistic concurrency control. Intended for small portfolio datasets within MongoDB's document limit. Use fictional data. Sales orders, shift labels and inventory movements are tracked separately.

## Browser routes

Authentication: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`.
Workspace: `/dashboard`, `/shifts`, `/production`, `/factory`, `/team`, `/customers`, `/orders`, `/inventory`, `/payroll`, `/expenses`, `/reports`, `/activity`.

Direct links and refresh are supported by the Express SPA fallback. Signed-out users return to their requested page after login. Restricted pages show Access denied; unknown pages show Page not found. Server-side API permissions remain authoritative.

Run `npm run build && npm test` for API and deep-link tests. Run `npx playwright install chromium` once, then `npm run test:ui` for browser navigation, refresh, login return-path and role-guard checks. Tests use fictional data and mocked browser API responses, not production accounts.
