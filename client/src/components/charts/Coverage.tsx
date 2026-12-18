import { shifts } from "../../../../shared/model.mjs";
import type { Booking } from "../../types/mill.ts";
export function Coverage({
  booked,
  capacity,
}: {
  booked: Booking[];
  capacity: number;
}) {
  return (
    <>
      {" "}
      <h3>Shift coverage</h3>
      {shifts.map((shift, i) => {
        const count = booked.filter((r) => r.slot % 3 === i).length;
        return (
          <div key={shift}>
            <section>
              <b>{["Morning", "Afternoon", "Night"][i]}</b>
              <span>{shift} IST</span>
              <b>
                {count}/{capacity}
              </b>
            </section>
            <progress max={capacity} value={count} />
          </div>
        );
      })}
    </>
  );
}
