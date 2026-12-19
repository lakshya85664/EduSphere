import pg from "pg";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
let stop = false;
process.on("SIGTERM", () => (stop = true));
while (!stop) {
  const c = await db.connect().catch(() => null);
  if (c) {
    try {
      await c.query("begin");
      const {
        rows: [job],
      } = await c.query(
        "select * from delivery_jobs where state='pending' order by id for update skip locked limit 1",
      );
      if (job) {
        if (job.payload.length > 3000) {
          await c.query(
            "update delivery_jobs set state='failed',tries=tries+1 where id=$1",
            [job.id],
          );
        } else {
          await c.query(
            "insert into sandbox_delivery(job,uid,kind,content) values($1,$2,$3,$4) on conflict do nothing",
            [job.id, job.uid, job.kind, job.payload],
          );
          await c.query(
            "update delivery_jobs set state='done',tries=tries+1 where id=$1",
            [job.id],
          );
        }
      }
      await c.query("commit");
    } catch (e) {
      await c.query("rollback").catch(() => {});
      console.error(
        JSON.stringify({ event: "worker_retry", code: e.code || "unknown" }),
      );
    } finally {
      c.release();
    }
  }
  await new Promise((r) => setTimeout(r, 1000));
}
await db.end();
