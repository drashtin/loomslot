import type { Database } from "../config/database.ts";
import { empty, type Book } from "../../../shared/books.ts";
export function ledgerService({ books, Ledger }: Database) {
  async function readBook(tenant: string): Promise<Book> {
    if (Ledger) return (await Ledger.findById(tenant).lean())?.book ?? empty();
    return structuredClone(books.get(tenant) ?? empty());
  }
  async function writeBook(tenant: string, version: number, book: Book) {
    if (Ledger) {
      const result = await Ledger.updateOne(
        { _id: tenant, version },
        { $set: { book, version: book.version } },
        { upsert: version === 0 },
      );
      if (!result.matchedCount && !result.upsertedCount) return false;
    } else {
      if ((books.get(tenant)?.version ?? 0) !== version) return false;
      books.set(tenant, book);
    }
    return true;
  }
  return { readBook, writeBook };
}
