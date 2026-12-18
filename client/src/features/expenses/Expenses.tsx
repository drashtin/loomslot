import { cash } from "../../utils/cash.ts";
import type { DeskProps } from "../../layouts/Desk.tsx";
export function Expenses({ form, date, field, month, expenses }: DeskProps) {
  return (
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
        {cash(expenses.reduce((s, x) => s + Math.round(x.amount * 100), 0))}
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
  );
}
