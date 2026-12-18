import type { Database } from "../config/database.ts";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { staff, credentials } from "../validators/accounts.ts";
import { derive } from "../utils/password.ts";
import type { RequestHandler } from "express";
export function factoryController(data: Database) {
  const { OwnerDB, owners } = data;
  const record = async (tenant: string, email: string, action: string, detail?: string) => {
    const entry = { tenant, email, action, detail, createdAt: new Date() };
    if (data.AuditDB) await data.AuditDB.create(entry); else data.audit.push(entry);
  };
  const workspace: RequestHandler = async (_, res) => {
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
  };
  const addMember: RequestHandler = async (req, res) => {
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
    await record(tenant, res.locals.email, "team.member_created", member.email);
    res.sendStatus(201);
  };
  const editMember: RequestHandler = async (req, res) => {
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
    await record(tenant, res.locals.email, remove ? "team.member_removed" : "team.member_updated", email);
    res.sendStatus(204);
  };
  const settings: RequestHandler = async (req, res) => {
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
    await record(res.locals.tenant, res.locals.email, "factory.settings_updated", factory);
    res.sendStatus(204);
  };
  return { workspace, addMember, editMember, settings };
}
