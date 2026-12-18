import { sections } from "../../routes/sections.ts";
import { ChevronRight } from "lucide-react";
import { Coverage } from "../../components/charts/Coverage.tsx";
import type { MillState } from "../../hooks/useMill.ts";
export function Overview({
  open,
  show,
  say,
  mill,
  machines,
  ready,
  rows,
}: MillState) {
  return (
    <>
      <div className="summary">
        <div>
          <Coverage
            booked={rows.filter((r) => ready(Math.floor(r.slot / 3)))}
            capacity={machines.filter((_, i) => ready(i)).length}
          />{" "}
          <button
            onClick={() => {
              open("");
              show(false);
              say("");
            }}
          >
            Plan shifts <ChevronRight size={16} />
          </button>
        </div>
        <div>
          <h3>Loom availability</h3>
          {machines.map((m, i) => {
            const count = rows.filter(
              (r) => Math.floor(r.slot / 3) === i,
            ).length;
            return (
              <section key={m}>
                <span>LM-0{i + 1}</span>
                <b>{m}</b>
                <small>
                  {!ready(i)
                    ? mill?.looms[i].status
                    : count === 3
                      ? "Fully booked"
                      : 3 - count + " open"}
                </small>
              </section>
            );
          })}
        </div>
      </div>
      {mill?.role === "Owner" && (
        <div className="shortcuts">
          {Object.entries(sections).map(([name, Icon]) => (
            <button
              key={name}
              aria-label={"Open " + name}
              onClick={() => {
                open(name);
                say("");
              }}
            >
              <Icon size={19} />
              {name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
