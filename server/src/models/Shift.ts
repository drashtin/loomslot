import mongoose from "mongoose";
import type { Shift } from "../types/entities.ts";
export function defineShift(db: mongoose.Connection | null) {
  return db?.model<Shift>(
    "Shift",
    new mongoose.Schema<Shift>({
      tenant: String,
      date: String,
      job: String,
      slot: Number,
      metres: Number,
    }).index({ tenant: 1, date: 1, slot: 1 }, { unique: true }),
  );
}
