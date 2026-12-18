import type { Database } from "../config/database.ts";
import { z } from "zod";
import { day, valid, validJob } from "../../../shared/model.mjs";
import type { RequestHandler } from "express";
export function shiftsController(data: Database) {
  const { rows, ShiftDB } = data;
  const output: RequestHandler = async (req, res) => {
    const { tenant, role } = res.locals;
    if (role === "Worker") return res.sendStatus(403);
    const parsed = z
      .object({
        date: z.string().refine(valid),
        slot: z.number().int().min(0).max(299),
        metres: z.number().min(0).max(1000000),
      })
      .safeParse(req.body);
    if (!parsed.success || parsed.data.date > day()) return res.sendStatus(400);
    const { date, slot, metres } = parsed.data;
    const row = ShiftDB
      ? await ShiftDB.findOneAndUpdate({ tenant, date, slot }, { metres })
      : rows.get(tenant + date + slot);
    if (!row) return res.sendStatus(404);
    if (!ShiftDB) row.metres = metres;
    res.sendStatus(204);
  };
  const list: RequestHandler = async (req, res) => {
    const { date } = req.params,
      tenant = res.locals.tenant;
    if (!valid(date)) return res.sendStatus(400);
    res.json(
      ShiftDB
        ? await ShiftDB.find({ tenant, date })
        : [...rows.values()].filter(
            (r) => r.tenant === tenant && r.date === date,
          ),
    );
  };
  const reserve: RequestHandler = async (req, res) => {
    if (res.locals.role === "Worker") return res.sendStatus(403);
    if (!validJob(req.body)) return res.sendStatus(400);
    const { date, slot, job } = req.body,
      tenant = res.locals.tenant;
    if (res.locals.mill.looms[Math.floor(slot / 3)]?.status !== "Ready")
      return res.sendStatus(409);
    const id = tenant + date + slot,
      row = { date, slot, job: job.trim(), tenant };
    if (ShiftDB) await ShiftDB.create(row);
    else {
      if (rows.has(id)) return res.sendStatus(409);
      rows.set(id, row);
    }
    res.status(201).json(row);
  };
  return { output, list, reserve };
}
