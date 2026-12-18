import { balances } from "../../../../shared/books.ts";
import type { DeskProps } from "../../layouts/Desk.tsx";
export function Inventory({ b, form, date, field }: DeskProps) {
  return (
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
  );
}
