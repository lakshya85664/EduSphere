import { z } from "zod";
import { randomUUID } from "node:crypto";
const text = z.string().trim().min(1).max(2000);
const num = z.coerce.number().int().positive().max(2147483647);
export const check = (v, status, message) => {
  if (!v) throw Object.assign(Error(message), { status });
};
export function extensions(api, db, course) {
  const query = async (sql, args = []) => (await db.query(sql, args)).rows;
  const owner = async (req, cid) => {
    const [c] = await query(
      "select * from courses where id=$1 and tenant=$2 and (owner=$3 or $4)",
      [cid, req.user.tenant, req.user.id, req.user.role === "administrator"],
    );
    check(c, 403, "Course owner required");
    return c;
  };
  const access = async (req, cid) => {
    const [c] = await query(
      `select c.id from courses c left join enrollments e on e.cid=c.id and e.uid=$1 where c.id=$2 and c.tenant=$3 and (e.uid is not null or c.owner=$1 or $4)`,
      [
        req.user.id,
        cid,
        req.user.tenant,
        ["administrator", "assessor"].includes(req.user.role),
      ],
    );
    check(c, 403, "Course access required");
  };
  api.get("/author/:cid", async (req, res) => {
    const c = await owner(req, num.parse(req.params.cid));
    res.json({
      id: c.id,
      title: c.title,
      topic: c.topic,
      lessons: c.lessons,
      question: c.question,
      choices: c.choices,
      answer: c.answer,
      task: c.task,
      revision: c.revision,
    });
  });
  api.post("/author/:cid", async (req, res) => {
    const cid = num.parse(req.params.cid),
      v = course.parse(req.body);
    await owner(req, cid);
    await db.tx(async (cl) => {
      const q = async (sql, ...args) => (await cl.query(sql, args)).rows;
      const [c] = await q(
        "select revision from courses where id=$1 for update",
        cid,
      );
      check(c, 404, "Missing course");
      check(
        !(await q("select 1 from enrollments where cid=$1 limit 1", cid))
          .length,
        409,
        "Course is enrolled. Publish a new course to protect existing progress.",
      );
      const rev = c.revision + 1;
      await q(
        "update courses set title=$1,topic=$2,lessons=$3,question=$4,choices=$5,answer=$6,task=$7,revision=$8 where id=$9",
        v.title,
        v.topic,
        v.lessons,
        v.question,
        v.choices,
        v.answer,
        v.task,
        rev,
        cid,
      );
      await q("delete from learning_units where cid=$1", cid);
      await q(
        "insert into learning_units select $1,n,$2,($3::text[])[n] from generate_subscripts($3::text[],1) n",
        cid,
        v.topic,
        v.lessons,
      );
      await q(
        "insert into quiz_versions values($1,$2,$3,$4,$5)",
        cid,
        rev,
        v.question,
        v.choices,
        v.answer,
      );
      await q("update knowledge set revoked=true where cid=$1", cid);
      await q(
        "insert into knowledge(cid,position,tenant,revision,content,source) select $1,n,$2,$3,($4::text[])[n],'lesson '||n from generate_subscripts($4::text[],1) n",
        cid,
        req.user.tenant,
        rev,
        v.lessons,
      );
      await q(
        "insert into course_changes(cid,uid,revision) values($1,$2,$3)",
        cid,
        req.user.id,
        rev,
      );
    });
    res.json({ ok: true });
  });
  api.get("/resources/:cid", async (req, res) => {
    const cid = num.parse(req.params.cid);
    await access(req, cid);
    res.json({
      files: await query(
        "select id,name from files where cid=$1 order by created",
        [cid],
      ),
      video: "/video.mp4",
    });
  });
  api.post("/resources/:cid", async (req, res) => {
    const cid = num.parse(req.params.cid);
    await owner(req, cid);
    const { name, content } = z
      .object({
        name: z.string().regex(/^[a-zA-Z0-9_-]{1,80}\.txt$/),
        content: text,
      })
      .parse(req.body);
    const id = randomUUID();
    await query("insert into files values($1,$2,$3,$4,$5)", [
      id,
      cid,
      req.user.id,
      name,
      Buffer.from(content),
    ]);
    res.json({ id });
  });
  api.get("/file/:id", async (req, res) => {
    const id = z.uuid().parse(req.params.id),
      [f] = await query("select * from files where id=$1", [id]);
    check(f, 404, "Resource unavailable");
    await access(req, f.cid);
    res.attachment(f.name).type("text/plain").send(Buffer.from(f.content));
  });
  api.post("/calendar", async (req, res) => {
    const { cid } = z.object({ cid: num }).parse(req.body);
    await access(req, cid);
    const [c] = await query("select title,deadline from courses where id=$1", [
      cid,
    ]);
    check(c.deadline, 409, "No assessment deadline configured");
    const date =
      new Date(c.deadline).toISOString().replace(/[-:]/g, "").split(".")[0] +
      "Z";
    res.json({
      ics: [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//EduSphere//EN",
        "BEGIN:VEVENT",
        "UID:" + randomUUID() + "@edusphere",
        "DTSTAMP:" +
          new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
          "Z",
        "DTSTART:" + date,
        "SUMMARY:Assessment deadline",
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n"),
    });
  });
  api.get("/deliveries", async (req, res) =>
    res.json(
      await query(
        "select kind,content,delivered from sandbox_delivery where uid=$1 order by delivered desc limit 30",
        [req.user.id],
      ),
    ),
  );
  api.post("/feedback", async (req, res) => {
    const { id, helpful } = z
      .object({ id: z.uuid(), helpful: z.boolean() })
      .parse(req.body);
    const rows = await query(
      "insert into tutor_feedback(id,uid,helpful) select id,uid,$3 from ai_audit where id=$1 and uid=$2 on conflict(id,uid) do update set helpful=excluded.helpful returning id",
      [id, req.user.id, helpful],
    );
    check(rows.length, 404, "Response unavailable");
    res.json({ ok: true });
  });
  api.get("/metrics", async (req, res) => {
    check(req.user.role === "administrator", 403, "Administrator required");
    const [row] = await query(
      "select count(*)::int requests,coalesce(avg(latency_ms),0)::float latency_ms,coalesce(sum(tokens),0)::int tokens,count(*) filter(where mode like '%unavailable%' or mode='abstained')::int fallbacks from ai_audit join users using(uid) where tenant=$1".replace(
        "using(uid)",
        "on users.id=ai_audit.uid",
      ),
      [req.user.tenant],
    );
    res.json({
      ...row,
      queue: await query(
        "select state,count(*)::int count from delivery_jobs join users on users.id=uid where tenant=$1 group by state",
        [req.user.tenant],
      ),
      tool_calls: (
        await query(
          "select count(*)::int count from coach_steps join users on users.id=uid where tenant=$1",
          [req.user.tenant],
        )
      )[0].count,
    });
  });
  api.post("/password", async (req, res) => {
    const { current, next } = z
      .object({
        current: z.string().max(128),
        next: z.string().min(12).max(128),
      })
      .parse(req.body);
    const { digest } = await import("./seed.mjs");
    const { randomBytes, timingSafeEqual } = await import("node:crypto");
    const [u] = await query("select hash from users where id=$1", [
        req.user.id,
      ]),
      [salt, key] = u.hash.split(".");
    check(
      timingSafeEqual(digest(current, salt), Buffer.from(key, "hex")),
      403,
      "Current password incorrect",
    );
    const n = randomBytes(16).toString("hex");
    await db.tx(async (c) => {
      await c.query("update users set hash=$1 where id=$2", [
        n + "." + digest(next, n).toString("hex"),
        req.user.id,
      ]);
      await c.query("delete from sessions where uid=$1", [req.user.id]);
    });
    res
      .clearCookie("edu", {
        sameSite: "strict",
        secure: process.env.SECURE_COOKIE === "true",
      })
      .json({ ok: true });
  });
}
