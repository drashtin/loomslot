import type { Database } from "../config/database.ts";
import { SignJWT } from "jose";
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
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
    createHmac("sha256", key).update(token).digest("hex");
  const otp = () => randomInt(0, 1000000).toString().padStart(6, "0");
  const expiresAt = () => new Date(Date.now() + 10 * 60 * 1000);
  async function checkOtp(email: string, token: string, purpose: "reset" | "verification") {
    if (!/^\d{6}$/.test(token)) return null;
    const hashField = `${purpose}TokenHash` as const;
    const expiryField = `${purpose}TokenExpires` as const;
    const attemptsField = `${purpose}Attempts` as const;
    const owner = OwnerDB
      ? await OwnerDB.findOneAndUpdate({ email, [hashField]: { $exists: true }, [expiryField]: { $gt: new Date() }, [attemptsField]: { $lt: 5 } }, { $inc: { [attemptsField]: 1 } }).lean()
      : owners.get(email);
    if (!owner || !owner[hashField] || (owner[expiryField]?.getTime() ?? 0) <= Date.now() || (owner[attemptsField] ?? 5) >= 5) return null;
    if (!OwnerDB) owner[attemptsField] = (owner[attemptsField] ?? 0) + 1;
    return owner[hashField] === hashToken(token) ? owner : null;
  }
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
      verificationToken = otp();
      owner = {
        email,
        factory,
        tenant: randomUUID(),
        salt,
        hash: hash.toString("hex"),
        verified: !production,
        verificationTokenHash: hashToken(verificationToken),
        verificationTokenExpires: expiresAt(),
        verificationAttempts: 0,
      };
      if (OwnerDB) await OwnerDB.create(owner);
      else owners.set(email, owner);
      await sendMail({ to: email, subject: "Verify your LoomSlot email", text: `Your LoomSlot verification OTP is ${verificationToken}. It expires in 10 minutes. Do not share this code.` }).catch(() => undefined);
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
    const token = otp();
    const update = {
      resetTokenHash: hashToken(token),
      resetTokenExpires: expiresAt(),
      resetAttempts: 0,
    };
    if (OwnerDB) await OwnerDB.updateOne({ email }, update);
    else Object.assign(owner, update);
    await sendMail({ to: email, subject: "Reset your LoomSlot password", text: `Your LoomSlot password reset OTP is ${token}. It expires in 10 minutes. Do not share this code.` }).catch(() => undefined);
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
    const owner = await checkOtp(email, token, "reset");
    if (!owner) return res.sendStatus(400);
    const salt = randomUUID();
    const hash = ((await derive(password, salt, 64)) as Buffer).toString("hex");
    const update = { salt, hash, sessionVersion: randomUUID() };
    if (OwnerDB) {
      const result = await OwnerDB.updateOne({ email, resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } }, { $set: update, $unset: { resetTokenHash: 1, resetTokenExpires: 1, resetAttempts: 1 } });
      if (!result.modifiedCount) return res.sendStatus(400);
    } else {
      if (owner.resetTokenHash !== hashToken(token) || (owner.resetTokenExpires?.getTime() ?? 0) <= Date.now()) return res.sendStatus(400);
      Object.assign(owner, update, { resetTokenHash: undefined, resetTokenExpires: undefined, resetAttempts: undefined });
    }
    res.sendStatus(204);
  };
  const verify: RequestHandler = async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    const owner = await checkOtp(email, token, "verification");
    if (!owner) return res.sendStatus(400);
    if (OwnerDB) {
      const result = await OwnerDB.updateOne({ email, verificationTokenHash: hashToken(token), verificationTokenExpires: { $gt: new Date() } }, { $set: { verified: true }, $unset: { verificationTokenHash: 1, verificationTokenExpires: 1, verificationAttempts: 1 } });
      if (!result.modifiedCount) return res.sendStatus(400);
    } else Object.assign(owner, { verified: true, verificationTokenHash: undefined, verificationTokenExpires: undefined, verificationAttempts: undefined });
    res.sendStatus(204);
  };
  const resend: RequestHandler = async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const owner = OwnerDB ? await OwnerDB.findOne({ email }) : owners.get(email);
    if (owner && !owner.verified) {
      const token = otp();
      const update = { verificationTokenHash: hashToken(token), verificationTokenExpires: expiresAt(), verificationAttempts: 0 };
      if (OwnerDB) await OwnerDB.updateOne({ email }, update); else Object.assign(owner, update);
      await sendMail({ to: email, subject: "Verify your LoomSlot email", text: `Your LoomSlot verification OTP is ${token}. It expires in 10 minutes. Do not share this code.` }).catch(() => undefined);
    }
    res.sendStatus(204);
  };
  return { signIn, logout, forgot, reset, verify, resend };
}
