import { totals } from "../../../../shared/books.ts";
import { cash } from "../../utils/cash.ts";
import type { DeskProps } from "../../layouts/Desk.tsx";
export function Orders({ b, form, field, busy, save, preview }: DeskProps) {
  return (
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
              {["Open", "Weaving", "Delivered", "Cancelled"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <strong className="printed">{o.stage}</strong>
            {o.stage !== "Cancelled" && (
              <button onClick={() => preview(o.id)}>GST invoice</button>
            )}
          </section>
        ))}
    </>
  );
}
