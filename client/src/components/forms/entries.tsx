import { day } from "../../../../shared/model.mjs";
export function entries(
  save: (values: object) => Promise<boolean>,
  busy: boolean,
  select: (month: string) => void,
) {
  function form(kind: string, children: React.ReactNode, button: string) {
    return (
      <form
        className="entry"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget,
            d = new FormData(f);
          const values: Record<string, unknown> = { kind };
          for (const [k, v] of d)
            values[k] = [
              "price",
              "qty",
              "customer",
              "tax",
              "amount",
              "rate",
              "units",
              "kg",
            ].includes(k)
              ? Number(v)
              : v;
          if (kind === "order") values.inter = d.get("region") === "Interstate";
          if (kind === "stock" && d.get("direction") === "Issue")
            values.kg = -Number(values.kg);
          if (await save(values)) {
            if (typeof values.date === "string")
              select(values.date.slice(0, 7));
            f.reset();
          }
        }}
      >
        {children}
        <button disabled={busy}>{button}</button>
      </form>
    );
  }
  const field = (
    name: string,
    title: string,
    type = "text",
    value = "",
    optional = false,
  ) => (
    <label>
      {title}
      <input
        name={name}
        type={type}
        required={!optional}
        defaultValue={value}
        maxLength={90}
        min={
          type === "number"
            ? name === "tax"
              ? 0
              : name === "kg"
                ? 0.001
                : 0.01
            : undefined
        }
        step={name === "kg" ? 0.001 : 0.01}
        max={
          type === "date" && name !== "due"
            ? day()
            : name === "tax"
              ? 100
              : undefined
        }
      />
    </label>
  );
  const date = field("date", "Date", "date", day());
  const gst = field("gstin", "GSTIN (optional)", "text", "", true);
  return { form, field, date, gst };
}
