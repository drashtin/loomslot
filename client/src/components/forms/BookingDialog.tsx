import { shifts } from "../../../../shared/model.mjs";
import type { MillState } from "../../hooks/useMill.ts";
export function BookingDialog({
  slot,
  busy,
  pick,
  save,
  machines,
  date,
  msg,
  say,
}: MillState) {
  return (
    <>
      {" "}
      {slot !== null && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) pick(null);
          }}
        >
          <form onSubmit={save}>
            <h2>Book {machines[Math.floor(slot / 3)]}</h2>
            <p>
              {date} · {shifts[slot % 3]} IST
            </p>
            <label>
              ORDER NAME
              <input
                name="job"
                required
                maxLength={32}
                placeholder="e.g. Coral silk"
                autoFocus
              />
            </label>
            {msg && <p role="alert">{msg}</p>}
            <section>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  pick(null);
                  say("");
                }}
              >
                Cancel
              </button>
              <button disabled={busy}>Confirm booking</button>
            </section>
          </form>
        </dialog>
      )}
    </>
  );
}
