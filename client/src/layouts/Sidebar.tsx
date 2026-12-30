import { NavLink } from "react-router-dom";
import {
  PanelLeft,
  LayoutDashboard,
  CalendarDays,
  ChartColumn,
  Factory,
  Users,
} from "lucide-react";
import { sections } from "../routes/sections.ts";
import { allowed, pages } from "../routes/paths.ts";
import type { MillState } from "../hooks/useMill.ts";
const icons = {
  Overview: LayoutDashboard,
  "Shift planner": CalendarDays,
  Production: ChartColumn,
  Factory,
  Team: Users,
  ...sections,
};
export function Sidebar({ compact, collapse, mill }: MillState) {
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
      {pages
        .filter((p) => allowed(p.path, mill?.role || ""))
        .map((p) => {
          const Icon = icons[p.title as keyof typeof icons];
          return (
            <NavLink key={p.path} to={p.path} aria-label={p.title}>
              <Icon size={19} />
              <span>{p.title}</span>
            </NavLink>
          );
        })}
    </aside>
  );
}
