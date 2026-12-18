import { create } from "./app.ts";
if (import.meta.main)
  (await create(process.env.MONGODB_URI)).listen(
    Number(process.env.PORT || 3000),
  );
