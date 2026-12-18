import type { Database } from "../config/database.ts";
import { SignJWT } from "jose";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { credentials } from "../validators/accounts.ts";
import { derive } from "../utils/password.ts";
import type { RequestHandler } from "express";
export function authController(
  data: Database,
  key: Buffer,
  production: boolean,
) {
  const { owners, OwnerDB } = data;
  const signIn: RequestHandler = async (req, res) => {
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
    } else if (!owner || !timingSafeEqual(hash, Buffer.from(owner.hash, "hex")))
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
  };
  const logout: RequestHandler = async (_, res) => {
    const { email, tenant } = res.locals as { email?: string; tenant?: string };
    // Rotating the session version revokes this user's existing tokens,
    // including copied cookies, while preserving their password hash.
    if (email && tenant) {
      const salt = randomUUID();
      if (OwnerDB) await OwnerDB.updateOne({ email, tenant }, { salt });
      else {
        const user = owners.get(email);
        if (user?.tenant === tenant) user.salt = salt;
      }
    }
    res.clearCookie("session").sendStatus(204);
  };
  return { signIn, logout };
}
