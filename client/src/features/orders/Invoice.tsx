import { cash } from "../../utils/cash.ts";
import type { Mill } from "../../types/mill.ts";
import { totals, type Book, type Order } from "../../../../shared/books.ts";
export function Invoice({ o, b, mill }: { o: Order; b: Book; mill: Mill }) {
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
