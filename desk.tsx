import React, { useState, useEffect } from "react";
import {
  Printer,
  ShoppingBag,
  Boxes,
  Wallet,
  Contact,
  CalendarCheck,
} from "lucide-react";
import { balances, totals, type Book, type Order } from "./books.ts";
import { day } from "./model.mjs";
import type { Mill } from "./operations.tsx";
export const sections = {
  Customers: Contact,
  Orders: ShoppingBag,
  Inventory: Boxes,
  Payroll: CalendarCheck,
  Expenses: Wallet,
};
const cash = (p: number) =>
  (p / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
function Invoice({ o, b, mill }: { o: Order; b: Book; mill: Mill }) {
  const c = b.customers.find((x) => x.id === o.customer)!;
  const { base, tax, total } = totals(o);
  return (
    <div className="invoice">
      <label>GST INVOICE · DRAFT / DEMO ONLY</label>
      <h2>{mill.factory}</h2>
      <p>
        {b.seller?.address} · GSTIN {b.seller?.gstin || "Missing"}
      </p>
      <hr />
      <h3>
        LS-{o.id} · {o.date}
      </h3>
      <b>Bill to — {c.name}</b>
      <p>
        {c.address} · {c.gstin || "Unregistered"}
      </p>
      <h3>
        {o.item} · HSN {o.hsn}
      </h3>
      <section>
        {o.qty} m × {cash(o.price * 100)}
        <b>{cash(base)}</b>
      </section>
      {o.inter ? (
        <section>
          IGST {o.tax}%<b>{cash(tax)}</b>
        </section>
      ) : (
        <>
          <section>
            CGST {o.tax / 2}%<b>{cash(Math.floor(tax / 2))}</b>
          </section>
          <section>
            SGST {o.tax / 2}%<b>{cash(tax - Math.floor(tax / 2))}</b>
          </section>
        </>
      )}
      <section>
        Total<h3>{cash(total)}</h3>
      </section>
    </div>
  );
}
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
  function form(kind: string, children: React.ReactNode, button: string) {
    return (
      <form
        className="entry"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget,
            d = new FormData(f);
          const values: Record<string, unknown> = { kind };
          for (const [k, v] of d)
            values[k] = [
              "price",
              "qty",
              "customer",
              "tax",
              "amount",
              "rate",
              "units",
              "kg",
            ].includes(k)
              ? Number(v)
              : v;
          if (kind === "order") values.inter = d.get("region") === "Interstate";
          if (kind === "stock" && d.get("direction") === "Issue")
            values.kg = -Number(values.kg);
          if (await save(values)) {
            if (typeof values.date === "string")
              select(values.date.slice(0, 7));
            f.reset();
          }
        }}
      >
        {children}
        <button disabled={busy}>{button}</button>
      </form>
    );
  }
  const field = (
    name: string,
    title: string,
    type = "text",
    value = "",
    optional = false,
  ) => (
    <label>
      {title}
      <input
        name={name}
        type={type}
        required={!optional}
        defaultValue={value}
        maxLength={90}
        min={
          type === "number"
            ? name === "tax"
              ? 0
              : name === "kg"
                ? 0.001
                : 0.01
            : undefined
        }
        step={name === "kg" ? 0.001 : 0.01}
        max={
          type === "date" && name !== "due"
            ? day()
            : name === "tax"
              ? 100
              : undefined
        }
      />
    </label>
  );
  const date = field("date", "Date", "date", day());
  const gst = field("gstin", "GSTIN (optional)", "text", "", true);
  const monthly = (x: { date: string }) => x.date.startsWith(month);
  const expenses = b.expenses.filter(monthly),
    attendance = b.attendance.filter(monthly);
  const wage = (x: Book["attendance"][number]) =>
    Math.round(Math.round(x.rate * 100) * x.units);
  const order = b.orders.find((x) => x.id === invoice);
  return (
    <div className="desk">
      <div className="tools">
        {["Payroll", "Expenses"].includes(page) && (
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
          {page === "Customers" && (
            <>
              {form(
                "customer",
                <>
                  {field("name", "Customer")}
                  {field("address", "Billing address")}
                  {gst}
                </>,
                "Add customer",
              )}
              <h3>
                {b.customers.length}{" "}
                {b.customers.length === 1 ? "customer" : "customers"}
              </h3>
              {b.customers.map((c) => (
                <section key={c.id}>
                  <b>{c.name}</b>
                  <span>{c.address}</span>
                  {c.gstin || "Unregistered"}
                </section>
              ))}
              <h3>Seller details · {mill.factory}</h3>
              <p>
                {b.seller?.address} {b.seller?.gstin}
              </p>
              {form(
                "seller",
                <>
                  {field("address", "Factory address")}
                  {gst}
                </>,
                "Save seller",
              )}
            </>
          )}
          {page === "Orders" && (
            <>
              {!b.customers.length ? (
                <p>Add a customer under Customers to start a sales order.</p>
              ) : (
                form(
                  "order",
                  <>
                    <label>
                      Customer
                      <select name="customer">
                        {b.customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} · {c.id}
                          </option>
                        ))}
                      </select>
                    </label>
                    {field("item", "Fabric")}
                    {field("hsn", "HSN (4–8 digits)")}
                    {field("qty", "Metres", "number")}
                    {field("price", "₹ per metre", "number")}
                    {field("tax", "GST %", "number")}
                    <label>
                      Supply
                      <select name="region">
                        <option>Intrastate</option>
                        <option>Interstate</option>
                      </select>
                    </label>
                    {field("due", "Delivery date", "date")}
                  </>,
                  "Create order",
                )
              )}
              <h3>
                {b.orders.length} {b.orders.length === 1 ? "order" : "orders"}
              </h3>
              {b.orders
                .slice()
                .reverse()
                .map((o) => (
                  <section key={o.id}>
                    <b>
                      #{o.id} · {b.customers[o.customer - 1].name}
                      <p>
                        {o.item} · {o.qty} m · Due {o.due}
                      </p>
                    </b>
                    {cash(totals(o).total)}
                    <select
                      aria-label={"Order " + o.id + " status"}
                      disabled={busy}
                      value={o.stage}
                      onChange={(e) =>
                        save({ kind: "stage", id: o.id, stage: e.target.value })
                      }
                    >
                      {["Open", "Weaving", "Delivered", "Cancelled"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                    <strong className="printed">{o.stage}</strong>
                    {o.stage !== "Cancelled" && (
                      <button onClick={() => preview(o.id)}>GST invoice</button>
                    )}
                  </section>
                ))}
            </>
          )}
          {page === "Inventory" && (
            <>
              {form(
                "stock",
                <>
                  {date}
                  {field("item", "Material / SKU")}
                  <label>
                    Movement
                    <select name="direction">
                      <option>Receive</option>
                      <option>Issue</option>
                    </select>
                  </label>
                  {field("kg", "Weight (kg)", "number")}
                </>,
                "Post movement",
              )}
              <h3>Stock on hand</h3>
              <div className="tiles">
                {[...balances(b)].map(([item, kg]) => (
                  <div key={item}>
                    {item}
                    <h2>{kg} kg</h2>
                  </div>
                ))}
              </div>
              {!b.stock.length && (
                <p>Receive a material before issuing it to production.</p>
              )}
              {b.stock
                .slice()
                .reverse()
                .map((x, i) => (
                  <section key={i}>
                    {x.date}
                    <b>{x.item}</b>
                    {x.kg > 0 ? "+" : ""}
                    {x.kg} kg
                  </section>
                ))}
            </>
          )}
          {page === "Payroll" && (
            <>
              {mill.team.length ? (
                form(
                  "attendance",
                  <>
                    {date}
                    <label>
                      Employee
                      <select name="email">
                        {mill.team.map((x) => (
                          <option value={x.email} key={x.email}>
                            {x.name} · {x.email}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Attendance
                      <select name="units">
                        <option value="1">Present</option>
                        <option value="0.5">Half day</option>
                        <option value="0">Absent</option>
                      </select>
                    </label>
                    {field("rate", "Daily wage ₹", "number")}
                  </>,
                  "Save day",
                )
              ) : (
                <p>Add employees under Team to start tracking attendance.</p>
              )}
              <p>
                Saving again replaces the employee’s entry for that date. Gross
                wages exclude deductions.
              </p>
              <h3>
                {month} · Gross wages{" "}
                {cash(attendance.reduce((s, x) => s + wage(x), 0))}
              </h3>
              {[...new Set(attendance.map((x) => x.email))].map((email) => {
                const entries = attendance.filter((x) => x.email === email);
                return (
                  <details key={email} open>
                    <summary>
                      {entries[0].name} · {email} ·{" "}
                      {entries.reduce((s, x) => s + x.units, 0)} days ·{" "}
                      {cash(entries.reduce((s, x) => s + wage(x), 0))}
                    </summary>
                    {entries.map((x) => (
                      <section key={x.date}>
                        {x.date}
                        <span>
                          {x.units} × {cash(x.rate * 100)}
                        </span>
                        {cash(wage(x))}
                      </section>
                    ))}
                  </details>
                );
              })}
            </>
          )}
          {page === "Expenses" && (
            <>
              {form(
                "expense",
                <>
                  {date}
                  {field("item", "Description")}
                  {field("amount", "Amount ₹", "number")}
                </>,
                "Add expense",
              )}
              <h3>
                {month} · Expenses{" "}
                {cash(
                  expenses.reduce((s, x) => s + Math.round(x.amount * 100), 0),
                )}
              </h3>
              {expenses
                .slice()
                .reverse()
                .map((x, i) => (
                  <section key={i}>
                    {x.date}
                    <b>{x.item}</b>
                    {cash(x.amount * 100)}
                  </section>
                ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
