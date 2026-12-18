import mongoose from "mongoose";
import { defineOwner } from "../models/Owner.ts";
import { defineShift } from "../models/Shift.ts";
import { defineLedger } from "../models/Ledger.ts";
import type { Owner, Shift } from "../types/entities.ts";
import type { Book } from "../../../shared/books.ts";
export async function database(uri?: string) {
  const owners = new Map<string, Owner>(),
    rows = new Map<string, Shift>();
  const db = uri ? await mongoose.createConnection(uri).asPromise() : null;
  const OwnerDB = defineOwner(db),
    ShiftDB = defineShift(db),
    Ledger = defineLedger(db);
  await Promise.all([OwnerDB?.init(), ShiftDB?.init()]);
  const books = new Map<string, Book>();
  return { db, OwnerDB, ShiftDB, Ledger, owners, rows, books };
}
export type Database = Awaited<ReturnType<typeof database>>;
