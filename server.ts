import express from "express";
import cookies from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { SignJWT, jwtVerify } from "jose";
import { randomUUID, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import mongoose from "mongoose";
import { z } from "zod";
import { valid, validJob } from "./model.mjs";
const derive = promisify(scrypt);
const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).max(128),
  factory: z.string().trim().min(2).max(50).optional(),
});
type Owner = {
  email: string;
  factory: string;
  tenant: string;
  salt: string;
  hash: string;
};
type Shift = { tenant: string; date: string; job: string; slot: number };
export async function create(uri?: string) {
  const app = express(),
    owners = new Map<string, Owner>(),
    rows = new Map<string, Shift>();
  const production = process.env.NODE_ENV === "production";
  if (production && (!uri || (process.env.JWT_SECRET?.length ?? 0) < 32))
    throw Error("Configure MongoDB and JWT_SECRET");
  const key = Buffer.from(
    process.env.JWT_SECRET || randomBytes(32).toString("hex"),
  );
  const db = uri ? await mongoose.createConnection(uri).asPromise() : null;
  const OwnerDB = db?.model<Owner>(
    "Owner",
    new mongoose.Schema<Owner>({
      email: { type: String, unique: true },
      tenant: String,
      factory: String,
      salt: String,
      hash: String,
    }),
  );
  const ShiftDB = db?.model<Shift>(
    "Shift",
    new mongoose.Schema<Shift>({
      tenant: String,
      date: String,
      job: String,
      slot: Number,
    }).index({ tenant: 1, date: 1, slot: 1 }, { unique: true }),
  );
  await Promise.all([OwnerDB?.init(), ShiftDB?.init()]);
  app.use(cookies(), express.json({ limit: "4kb" }));
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method === "POST" && !req.is("application/json"))
      return res.sendStatus(415);
    next();
  });
  app.post(
    ["/api/login", "/api/register"],
    rateLimit({ windowMs: 60000, limit: 15 }),
    async (req, res) => {
      const data = credentials.safeParse(req.body);
      if (!data.success) return res.sendStatus(400);
      const { email, password, factory } = data.data;
      let owner = OwnerDB
        ? await OwnerDB.findOne({ email }).lean()
        : owners.get(email);
      const salt = owner?.salt ?? randomUUID();
      const hash = (await derive(password, salt, 64)) as Buffer;
      if (req.path.endsWith("register")) {
        if (!factory) return res.sendStatus(400);
        if (owner || owners.has(email)) return res.sendStatus(409);
        owner = {
          email,
          factory,
          tenant: randomUUID(),
          salt,
          hash: hash.toString("hex"),
        };
        if (OwnerDB) await OwnerDB.create(owner);
        else owners.set(email, owner);
      } else if (
        !owner ||
        !timingSafeEqual(hash, Buffer.from(owner.hash, "hex"))
      )
        return res.sendStatus(401);
      const token = await new SignJWT({ factory: owner.factory })
        .setSubject(owner.tenant)
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("8h")
        .sign(key);
      res
        .cookie("session", token, {
          httpOnly: true,
          secure: production,
          sameSite: "strict",
          maxAge: 28800000,
        })
        .json({ factory: owner.factory });
    },
  );
  app.post("/api/logout", (_, res) =>
    res.clearCookie("session").sendStatus(204),
  );
  app.use("/api", async (req, res, next) => {
    try {
      const { payload } = await jwtVerify(req.cookies.session, key, {
        algorithms: ["HS256"],
      });
      if (!payload.sub) return res.sendStatus(401);
      res.locals.tenant = payload.sub;
      res.locals.factory = payload.factory;
      next();
    } catch {
      res.sendStatus(401);
    }
  });
  app.get("/api/me", (_, res) => res.json({ factory: res.locals.factory }));
  app.get("/api/:date", async (req, res) => {
    const { date } = req.params,
      tenant = res.locals.tenant;
    if (!valid(date)) return res.sendStatus(400);
    res.json(
      ShiftDB
        ? await ShiftDB.find({ tenant, date })
        : [...rows.values()].filter(
            (r) => r.tenant === tenant && r.date === date,
          ),
    );
  });
  app.post("/api", async (req, res) => {
    if (!validJob(req.body)) return res.sendStatus(400);
    const { date, slot, job } = req.body,
      tenant = res.locals.tenant;
    const id = tenant + date + slot,
      row = { date, slot, job: job.trim(), tenant };
    if (ShiftDB) await ShiftDB.create(row);
    else {
      if (rows.has(id)) return res.sendStatus(409);
      rows.set(id, row);
    }
    res.status(201).json(row);
  });
  app.use(express.static("dist"));
  const errors: express.ErrorRequestHandler = (err, req, res, next) => {
    res.sendStatus(err.code === 11000 ? 409 : err.status || 500);
  };
  app.use(errors);
  return app;
}
if (import.meta.main)
  (await create(process.env.MONGODB_URI)).listen(
    Number(process.env.PORT || 3000),
  );
