import mongoose from "mongoose";
import { defineOwner } from "../models/Owner.ts";
import { defineShift } from "../models/Shift.ts";
import { defineLedger } from "../models/Ledger.ts";
import { defineAudit, type AuditEntry } from "../models/Audit.ts";
import type { Owner, Shift } from "../types/entities.ts";
import type { Book } from "../../../shared/books.ts";
export async function database(uri?: string) {
  const owners = new Map<string, Owner>(),
    rows = new Map<string, Shift>();
  const db = uri ? await mongoose.createConnection(uri).asPromise() : null;
  const OwnerDB = defineOwner(db),
    ShiftDB = defineShift(db),
    Ledger = defineLedger(db),
    AuditDB = defineAudit(db);
  await Promise.all([OwnerDB?.init(), ShiftDB?.init()]);
  const books = new Map<string, Book>();
  const audit: AuditEntry[] = [];
  return { db, OwnerDB, ShiftDB, Ledger, AuditDB, owners, rows, books, audit };
}
export type Database = Awaited<ReturnType<typeof database>>;
