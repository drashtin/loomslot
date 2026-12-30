import { useState } from "react";
import type { Mill, Booking } from "../types/mill.ts";
export function useWorkspaceStore() {
  const [mill, update] = useState<Mill | null>(null);
  const [compact, collapse] = useState(false);
  const [loaded, mark] = useState("");
  const [offset, move] = useState(0),
    [rows, set] = useState<Booking[]>([]),
    [slot, pick] = useState<number | null>(null),
    [msg, say] = useState(""),
    [busy, lock] = useState(false);
  return {
    mill,
    update,
    compact,
    collapse,
    loaded,
    mark,
    offset,
    move,
    rows,
    set,
    slot,
    pick,
    msg,
    say,
    busy,
    lock,
  };
}
