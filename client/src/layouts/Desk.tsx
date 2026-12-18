import { Customers } from "../features/customers/Customers.tsx";
import { Orders } from "../features/orders/Orders.tsx";
import { Inventory } from "../features/inventory/Inventory.tsx";
import { Payroll } from "../features/payroll/Payroll.tsx";
import { Expenses } from "../features/expenses/Expenses.tsx";
import { entries } from "../components/forms/entries.tsx";
import { Invoice } from "../features/orders/Invoice.tsx";
import { useState, useEffect } from "react";
import { Printer } from "lucide-react";
import type { Book } from "../../../shared/books.ts";
import { day } from "../../../shared/model.mjs";
import { Audit } from "../features/audit/Audit.tsx";
import { Reports } from "../features/reports/Reports.tsx";
import type { Mill } from "../types/mill.ts";
export type DeskProps = ReturnType<typeof entries> & {
  mill: Mill;
  b: Book;
  busy: boolean;
  save: (data: object) => Promise<boolean>;
  preview: (id: number) => void;
  month: string;
  attendance: Book["attendance"];
  expenses: Book["expenses"];
  wage: (x: Book["attendance"][number]) => number;
};
export function Desk({ page, mill }: { page: string; mill: Mill }) {
  const [book, set] = useState<Book>(),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [month, select] = useState(day().slice(0, 7)),
    [invoice, preview] = useState<number>();
  async function load() {
    try {
      const r = await fetch("/api/books");
      if (!r.ok) throw Error();
      set(await r.json());
      warn("");
    } catch {
      warn("Unable to load. Check your session and refresh.");
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function save(data: object) {
    if (busy || !book) return false;
    lock(true);
    warn("");
    try {
      const r = await fetch("/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, version: book.version }),
      });
      if (r.status === 409) {
        await load();
        warn("Data changed. Review the latest figures and try again.");
        return false;
      }
      if (!r.ok) {
        warn(
          r.status === 400
            ? await r.text()
            : "Unable to save. Check your session.",
        );
        return false;
      }
      set(await r.json());
      return true;
    } catch {
      warn("Connection interrupted. Refresh before retrying.");
      return false;
    } finally {
      lock(false);
    }
  }
  if (!book) return <p>{error || "Loading…"}</p>;
  const b = book;
  const monthly = (x: { date: string }) => x.date.startsWith(month);
  const expenses = b.expenses.filter(monthly),
    attendance = b.attendance.filter(monthly);
  const wage = (x: Book["attendance"][number]) =>
    Math.round(Math.round(x.rate * 100) * x.units);
  const order = b.orders.find((x) => x.id === invoice);
  const props = {
    ...entries(save, busy, select),
    mill,
    b,
    busy,
    save,
    preview,
    month,
    attendance,
    expenses,
    wage,
  };
  return (
    <div className="desk">
      <div className="tools">
        {["Payroll", "Expenses", "Reports"].includes(page) && (
          <input
            aria-label="Report month"
            type="month"
            value={month}
            onChange={(e) => select(e.target.value)}
          />
        )}
        <button onClick={() => window.print()}>
          <Printer size={16} /> Print / Save PDF
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {order ? (
        <>
          <button onClick={() => preview(undefined)}>Back to orders</button>
          <Invoice o={order} b={b} mill={mill} />
        </>
      ) : (
        <>
          {page === "Activity history" && <Audit />}
          {page === "Reports" && <Reports b={b} month={month} looms={mill.looms.map(x => x.name)} />}
          {page === "Customers" && <Customers {...props} />}
          {page === "Orders" && <Orders {...props} />}
          {page === "Inventory" && <Inventory {...props} />}
          {page === "Payroll" && <Payroll {...props} />}
          {page === "Expenses" && <Expenses {...props} />}{" "}
        </>
      )}
    </div>
  );
}
