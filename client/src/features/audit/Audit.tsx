import { useEffect, useState } from "react";
type Entry = { email: string; action: string; detail?: string; createdAt: string };
export function Audit() {
  const [rows, setRows] = useState<Entry[]>([]), [error, setError] = useState("");
  useEffect(() => { fetch("/api/audit").then(async r => { if (!r.ok) throw Error(); setRows(await r.json()); }).catch(() => setError("Unable to load audit history.")); }, []);
  return <section className="audit"><div><h2>Activity history</h2><p>Recent owner and factory changes.</p></div>{error && <p role="alert">{error}</p>}{!error && !rows.length && <p>No activity recorded yet.</p>}{rows.length > 0 && <div className="table"><div className="table-head"><b>Action</b><b>User</b><b>When</b></div>{rows.map((row, i) => <div className="table-row" key={i}><strong>{row.action.replaceAll("_", " ").replaceAll(".", " · ")}</strong><span>{row.email}</span><time dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleString("en-IN")}</time></div>)}</div>}</section>;
}
