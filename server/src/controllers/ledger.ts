import type { Database } from "../config/database.ts";
import { command, apply } from "../../../shared/books.ts";
import { ledgerService } from "../services/ledger.ts";
import type { RequestHandler } from "express";
export function ledgerController(data: Database) {
  const { OwnerDB, owners } = data;
  const { readBook, writeBook } = ledgerService(data);
  const getBook: RequestHandler = async (_, res) => {
    if (res.locals.role !== "Owner") return res.sendStatus(403);
    res.json(await readBook(res.locals.tenant));
  };
  const saveBook: RequestHandler = async (req, res) => {
    const { tenant, role } = res.locals;
    if (role !== "Owner") return res.sendStatus(403);
    const entry = command.safeParse(req.body);
    if (!entry.success)
      return res.status(400).send("Check dates, amounts and GST details.");
    const x = entry.data;
    let employee;
    if (x.kind === "attendance") {
      const user = OwnerDB
        ? await OwnerDB.findOne({ tenant, email: x.email }).lean()
        : owners.get(x.email);
      if (user && user.tenant === tenant && user.role) employee = user.name;
    }
    const book = await readBook(tenant);
    const version = book.version;
    if (req.body.version !== version) return res.sendStatus(409);
    const issue = apply(book, x, employee);
    if (issue) return res.status(400).send(issue);
    if (!(await writeBook(tenant, version, book))) return res.sendStatus(409);
    res.json(book);
  };
  return { getBook, saveBook };
}
