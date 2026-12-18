import { shifts } from "../../../shared/model.mjs";
import type { MillState } from "../hooks/useMill.ts";
export function scheduleCSV({ machines, rows, ready }: MillState) {
  const csv = [
    "Machine,Shift IST,Order,Metres",
    ...machines.flatMap((m, i) =>
      shifts.map((s, j) =>
        [
          m,
          s,
          "'" +
            (rows.find((x) => x.slot === i * 3 + j)?.job ||
              (ready(i) ? "Available" : "Offline")),
          rows.find((x) => x.slot === i * 3 + j)?.metres ?? "",
        ].join(","),
      ),
    ),
  ].join("\n");
  return csv;
}
