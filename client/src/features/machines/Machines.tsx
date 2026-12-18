import { submission } from "../../components/forms/submission.ts";
import type { OperationProps } from "../../layouts/Operations.tsx";
export function Machines({
  mill: { role, factory, looms },
  save,
}: OperationProps) {
  const form = submission(save);
  return (
    <div className="ops">
      {role === "Owner" && (
        <form
          onSubmit={form("settings", (d) => ({
            factory: d.get("factory"),
            looms,
          }))}
        >
          <label>
            FACTORY NAME
            <input
              name="factory"
              required
              minLength={2}
              defaultValue={factory}
            />
          </label>
          <button>Rename factory</button>
        </form>
      )}
      <h3>Machine register</h3>
      <form
        onSubmit={form(
          "settings",
          (d) => ({
            factory,
            looms: [...looms, { name: d.get("name"), status: "Ready" }],
          }),
          true,
        )}
      >
        <input
          required
          name="name"
          placeholder="Unique loom name"
          maxLength={30}
        />
        <button>Add loom</button>
      </form>
      <p>
        Maintenance and archived looms keep their reservations and block new
        bookings. Keep at least one loom ready.
      </p>
      {looms.map((m, i) => (
        <form
          key={i + m.name + m.status}
          onSubmit={form("settings", (d) => ({
            factory,
            looms: looms.map((x, j) => (i === j ? Object.fromEntries(d) : x)),
          }))}
        >
          <b>LM-{i + 1}</b>
          <input name="name" required maxLength={30} defaultValue={m.name} />
          <select name="status" defaultValue={m.status}>
            <option>Ready</option>
            <option>Maintenance</option>
            <option>Archived</option>
          </select>
          <button>Save</button>
        </form>
      ))}
    </div>
  );
}
