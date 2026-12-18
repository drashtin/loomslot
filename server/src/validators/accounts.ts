import { z } from "zod";
export const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).max(128),
  factory: z.string().trim().min(2).max(50).optional(),
});
export const role = z.enum(["Manager", "Supervisor", "Worker"]);
export const staff = z.object({
  email: credentials.shape.email,
  role,
  name: z.string().trim().min(2).max(50),
});
