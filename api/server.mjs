import pg from "pg";
import { seed } from "./seed.mjs";
import { createApp } from "./app.mjs";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
db.exec = (s) => db.query(s);
db.tx = async (fn) => {
  const c = await db.connect();
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
};
await seed(db, process.env.DEMO_PASSWORD);
const server = createApp(db).listen(4400);
process.on("SIGTERM", () => server.close(() => db.end()));
