# LoomSlot
English textile shift planner for factory owners. React, Vite, TypeScript, Express, Mongoose and Zod.

## Local setup
Use Node 24.12+ and run

    npm ci
    npm test
    npm run build
    npm start

Open http://localhost:3000 and choose Register a factory. Use fictional data. Select a shift, enter an order name and export the day to CSV. The moon switches themes.

Local development defaults to volatile memory. For persistence set MONGODB_URI with a database name. Production requires NODE_ENV=production, MONGODB_URI and a random JWT_SECRET of at least 32 characters. Serve the frontend and API together over HTTPS. Keep secrets outside Git.

## Phase 1
Each registered email owns one isolated factory. Passwords use salted scrypt. The API derives the tenant from an eight-hour signed HttpOnly cookie. Logout clears the cookie without revoking copied tokens. The unique MongoDB index on tenant, date and slot prevents double booking. Shifts use the start date in India. There are six fixed machines and three shifts. Refresh to see updates.

The automated test uses memory. Before production, verify MongoDB integration, configure proxy-aware rate limiting, add email verification, session revocation and password recovery. Staff invitations and role permissions are pending.

## Mill overview
Use Plan shifts to reserve a loom. Overview shows booked capacity by shift and open shifts per loom for the selected date in IST. These figures measure reservations, not physical production. Refresh to fetch other sessions’ changes.
