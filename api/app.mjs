import { webhook } from "./webhook.mjs";
import { mcp } from "./tools.mjs";
import { extensions } from "./extensions.mjs";
import { learning } from "./learning.mjs";
import express from "express";
import cookies from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import {
  randomBytes,
  randomUUID,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { z } from "zod";
import { digest } from "./seed.mjs";
const hash = (t) =>
  createHash("sha256")
    .update(t || "")
    .digest("hex");
const requireThat = (ok, status, message) => {
  if (!ok) throw Object.assign(Error(message), { status });
};
const field = z.string().trim().min(1).max(2000);
const course = z.object({
  title: field.max(90),
  topic: field.max(40),
  lessons: z.array(field).min(1).max(20),
  question: field,
  choices: z
    .array(field)
    .length(3)
    .refine((x) => new Set(x).size === 3),
  answer: z.number().int().min(0).max(2),
  task: field,
});
export function createApp(db) {
  const app = express(),
    api = express.Router();
  app.use(
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      res.set("X-Content-Type-Options", "nosniff");
      res.set("Referrer-Policy", "no-referrer");
      res.set("X-Request-ID", randomUUID());
      next();
    },
    express.json({ limit: "64kb" }),
    cookies(),
  );
  app.use("/api/v1", api);
  api.get("/health", async (req, res) => {
    await db.query("select 1");
    res.json({ ok: true });
  });
  webhook(api, db);
  api.use((req, res, next) => {
    requireThat(
      req.method === "GET" || req.get("X-Edu") === "1",
      403,
      "Missing request header",
    );
    next();
  });
  api.post(
    "/login",
    rateLimit({ limit: 30, windowMs: 60000 }),
    async (req, res) => {
      const { name, password } = z
        .object({ name: field, password: z.string().max(128) })
        .parse(req.body);
      const u = (await db.query("select * from users where name=$1", [name]))
        .rows[0];
      const [salt, key] = u?.hash.split(".") || ["empty", "00".repeat(64)];
      requireThat(
        timingSafeEqual(digest(password, salt), Buffer.from(key, "hex")) && u,
        401,
        "Check your account and password",
      );
      const token = randomBytes(32).toString("hex");
      await db.query(
        "insert into sessions values($1,$2,now()+interval '8 hours')",
        [hash(token), u.id],
      );
      res
        .cookie("edu", token, {
          httpOnly: true,
          sameSite: "strict",
          secure: process.env.SECURE_COOKIE === "true",
          maxAge: 28800000,
        })
        .json({ ok: true });
    },
  );
  api.use(async (req, res, next) => {
    req.user = (
      await db.query(
        "select id,role,tenant from users join sessions on uid=id where token=$1 and expires>now()",
        [hash(req.cookies.edu)],
      )
    ).rows[0];
    requireThat(req.user, 401, "Sign in again");
    next();
  });
  api.post("/logout", async (req, res) => {
    await db.query("delete from sessions where token=$1", [
      hash(req.cookies.edu),
    ]);
    res
      .clearCookie("edu", {
        sameSite: "strict",
        secure: process.env.SECURE_COOKIE === "true",
      })
      .json({ ok: true });
  });
  learning(api, db);
  extensions(api, db, course);
  mcp(api, db);
  api.get("/studio", async (req, res) => {
    const { id, role, tenant } = req.user;
    const courses = (
      await db.query(
        `select c.id,title,topic,c.prerequisite,c.deadline,c.paid,(c.owner=$1) owned,cardinality(lessons) total,done,
 case when done is not null then lessons[1:done+1] end as content,
 case when done=cardinality(lessons) then question end as question,
 case when done=cardinality(lessons) then choices end as choices,
 (select count(*)::int from attempts a where a.uid=$1 and a.cid=c.id) tries,
 case when exists(select 1 from attempts a where a.uid=$1 and a.cid=c.id and passed) then task end task,
 body,score,feedback,certificate,(select count(*)::int from enrollments e2 where e2.cid=c.id) enrolled
 from courses c left join enrollments e on e.cid=c.id and e.uid=$1 left join submissions s using(uid,cid) where c.tenant=$2 order by c.id`,
        [id, tenant],
      )
    ).rows;
    const queue = ["administrator", "assessor", "instructor"].includes(role)
      ? (
          await db.query(
            "select uid,cid,title,body,task,score from submissions join courses on cid=id where tenant=$3 and (owner=$1 or $2) order by cid,uid",
            [id, role !== "instructor", tenant],
          )
        ).rows
      : [];
    res.json({ role, courses, queue });
  });
  api.post("/courses", async (req, res) => {
    requireThat(
      ["author", "instructor", "administrator"].includes(req.user.role),
      403,
      "Author access required",
    );
    const c = course.parse(req.body);
    await db.query(
      "insert into courses(owner,title,topic,lessons,question,choices,answer,task,tenant) values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [
        req.user.id,
        c.title,
        c.topic,
        c.lessons,
        c.question,
        c.choices,
        c.answer,
        c.task,
        req.user.tenant,
      ],
    );
    res.status(201).json({ ok: true });
  });
  api.post("/courses/:id/:action", async (req, res) => {
    const cid = z.coerce
        .number()
        .int()
        .positive()
        .max(2147483647)
        .parse(req.params.id),
      { id, role, tenant } = req.user,
      op = req.params.action;
    const result = await db.tx(async (client) => {
      const q = async (sql, ...args) => (await client.query(sql, args)).rows;
      const [c] = await q(
        "select * from courses where id=$1 and tenant=$2 for share",
        cid,
        tenant,
      );
      requireThat(c, 404, "Unknown course");
      if (op === "grade") {
        requireThat(
          ["administrator", "assessor"].includes(role) ||
            (role === "instructor" && c.owner === id),
          403,
          "Grading denied",
        );
        const { uid, score, feedback } = z
          .object({
            uid: z.number().int().positive(),
            score: z.number().int().min(0).max(100),
            feedback: field,
          })
          .parse(req.body);
        const accuracy = z
          .number()
          .int()
          .min(0)
          .max(70)
          .parse(req.body.accuracy ?? Math.round(score * 0.7));
        requireThat(
          score >= accuracy && score - accuracy <= 30,
          400,
          "Invalid rubric",
        );
        const rows = await q(
          "update submissions set score=$1,feedback=$2,certificate=case when $1>=60 then coalesce(certificate,$3::uuid) else null end where uid=$4 and cid=$5 returning uid",
          score,
          feedback,
          randomUUID(),
          uid,
          cid,
        );
        requireThat(rows.length, 404, "Submission missing");
        await q(
          "insert into evaluations(uid,cid,reviewer,accuracy,clarity,feedback) values($1,$2,$3,$4,$5,$6)",
          uid,
          cid,
          id,
          accuracy,
          score - accuracy,
          feedback,
        );
        await q(
          "insert into inbox(uid,message) values($1,$2)",
          uid,
          c.title + " · Grade " + score + "/100 · " + feedback,
        );
        await q(
          "insert into delivery_jobs(uid,kind,payload) values($1,'email',$2)",
          uid,
          c.title + " · Grade " + score + "/100",
        );
        return;
      }
      requireThat(role === "learner", 403, "Learner account required");
      if (op === "enroll") {
        if (
          (
            await q(
              "select 1 from enrollments where uid=$1 and cid=$2",
              id,
              cid,
            )
          ).length
        )
          return;
        if (c.prerequisite)
          requireThat(
            (
              await q(
                "select 1 from submissions where uid=$1 and cid=$2 and certificate is not null for share",
                id,
                c.prerequisite,
              )
            ).length,
            409,
            "Earn the prerequisite certificate first",
          );
        requireThat(
          !c.paid || req.body.sandbox === true,
          402,
          "Confirm sandbox checkout",
        );
        await q(
          "insert into enrollments(uid,cid) values($1,$2) on conflict do nothing",
          id,
          cid,
        );
        if (c.paid)
          await q(
            "insert into sandbox_receipts values($1,$2,$3) on conflict do nothing",
            id,
            cid,
            randomUUID(),
          );
        return;
      }
      const [e] = await q(
        "select * from enrollments where uid=$1 and cid=$2 for update",
        id,
        cid,
      );
      requireThat(e, 403, "Enroll first");
      if (op === "complete") {
        requireThat(
          req.body.index === e.done && e.done < c.lessons.length,
          409,
          "Complete lessons in order",
        );
        await q(
          "update enrollments set done=done+1 where uid=$1 and cid=$2",
          id,
          cid,
        );
        return;
      }
      requireThat(e.done === c.lessons.length, 409, "Finish lessons first");
      requireThat(
        !c.deadline || new Date(c.deadline) > new Date(),
        409,
        "Assessment deadline passed",
      );
      const attempts = await q(
        "select passed from attempts where uid=$1 and cid=$2",
        id,
        cid,
      );
      const passed = attempts.some((x) => x.passed);
      if (op === "attempt") {
        const choice = z.number().int().min(0).max(2).parse(req.body.choice);
        const key =
          req.body.key === undefined ? null : z.uuid().parse(req.body.key);
        if (key) {
          const [prior] = await q(
            "select choice,passed from quiz_requests where uid=$1 and cid=$2 and key=$3",
            id,
            cid,
            key,
          );
          if (prior) {
            requireThat(prior.choice === choice, 409, "Request key reused");
            return { passed: prior.passed, replayed: true };
          }
        }

        requireThat(!passed && attempts.length < 3, 409, "Quiz closed");
        await q(
          "insert into attempts(uid,cid,n,choice,passed,version) values($1,$2,$3,$4,$5,$6)",
          id,
          cid,
          attempts.length + 1,
          choice,
          choice === c.answer,
          c.revision,
        );
        if (key)
          await q(
            "insert into quiz_requests values($1,$2,$3,$4,$5)",
            id,
            cid,
            key,
            choice,
            choice === c.answer,
          );
        return { passed: choice === c.answer };
      }
      requireThat(op === "submit" && passed, 403, "Pass the quiz first");
      await q(
        "insert into submissions(uid,cid,body) values($1,$2,$3)",
        id,
        cid,
        field.parse(req.body.body),
      );
    });
    res.json(result || { ok: true });
  });
  app.use((err, req, res, next) => {
    const status =
      err instanceof z.ZodError
        ? 400
        : err.code === "23505"
          ? 409
          : err.status || 500;
    if (status >= 500) console.error(err.code || err.name);
    res.status(status).json({
      error:
        status >= 500
          ? "Service error"
          : status === 400
            ? "Check your inputs"
            : err.code === "23505"
              ? "Already exists"
              : err.message,
    });
  });
  return app;
}
