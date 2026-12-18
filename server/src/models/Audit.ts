import mongoose from "mongoose";
export type AuditEntry = { tenant: string; email: string; action: string; detail?: string; createdAt: Date };
export function defineAudit(db: mongoose.Connection | null) {
  return db?.model<AuditEntry>("Audit", new mongoose.Schema<AuditEntry>({
    tenant: { type: String, index: true }, email: String, action: String, detail: String,
  }, { timestamps: { createdAt: true, updatedAt: false } }));
}
