import type { Database } from "../config/database.ts";
import { SignJWT } from "jose";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { credentials } from "../validators/accounts.ts";
import { derive } from "../utils/password.ts";
import type { RequestHandler } from "express";
import { sendMail } from "../services/email.ts";
export function authController(
  data: Database,
  key: Buffer,
  production: boolean,
) {
  const { owners, OwnerDB } = data;
  const hashToken = (token: string) =>
    createHash("sha256").update(token).digest("hex");
  const signIn: RequestHandler = async (req, res) => {
    let verificationToken: string | undefined;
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
      verificationToken = randomBytes(32).toString("hex");
      owner = {
        email,
        factory,
        tenant: randomUUID(),
        salt,
        hash: hash.toString("hex"),
        verified: !production,
        verificationTokenHash: hashToken(verificationToken),
        verificationTokenExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      };
      if (OwnerDB) await OwnerDB.create(owner);
      else owners.set(email, owner);
      await sendMail({ to: email, subject: "Verify your LoomSlot email", text: `Your LoomSlot verification token is ${verificationToken}. It expires in 24 hours.` }).catch(() => undefined);
    } else if (!owner || !timingSafeEqual(hash, Buffer.from(owner.hash, "hex")))
      return res.sendStatus(401);
    const token = await new SignJWT({ email, version: owner.sessionVersion ?? owner.salt })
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
      .json({ factory: owner.factory, ...(verificationToken && !production ? { verificationToken } : {}), ...(production && owner.verified === false ? { verificationRequired: true } : {}) });
  };
  const logout: RequestHandler = async (_, res) => {
    const { email, tenant } = res.locals as { email?: string; tenant?: string };
    // Rotating the session version revokes this user's existing tokens,
    // including copied cookies, while preserving their password hash.
    if (email && tenant) {
      const sessionVersion = randomUUID();
      if (OwnerDB) await OwnerDB.updateOne({ email, tenant }, { sessionVersion });
      else {
        const user = owners.get(email);
        if (user?.tenant === tenant) user.sessionVersion = sessionVersion;
      }
    }
    res.clearCookie("session").sendStatus(204);
  };
  const forgot: RequestHandler = async (req, res) => {
    const email = typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
    const owner = OwnerDB
      ? await OwnerDB.findOne({ email })
      : owners.get(email);
    const message = "If the account exists, a password reset email has been requested. Check your inbox and spam folder.";
    // Keep the public status and message independent of account existence.
    if (!owner) {
      console.info("[auth] reset_skipped_account_not_found");
      return res.status(200).json({ message });
    }
    const token = randomBytes(32).toString("hex");
    const update = {
      resetTokenHash: hashToken(token),
      resetTokenExpires: new Date(Date.now() + 30 * 60 * 1000),
    };
    if (OwnerDB) await OwnerDB.updateOne({ email }, update);
    else Object.assign(owner, update);
    await sendMail({ to: email, subject: "Reset your LoomSlot password", text: `Your LoomSlot password reset token is ${token}. It expires in 30 minutes.` }).catch(() => undefined);
    res.status(200).json({
      message,
      // A mail provider can replace this in production. Keeping the token in
      // local mode makes the free portfolio demo fully testable.
      ...(production ? {} : { resetToken: token }),
    });
  };
  const reset: RequestHandler = async (req, res) => {
    const email = typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const parsed = credentials.shape.password.safeParse(password);
    if (!email || !token || !parsed.success) return res.sendStatus(400);
    const owner = OwnerDB
      ? await OwnerDB.findOne({ email })
      : owners.get(email);
    const expires = owner?.resetTokenExpires?.getTime?.() ?? 0;
    if (!owner?.resetTokenHash || expires < Date.now() || hashToken(token) !== owner.resetTokenHash)
      return res.sendStatus(400);
    const salt = randomUUID();
    const hash = ((await derive(password, salt, 64)) as Buffer).toString("hex");
    const update = { salt, hash, sessionVersion: randomUUID(), resetTokenHash: undefined, resetTokenExpires: undefined };
    if (OwnerDB) await OwnerDB.updateOne({ email }, { $set: update, $unset: { resetTokenHash: 1, resetTokenExpires: 1 } });
    else Object.assign(owner, update);
    res.sendStatus(204);
  };
  const verify: RequestHandler = async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    const owner = OwnerDB ? await OwnerDB.findOne({ email }) : owners.get(email);
    const expires = owner?.verificationTokenExpires?.getTime?.() ?? 0;
    if (!owner?.verificationTokenHash || expires < Date.now() || hashToken(token) !== owner.verificationTokenHash) return res.sendStatus(400);
    if (OwnerDB) await OwnerDB.updateOne({ email }, { $set: { verified: true }, $unset: { verificationTokenHash: 1, verificationTokenExpires: 1 } });
    else Object.assign(owner, { verified: true, verificationTokenHash: undefined, verificationTokenExpires: undefined });
    res.sendStatus(204);
  };
  const resend: RequestHandler = async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const owner = OwnerDB ? await OwnerDB.findOne({ email }) : owners.get(email);
    if (owner && !owner.verified) {
      const token = randomBytes(32).toString("hex");
      const update = { verificationTokenHash: hashToken(token), verificationTokenExpires: new Date(Date.now() + 24 * 60 * 60 * 1000) };
      if (OwnerDB) await OwnerDB.updateOne({ email }, update); else Object.assign(owner, update);
      await sendMail({ to: email, subject: "Verify your LoomSlot email", text: `Your LoomSlot verification token is ${token}. It expires in 24 hours.` }).catch(() => undefined);
    }
    res.sendStatus(204);
  };
  return { signIn, logout, forgot, reset, verify, resend };
}
