import { useEffect, useState } from "react";
import type { Book } from "../../../../shared/books.ts";
type Booking = { slot: number; date: string };
export function Reports({ b, month, looms }: { b: Book; month: string; looms: string[] }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  useEffect(() => {
    const [year, monthNumber] = month.split("-").map(Number);
    const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    Promise.all(Array.from({ length: days }, (_, i) => fetch(`/api/${month}-${String(i + 1).padStart(2, "0")}`).then(r => r.ok ? r.json() : []).catch(() => [])))
      .then(all => setBookings(all.flat()));
  }, [month]);
  const orders = b.orders.filter(x => x.date.startsWith(month)), expenses = b.expenses.filter(x => x.date.startsWith(month)), attendance = b.attendance.filter(x => x.date.startsWith(month));
  const revenue = orders.reduce((sum, x) => sum + x.qty * x.price * (1 + x.tax / 100), 0), spend = expenses.reduce((sum, x) => sum + x.amount, 0), wages = attendance.reduce((sum, x) => sum + x.rate * x.units, 0), delivered = orders.filter(x => x.stage === "Delivered").length, net = revenue - spend - wages;
  return <section className="reports"><div><h2>Monthly reports</h2><p>Business performance for {month}.</p></div><div className="summary"><div><label>SALES VALUE</label><h2>₹{revenue.toFixed(2)}</h2></div><div><label>EXPENSES</label><h2>₹{spend.toFixed(2)}</h2></div><div><label>PAYROLL</label><h2>₹{wages.toFixed(2)}</h2></div><div><label>ESTIMATED NET</label><h2>₹{net.toFixed(2)}</h2></div><div><label>DELIVERED ORDERS</label><h2>{delivered}<em> / {orders.length}</em></h2></div></div><article><h3>Order pipeline</h3>{["Open", "Weaving", "Delivered", "Cancelled"].map(stage => <div className="report-line" key={stage}><span>{stage}</span><b>{orders.filter(x => x.stage === stage).length}</b></div>)}</article><article><h3>Loom utilization</h3>{looms.map((loom, i) => { const used = bookings.filter(x => Math.floor(x.slot / 3) === i).length, capacity = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate() * 3, pct = capacity ? Math.round(used * 100 / capacity) : 0; return <div className="report-line" key={loom}><span>{loom}</span><b>{pct}% <em>({used} shifts)</em></b></div>; })}</article></section>;
}
