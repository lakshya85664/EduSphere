export async function deliverOne(c) {
  const {
    rows: [job],
  } = await c.query(
    "select * from delivery_jobs where state='pending' order by id for update skip locked limit 1",
  );
  if (!job) return false;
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
  return true;
}
