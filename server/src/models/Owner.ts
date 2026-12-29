import mongoose from "mongoose";
import type { Owner } from "../types/entities.ts";
export function defineOwner(db: mongoose.Connection | null) {
  return db?.model<Owner>(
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
      sessionVersion: String,
      resetTokenHash: String,
      resetTokenExpires: Date,
      resetAttempts: Number,
      verified: { type: Boolean, default: false },
      verificationTokenHash: String,
      verificationTokenExpires: Date,
      verificationAttempts: Number,
    }),
  );
}
