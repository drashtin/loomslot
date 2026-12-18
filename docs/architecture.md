# LoomSlot architecture

Run npm commands from the repository root with Node 24.12+ and npm. The workspaces share a single package-lock.json.

| Location | Responsibility |
| --- | --- |
| client/src/main.tsx and App.tsx | Mount React and restore the authenticated session |
| client/src/app/store.ts | Hook holding per-workspace UI and schedule state |
| client/src/layouts | Compose navigation, mill operations and owner pages |
| client/src/features | Auth, dashboard, employees, machines, production, orders, customers, inventory, expenses and payroll |
| client/src/components | Shared navigation header, forms, charts and theme controls |
| client/src/hooks and services | Schedule requests and HTTP helpers |
| server/src/server.ts | Start the HTTP listener |
| server/src/app.ts | Create Express, mount API and serve client/dist |
| server/src/routes/index.ts | Map paths to controllers and apply session checks before private routes |
| server/src/middlewares | Verify signed cookies, resolve the current role and apply HTTP policy |
| server/src/config and models | Set up per-app storage and Mongoose schemas |
| server/src/controllers and services | Handle requests and versioned ledger persistence |
| shared | Booking validation, dates, GST calculations and ledger commands |
| server/tests | Exercise the API against memory or a disposable MongoDB database |

## Following a request

An owner submits a sales order in client/src/features/orders/Orders.tsx. The entry form converts numeric inputs. Desk sends the command and current book version to POST /api/books. The session middleware resolves the tenant from the signed session and checks the user still belongs to it. The ledger controller checks the owner role and validates the command. Shared business rules update the book, then the ledger service writes only if the stored version still matches. HTTP 409 triggers a reload in Desk.

## Deployment

Render uses the repository root. Run npm ci, npm run build and npm start. Express serves the Vite bundle and API together. The local root .env is optional. Render supplies its own environment variables. Keep credentials out of client code, especially VITE_ variables.

Existing Owner, Shift and Ledger model names, collection keys and API paths remain unchanged. No data migration is needed. Logout rotates the user's session version, revoking copied cookies without changing the password. server/src/sockets is reserved for future work. There is no WebSocket service.
