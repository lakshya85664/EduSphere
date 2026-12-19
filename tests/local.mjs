import { PGlite } from "@electric-sql/pglite";
import { seed } from "../api/seed.mjs";
import { createApp } from "../api/app.mjs";
export const db = new PGlite();
db.tx = (f) => db.transaction(f);
await seed(db, "testing-only-123");
export const app = createApp(db);
if (process.env.PREVIEW) app.listen(4400);
