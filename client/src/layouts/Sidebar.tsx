import {
  PanelLeft,
  LayoutDashboard,
  CalendarDays,
  ChartColumn,
  Factory,
  Users,
} from "lucide-react";
import { sections } from "../routes/sections.ts";
import type { MillState } from "../hooks/useMill.ts";
export function Sidebar({
  compact,
  collapse,
  page,
  overview,
  open,
  show,
  say,
  mill,
  move,
}: MillState) {
  return (
    <aside>
      <button
        aria-label="Toggle sidebar"
        aria-expanded={!compact}
        onClick={() => collapse(!compact)}
      >
        <PanelLeft size={19} />
        <span>Workspace</span>
      </button>
      <button
        aria-label="Overview"
        aria-pressed={!page && overview}
        onClick={() => {
          open("");
          show(true);
          say("");
        }}
      >
        <LayoutDashboard size={19} />
        <span>Overview</span>
      </button>
      <button
        aria-label="Shift planner"
        aria-pressed={!page && !overview}
        onClick={() => {
          open("");
          show(false);
          say("");
        }}
      >
        <CalendarDays size={19} />
        <span>Shift planner</span>
      </button>
      {[
        "Production",
        ...(["Owner", "Manager"].includes(mill?.role || "") ? ["Factory"] : []),
        ...(mill?.role === "Owner" ? ["Team"] : []),
      ].map((name, i) => {
        const Icon = [ChartColumn, Factory, Users][i];
        return (
          <button
            key={name}
            aria-label={name}
            aria-pressed={page === name}
            onClick={() => {
              open(name);
              move(0);
              say("");
            }}
          >
            <Icon size={19} />
            <span>{name}</span>
          </button>
        );
      })}
      {mill?.role === "Owner" &&
        Object.entries(sections).map(([name, Icon]) => (
          <button
            key={name}
            aria-label={name}
            aria-pressed={name === page}
            onClick={() => {
              open(name);
              say("");
            }}
          >
            <Icon size={19} />
            <span>{name}</span>
          </button>
        ))}
    </aside>
  );
}
