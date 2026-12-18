import type { Database } from "../config/database.ts";
import type { RequestHandler } from "express";
export function auditController(data: Database) {
  const list: RequestHandler = async (_, res) => {
    if (res.locals.role !== "Owner") return res.sendStatus(403);
    const entries = data.AuditDB
      ? await data.AuditDB.find({ tenant: res.locals.tenant }).sort({ createdAt: -1 }).limit(100).lean()
      : data.audit.filter((x) => x.tenant === res.locals.tenant).slice(-100).reverse();
    res.json(entries);
  };
  return { list };
}
