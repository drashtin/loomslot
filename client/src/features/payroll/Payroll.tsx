import { cash } from "../../utils/cash.ts";
import type { DeskProps } from "../../layouts/Desk.tsx";
export function Payroll({
  mill,
  form,
  date,
  field,
  month,
  attendance,
  wage,
}: DeskProps) {
  return (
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
        Saving again replaces the employee’s entry for that date. Gross wages
        exclude deductions.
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
  );
}
