import { z } from "zod";
import { day } from "./model.mjs";
const label = z.string().trim().min(1).max(90);
const money = z.number().positive().max(1e7).multipleOf(0.01);
const date = z.iso.date().refine((x) => x <= day());
const gstin = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^([0-9]{2}[A-Z0-9]{13})?$/);
export const command = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("customer"), name: label, address: label, gstin }),
  z.object({
    kind: z.literal("order"),
    customer: z.number().int().positive(),
    item: label,
    qty: z.number().positive().max(100000).multipleOf(0.01),
    price: money,
    tax: z.number().min(0).max(100).multipleOf(0.01),
    inter: z.boolean(),
    hsn: z.string().regex(/^\d{4,8}$/),
    due: z.iso.date(),
  }),
  z.object({
    kind: z.literal("stage"),
    id: z.number().int(),
    stage: z.enum(["Open", "Weaving", "Delivered", "Cancelled"]),
  }),
  z.object({
    kind: z.literal("stock"),
    item: label,
    kg: z
      .number()
      .multipleOf(0.001)
      .min(-1e6)
      .max(1e6)
      .refine((x) => x !== 0),
    date,
  }),
  z.object({ kind: z.literal("expense"), item: label, amount: money, date }),
  z.object({
    kind: z.literal("attendance"),
    email: z.email(),
    date,
    rate: money,
    units: z.union([z.literal(0), z.literal(0.5), z.literal(1)]),
  }),
  z.object({ kind: z.literal("seller"), address: label, gstin }),
]);
type Action = z.infer<typeof command>;
type Entry<K> = Extract<Action, { kind: K }>;
export type Order = Entry<"order"> & {
  id: number;
  stage: Entry<"stage">["stage"];
  date: string;
};
export type Book = {
  version: number;
  customers: (Entry<"customer"> & { id: number })[];
  orders: Order[];
  stock: Entry<"stock">[];
  expenses: Entry<"expense">[];
  attendance: (Entry<"attendance"> & { name: string })[];
  seller?: Entry<"seller">;
};
export function empty(): Book {
  return {
    version: 0,
    customers: [],
    orders: [],
    stock: [],
    expenses: [],
    attendance: [],
  };
}
export function balances(b: Book) {
  const result = new Map<string, number>();
  for (const x of b.stock)
    result.set(
      x.item,
      Math.round(((result.get(x.item) || 0) + x.kg) * 1000) / 1000,
    );
  return result;
}
export function totals(o: Order) {
  const base = Math.round(o.qty * Math.round(o.price * 100));
  const tax = Math.round((base * o.tax) / 100);
  return { base, tax, total: base + tax };
}
export function apply(b: Book, x: Action, employee?: string) {
  switch (x.kind) {
    case "customer":
      b.customers.push({ ...x, id: b.customers.length + 1 });
      break;
    case "order":
      if (!b.customers.some((c) => c.id === x.customer))
        return "Select a customer from this mill.";
      b.orders.push({
        ...x,
        id: b.orders.length + 1,
        stage: "Open",
        date: day(),
      });
      break;
    case "stage": {
      const order = b.orders.find((o) => o.id === x.id);
      if (!order) return "Order not found.";
      order.stage = x.stage;
      break;
    }
    case "stock": {
      const item = x.item.toUpperCase();
      if ((balances(b).get(item) || 0) + x.kg < 0) return "Insufficient stock.";
      b.stock.push({ ...x, item });
      break;
    }
    case "expense":
      b.expenses.push(x);
      break;
    case "attendance":
      if (!employee) return "Select an active employee.";
      b.attendance = b.attendance.filter(
        (r) => r.email !== x.email || r.date !== x.date,
      );
      b.attendance.push({ ...x, name: employee });
      break;
    case "seller":
      b.seller = x;
  }
  b.version++;
}
