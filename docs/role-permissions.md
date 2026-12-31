# Role permissions

| Capability | Owner | Manager | Supervisor | Worker |
| --- | --- | --- | --- | --- |
| Dashboard, shifts and production: read | Yes | Yes | Yes | Yes |
| Book shifts and record production | Yes | Yes | Yes | No |
| Add/update machines | Yes | Yes | No | No |
| Rename factory | Yes | No | No | No |
| View/manage team and roles | Yes | No | No | No |
| Customers, orders, inventory, payroll, expenses, reports | Yes | No | No | No |
| Activity history | Yes | No | No | No |

Scope is the signed-in user's factory. API permissions are authoritative; hiding navigation is not the security boundary. Role changes take effect on the next API request, including existing sessions. Removed members' sessions are rejected.

## Automated coverage

- `server/tests/roles.test.mjs`: real authentication cookies against an isolated test app; read/write permissions for all roles, rejected self-promotion and unauthorized team changes, owner-only business data, cross-factory isolation, demotion and member removal.
- `tests/roles.spec.ts`: all 12 workspace URLs for each role, visible navigation, production editing, shift booking, machine editing and factory renaming controls. Browser API responses are mocked with fictional data.
- CI runs API tests in memory and against disposable MongoDB, and runs browser tests in Chromium. No production accounts or records are changed by these tests.

Run `npm run build && npm test` and `npm run test:ui`.
