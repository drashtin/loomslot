import mongoose from "mongoose";
export function defineLedger(db: mongoose.Connection | null) {
  return db?.model(
    "Ledger",
    new mongoose.Schema({
      _id: String,
      version: Number,
      book: mongoose.Schema.Types.Mixed,
    }),
  );
}
