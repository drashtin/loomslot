import { randomBytes } from "node:crypto";
export function runtime(uri?: string) {
  const production = process.env.NODE_ENV === "production";
  if (production && (!uri || (process.env.JWT_SECRET?.length ?? 0) < 32))
    throw Error("Configure MongoDB and JWT_SECRET");
  const key = Buffer.from(
    process.env.JWT_SECRET || randomBytes(32).toString("hex"),
  );
  return { key, production };
}
