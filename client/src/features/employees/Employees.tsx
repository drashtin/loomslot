import { submission } from "../../components/forms/submission.ts";
import type { OperationProps } from "../../layouts/Operations.tsx";
export function Employees({ mill: { team }, save }: OperationProps) {
  const form = submission(save);
  const roles = ["Manager", "Supervisor", "Worker"].map((x) => (
    <option key={x}>{x}</option>
  ));
  return (
    <div className="ops">
      <h3>Add employee</h3>
      <form onSubmit={form("team", (d) => Object.fromEntries(d), true)}>
        <input name="name" placeholder="Full name" required minLength={2} />
        <input type="email" name="email" placeholder="Work email" required />
        <input
          name="password"
          type="password"
          placeholder="Password (10+ characters)"
          minLength={10}
          required
          autoComplete="new-password"
        />
        <select name="role" defaultValue="Worker">
          {roles}
        </select>
        <button>Add employee</button>
      </form>
      <p>
        Managers manage looms. Managers and supervisors can book shifts and
        record output. Workers can view schedules and reports.
      </p>
      {team.map((m) => (
        <div key={m.email}>
          <h4>{m.email}</h4>
          <form
            onSubmit={form("member", (d) => ({
              ...m,
              ...Object.fromEntries(d),
            }))}
          >
            <input name="name" defaultValue={m.name} required minLength={2} />
            <select name="role" defaultValue={m.role}>
              {roles}
            </select>
            <button>Save</button>
            <button
              type="button"
              onClick={() => {
                if (confirm("Remove access for " + m.email + "?"))
                  save("member", { ...m, remove: true });
              }}
            >
              Remove
            </button>
          </form>
        </div>
      ))}
    </div>
  );
}
