import { apply, command, empty, type Book } from "./books.ts";
import express from "express";
import cookies from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { SignJWT, jwtVerify } from "jose";
import { randomUUID, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import mongoose from "mongoose";
import { z } from "zod";
import { machines, day, valid, validJob } from "./model.mjs";
const derive = promisify(scrypt);
const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).max(128),
  factory: z.string().trim().min(2).max(50).optional(),
});
type Owner = {
  role?: string;
  name?: string;
  looms?: { name: string; status: string }[];
  email: string;
  factory: string;
  tenant: string;
  salt: string;
  hash: string;
};
type Shift = {
  metres?: number;
  tenant: string;
  date: string;
  job: string;
  slot: number;
};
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
      role: String,
      name: String,
      looms: { type: [{ name: String, status: String }], default: undefined },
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
      metres: Number,
    }).index({ tenant: 1, date: 1, slot: 1 }, { unique: true }),
  );
  await Promise.all([OwnerDB?.init(), ShiftDB?.init()]);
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
      const token = await new SignJWT({ email, version: owner.salt })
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
      const tenant = payload.sub,
        email = payload.email;
      if (typeof email !== "string") return res.sendStatus(401);
      const user = OwnerDB
        ? await OwnerDB.findOne({ email, tenant }).lean()
        : owners.get(email);
      if (!user || user.tenant !== tenant || user.salt !== payload.version)
        return res.sendStatus(401);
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
  });
  const role = z.enum(["Manager", "Supervisor", "Worker"]);
  const staff = z.object({
    email: credentials.shape.email,
    role,
    name: z.string().trim().min(2).max(50),
  });
  app.get("/api/workspace", async (_, res) => {
    const { tenant, role, mill } = res.locals;
    const team =
      role !== "Owner"
        ? []
        : OwnerDB
          ? await OwnerDB.find(
              { tenant, role: { $exists: true } },
              "email name role -_id",
            )
          : [...owners.values()]
              .filter((x) => x.tenant === tenant && x.role)
              .map(({ name, email, role }) => ({ name, email, role }));
    res.json({ role, team, factory: mill.factory, looms: mill.looms });
  });
  app.post("/api/team", async (req, res) => {
    const { tenant, role, mill } = res.locals;
    if (role !== "Owner") return res.sendStatus(403);
    const result = staff
      .extend({ password: credentials.shape.password })
      .safeParse(req.body);
    if (!result.success) return res.sendStatus(400);
    const { password, ...member } = result.data;
    const salt = randomUUID();
    const hash = ((await derive(password, salt, 64)) as Buffer).toString("hex");
    const user = { ...member, tenant, salt, hash, factory: mill.factory };
    if (OwnerDB) await OwnerDB.create(user);
    else {
      if (owners.has(user.email)) return res.sendStatus(409);
      owners.set(user.email, user);
    }
    res.sendStatus(201);
  });
  app.post("/api/member", async (req, res) => {
    const { tenant, role: access } = res.locals;
    if (access !== "Owner") return res.sendStatus(403);
    const result = staff
      .extend({ remove: z.boolean().optional() })
      .safeParse(req.body);
    if (!result.success) return res.sendStatus(400);
    const { email, role, name, remove } = result.data;
    if (OwnerDB) {
      const filter = { tenant, email, role: { $exists: true } };
      const found = remove
        ? await OwnerDB.findOneAndDelete(filter)
        : await OwnerDB.findOneAndUpdate(filter, { role, name });
      if (!found) return res.sendStatus(404);
    } else {
      const user = owners.get(email);
      if (!user?.role || user.tenant !== tenant) return res.sendStatus(404);
      if (remove) owners.delete(email);
      else Object.assign(user, { name, role });
    }
    res.sendStatus(204);
  });
  app.post("/api/settings", async (req, res) => {
    const { role, mill } = res.locals;
    if (!["Manager", "Owner"].includes(role)) return res.sendStatus(403);
    const parsed = z
      .object({
        factory: z.string().trim().min(2).max(50),
        looms: z
          .array(
            z.object({
              name: z
                .string()
                .trim()
                .regex(/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,29}$/),
              status: z.enum(["Ready", "Maintenance", "Archived"]),
            }),
          )
          .min(1)
          .max(100),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const { factory, looms } = parsed.data;
    if (role !== "Owner" && factory !== mill.factory)
      return res.sendStatus(403);
    if (
      looms.length < mill.looms.length ||
      !looms.some((x) => x.status === "Ready") ||
      new Set(looms.map((x) => x.name.toLowerCase())).size !== looms.length
    )
      return res.sendStatus(400);
    if (OwnerDB)
      await OwnerDB.updateOne({ email: mill.email }, { factory, looms });
    else Object.assign(owners.get(mill.email)!, { factory, looms });
    res.sendStatus(204);
  });
  app.post("/api/output", async (req, res) => {
    const { tenant, role } = res.locals;
    if (role === "Worker") return res.sendStatus(403);
    const parsed = z
      .object({
        date: z.string().refine(valid),
        slot: z.number().int().min(0).max(299),
        metres: z.number().min(0).max(1000000),
      })
      .safeParse(req.body);
    if (!parsed.success || parsed.data.date > day()) return res.sendStatus(400);
    const { date, slot, metres } = parsed.data;
    const row = ShiftDB
      ? await ShiftDB.findOneAndUpdate({ tenant, date, slot }, { metres })
      : rows.get(tenant + date + slot);
    if (!row) return res.sendStatus(404);
    if (!ShiftDB) row.metres = metres;
    res.sendStatus(204);
  });
  app.get("/api/me", (_, res) => res.json({ factory: res.locals.factory }));
  const books = new Map<string, Book>();
  const Ledger = db?.model(
    "Ledger",
    new mongoose.Schema({
      _id: String,
      version: Number,
      book: mongoose.Schema.Types.Mixed,
    }),
  );
  async function readBook(tenant: string): Promise<Book> {
    if (Ledger) return (await Ledger.findById(tenant).lean())?.book ?? empty();
    return structuredClone(books.get(tenant) ?? empty());
  }
  app.get("/api/books", async (_, res) => {
    if (res.locals.role !== "Owner") return res.sendStatus(403);
    res.json(await readBook(res.locals.tenant));
  });
  app.post("/api/books", async (req, res) => {
    const { tenant, role } = res.locals;
    if (role !== "Owner") return res.sendStatus(403);
    const entry = command.safeParse(req.body);
    if (!entry.success)
      return res.status(400).send("Check dates, amounts and GST details.");
    const x = entry.data;
    let employee;
    if (x.kind === "attendance") {
      const user = OwnerDB
        ? await OwnerDB.findOne({ tenant, email: x.email }).lean()
        : owners.get(x.email);
      if (user && user.tenant === tenant && user.role) employee = user.name;
    }
    const book = await readBook(tenant);
    const version = book.version;
    if (req.body.version !== version) return res.sendStatus(409);
    const issue = apply(book, x, employee);
    if (issue) return res.status(400).send(issue);
    if (Ledger) {
      const result = await Ledger.updateOne(
        { _id: tenant, version },
        { $set: { book, version: book.version } },
        { upsert: version === 0 },
      );
      if (!result.matchedCount && !result.upsertedCount)
        return res.sendStatus(409);
    } else {
      if ((books.get(tenant)?.version ?? 0) !== version)
        return res.sendStatus(409);
      books.set(tenant, book);
    }
    res.json(book);
  });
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
    if (res.locals.role === "Worker") return res.sendStatus(403);
    if (!validJob(req.body)) return res.sendStatus(400);
    const { date, slot, job } = req.body,
      tenant = res.locals.tenant;
    if (res.locals.mill.looms[Math.floor(slot / 3)]?.status !== "Ready")
      return res.sendStatus(409);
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
