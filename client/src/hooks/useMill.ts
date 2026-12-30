import { useLocation, useNavigate } from "react-router-dom";
import { pages } from "../routes/paths.ts";
import { useEffect } from "react";
import { useWorkspaceStore } from "../app/store.ts";
import { day, validJob } from "../../../shared/model.mjs";
import { post } from "../services/api.ts";
export function useMill() {
  const {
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
  } = useWorkspaceStore();
  const location = useLocation();
  const navigate = useNavigate();
  const page = pages.find((p) => p.path === location.pathname)?.page || "";
  const overview = location.pathname === "/dashboard";
  function open(name: string) {
    if (name)
      navigate(pages.find((p) => p.page === name)?.path || "/dashboard");
  }
  function show(value: boolean) {
    navigate(value ? "/dashboard" : "/shifts");
  }
  useEffect(() => {
    pick(null);
    say("");
    move(0);
  }, [location.pathname]);
  const machines = mill?.looms.map((x) => x.name) ?? [];
  const ready = (i: number) => mill?.looms[i]?.status === "Ready";
  const writable = mill?.role !== "Worker";
  async function change(path: string, body: object) {
    if (busy) return false;
    lock(true);
    try {
      const r = await post(path, body);
      if (r.status === 401) window.location.reload();
      if (!r.ok) {
        say(
          r.status === 409
            ? "Already in use."
            : r.status === 403
              ? "Permission denied."
              : "Check your entries. Loom names must be unique and at least one loom must be ready.",
        );
        return false;
      }
      await refresh();
      say("Saved");
      return true;
    } catch {
      say("Unable to save. Refresh and try again.");
      return false;
    } finally {
      lock(false);
    }
  }
  const date = day(offset);
  async function refresh() {
    lock(true);
    say("");
    try {
      {
        const info = await fetch("/api/workspace");
        if (info.status === 401) window.location.reload();
        if (!info.ok) throw Error();
        update(await info.json());
        const r = await fetch("/api/" + date);
        if (!r.ok) throw Error();
        set(await r.json());
        mark(date);
      }
    } catch {
      mark("");
      say("Could not load schedule. Please refresh.");
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    set([]);
    refresh();
  }, [date]);
  async function save(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (slot === null) return;
    const row = { slot, date, job: e.currentTarget.job.value.trim() };
    if (!validJob(row)) {
      say("Use 2–32 letters, numbers, spaces, dots, underscores or hyphens.");
      return;
    }
    lock(true);
    try {
      {
        const r = await fetch("/api", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(row),
        });
        if (r.status === 409) {
          pick(null);
          await refresh();
          say("Someone just booked that shift. Choose another.");
          return;
        }
        if (!r.ok) throw Error();
        set([...rows, row]);
      }
      pick(null);
    } catch {
      say("Booking could not be confirmed. Refresh to check.");
    } finally {
      lock(false);
    }
  }
  return {
    mill,
    page,
    open,
    machines,
    ready,
    writable,
    change,
    overview,
    show,
    compact,
    collapse,
    loaded,
    offset,
    move,
    rows,
    slot,
    pick,
    msg,
    say,
    busy,
    date,
    refresh,
    save,
  };
}
export type MillState = ReturnType<typeof useMill>;
