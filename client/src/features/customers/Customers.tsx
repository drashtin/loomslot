import type { DeskProps } from "../../layouts/Desk.tsx";
export function Customers({ form, field, gst, b, mill }: DeskProps) {
  return (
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
  );
}
