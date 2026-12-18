import { rateLimit } from "express-rate-limit";
import type { Database } from "../config/database.ts";
import { authController } from "../controllers/auth.ts";
import { factoryController } from "../controllers/factory.ts";
import { ledgerController } from "../controllers/ledger.ts";
import { shiftsController } from "../controllers/shifts.ts";
import { auditController } from "../controllers/audit.ts";
import type { Express } from "express";
import { session } from "../middlewares/session.ts";
export function routes(
  app: Express,
  data: Database,
  key: Buffer,
  production: boolean,
) {
  const auth = authController(data, key, production);
  app.post(
    ["/api/login", "/api/register"],
    rateLimit({ windowMs: 60000, limit: 15 }),
    auth.signIn,
  );
  app.post("/api/forgot-password", rateLimit({ windowMs: 60000, limit: 5 }), auth.forgot);
  app.post("/api/reset-password", rateLimit({ windowMs: 60000, limit: 10 }), auth.reset);
  app.post("/api/verify-email", rateLimit({ windowMs: 60000, limit: 10 }), auth.verify);
  app.post("/api/resend-verification", rateLimit({ windowMs: 60000, limit: 5 }), auth.resend);
  app.use("/api", session(data, key, production));
  app.post("/api/logout", auth.logout);
  app.get("/api/me", (_, res) => res.json({ factory: res.locals.factory }));
  const factory = factoryController(data);
  app.get("/api/workspace", factory.workspace);
  app.get("/api/audit", auditController(data).list);
  app.post("/api/team", factory.addMember);
  app.post("/api/member", factory.editMember);
  app.post("/api/settings", factory.settings);

  const ledger = ledgerController(data);
  app.get("/api/books", ledger.getBook);
  app.post("/api/books", ledger.saveBook);

  // The date parameter must follow named GET routes.
  const shifts = shiftsController(data);
  app.post("/api/output", shifts.output);
  app.get("/api/:date", shifts.list);
  app.post("/api", shifts.reserve);
}
