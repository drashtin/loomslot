import type { Database } from "../config/database.ts";
import { jwtVerify } from "jose";
import { machines } from "../../../shared/model.mjs";
import type { RequestHandler } from "express";
export function session(
  { owners, OwnerDB }: Database,
  key: Buffer,
  production = false,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const { payload } = await jwtVerify(req.cookies.session, key, {
        algorithms: ["HS256"],
      });
      if (!payload.sub) return res.sendStatus(401);
      res.locals.tenant = payload.sub;
      const tenant = payload.sub,
        email = payload.email;
      if (typeof email !== "string") return res.sendStatus(401);
      const user = OwnerDB
        ? await OwnerDB.findOne({ email, tenant }).lean()
        : owners.get(email);
      if (!user || user.tenant !== tenant || (user.sessionVersion ?? user.salt) !== payload.version)
        return res.sendStatus(401);
      if (production && user.verified === false)
        return res.status(403).json({ code: "EMAIL_VERIFICATION_REQUIRED" });
      res.locals.email = email;
      const mill = user.role
        ? OwnerDB
          ? await OwnerDB.findOne({ tenant, role: { $exists: false } }).lean()
          : [...owners.values()].find((x) => x.tenant === tenant && !x.role)
        : user;
      if (!mill) return res.sendStatus(401);
      res.locals.role = user.role || "Owner";
      res.locals.factory = mill.factory;
      res.locals.mill = {
        ...mill,
        looms:
          mill.looms ?? machines.map((name) => ({ name, status: "Ready" })),
      };

      next();
    } catch {
      res.sendStatus(401);
    }
  };
}
