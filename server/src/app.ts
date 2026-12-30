import express from "express";
import cookies from "cookie-parser";
import { resolve } from "node:path";
import { routes } from "./routes/index.ts";
import { database } from "./config/database.ts";
import { runtime } from "./config/runtime.ts";
import { apiPolicy, errors } from "./middlewares/http.ts";
export async function create(uri?: string) {
  const app = express();
  const { key, production } = runtime(uri);
  const data = await database(uri);
  const { db } = data;
  app.locals.db = db;
  app.get("/healthz", async (_, res) => {
    res.set("Cache-Control", "no-store");
    if (!db) return res.json({ storage: "memory" });
    try {
      await db.db!.command({ ping: 1 }, { timeoutMS: 3000 });
      res.json({ storage: "mongodb" });
    } catch {
      res.sendStatus(503);
    }
  });
  app.use(cookies(), express.json({ limit: "4kb" }));
  app.use("/api", apiPolicy);
  routes(app, data, key, production);
  app.use(express.static(resolve(import.meta.dirname, "../../client/dist")));
  // Browser routes use the SPA; unknown API and asset URLs remain real 404s.
  app.get(/.*/, (req, res, next) => {
    if (
      req.path === "/api" ||
      req.path.startsWith("/api/") ||
      req.path.startsWith("/assets/") ||
      !req.accepts("html")
    )
      return next();
    res.sendFile(resolve(import.meta.dirname, "../../client/dist/index.html"));
  });
  app.use(errors);
  return app;
}
