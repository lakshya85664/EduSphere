import { callTool } from "./tools.mjs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { createClient } from "redis";
import { createHash } from "node:crypto";
const check = (ok, status, message) => {
  if (!ok) throw Object.assign(Error(message), { status });
};
const number = z.number().int().positive();
const cache =
  !process.env.NODE_TEST_CONTEXT && process.env.REDIS_URL
    ? createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true })
    : null;
cache?.on("error", () => {});
cache?.connect().catch(() => {});
async function service(path, body) {
  const key =
    "edu:" + createHash("sha256").update(JSON.stringify(body)).digest("hex");
  if (path === "report" && cache?.isReady) {
    const hit = await cache.get(key).catch(() => null);
    if (hit) return JSON.parse(hit);
  }
  for (let i = 0; i < (path === "report" ? 2 : 1); i++) {
    try {
      const r = await fetch(
        (process.env.ANALYTICS_URL || "http://127.0.0.1:8400") + "/" + path,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Service-Key": process.env.SERVICE_KEY || "",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(path === "report" ? 2500 : 12000),
        },
      );
      if (r.ok) {
        const value = await r.json();
        if (path === "report" && cache?.isReady)
          await cache
            .set(key, JSON.stringify(value), { EX: 60 })
            .catch(() => {});
        return value;
      }
    } catch {}
  }
  check(
    false,
    503,
    "Learning service unavailable. Your course progress is saved.",
  );
}
export function learning(api, db) {
  const q = async (sql, args = []) => (await db.query(sql, args)).rows;
  api.get("/insights", async (req, res) => {
    const { id, role } = req.user;
    const rows = await q(
      `select e.uid,c.title,e.done,cardinality(c.lessons) total,s.score,
(select count(*)::int from attempts a where a.uid=e.uid and a.cid=e.cid) tries,
exists(select 1 from attempts a where a.uid=e.uid and a.cid=e.cid and a.passed) passed
from enrollments e join courses c on c.id=e.cid left join submissions s using(uid,cid)
where c.tenant=$3 and ($1 or c.owner=$2 or e.uid=$2) order by c.id,e.uid`,
      [["administrator", "assessor"].includes(role), id, req.user.tenant],
    );
    res.json(await service("report", rows));
  });
  api.get("/messages", async (req, res) => {
    const { id, role } = req.user;
    res.json({
      inbox: await q(
        "select * from inbox where uid=$1 order by id desc limit 30",
        [id],
      ),
      requests: await q(
        `select h.*,c.title from coaching h join courses c on c.id=h.cid where c.tenant=$3 and (h.uid=$1 or c.owner=$1 or $2) order by h.id desc limit 50`,
        [id, ["administrator", "assessor"].includes(role), req.user.tenant],
      ),
    });
  });
  api.post(
    "/tutor",
    rateLimit({ limit: 20, windowMs: 60000 }),
    async (req, res) => {
      const { cid, question } = z
        .object({ cid: number, question: z.string().trim().min(1).max(500) })
        .parse(req.body);
      const [row] = await q(
        `select array_agg(k.content order by k.position) lessons,array_agg(k.position order by k.position) positions from enrollments e join courses c on e.cid=c.id join knowledge k on k.cid=c.id and k.revision=c.revision and k.tenant=c.tenant where e.uid=$1 and e.cid=$2 and c.tenant=$3 and k.scope='learner' and not k.revoked and k.position<=e.done+1 group by e.uid`,
        [req.user.id, cid, req.user.tenant],
      );
      check(row, 403, "Enroll first");
      const id = randomUUID(),
        start = Date.now();
      let result;
      try {
        result = await service("ask", { question, lessons: row.lessons });
        if (result.source)
          result.source = row.positions[result.source - 1] ?? null;
      } catch {
        result = {
          answer:
            "Tutor unavailable. Review unlocked lessons or request instructor support.",
          mode: "provider unavailable",
          source: null,
          version: "tutor-v2",
        };
      }
      await q(
        "insert into ai_audit(id,uid,cid,mode,latency_ms,tokens,similarity) values($1,$2,$3,$4,$5,$6,$7)",
        [
          id,
          req.user.id,
          cid,
          result.mode,
          Date.now() - start,
          result.tokens || 0,
          result.similarity || 0,
        ],
      );
      res.json({ ...result, id });
    },
  );
  api.post("/coach", async (req, res) => {
    const { cid } = z.object({ cid: number }).parse(req.body);
    const progress = await callTool(db, req.user, "read_progress", { cid });
    const assessment = await callTool(db, req.user, "read_assessment", { cid });
    const message =
      progress.done < progress.total
        ? "Review lesson " + (progress.done + 1) + " and write one example."
        : assessment.passed
          ? "Review your quiz and assignment feedback with your instructor."
          : "Practice the quiz topics and ask your instructor for feedback.";
    await db.tx(async (c) => {
      const added = (
        await c.query(
          "insert into coaching(uid,cid,message) values($1,$2,$3) on conflict do nothing returning id",
          [req.user.id, cid, message],
        )
      ).rows;
      if (added.length)
        for (const [tool, result] of [
          ["read_progress", progress],
          ["read_assessment", assessment],
        ])
          await c.query(
            "insert into coach_steps(cid,uid,tool,result) values($1,$2,$3,$4)",
            [cid, req.user.id, tool, JSON.stringify(result)],
          );
    });
    res.json({ ok: true });
  });
  api.post("/decision", async (req, res) => {
    const { id, approve } = z
      .object({ id: number, approve: z.boolean() })
      .parse(req.body);
    const rows = await q(
      `with decided as (update coaching h set reviewer=$1,state=$2 from courses c where h.cid=c.id and h.id=$3 and h.state='pending' and c.tenant=$5 and (c.owner=$1 or $4) returning h.uid,h.message,c.title)
insert into inbox(uid,message) select uid,title || ' · ' || case when $2='approved' then message else 'Plan declined. Contact your instructor.' end from decided returning id`,
      [
        req.user.id,
        approve ? "approved" : "rejected",
        id,
        ["administrator", "assessor"].includes(req.user.role),
        req.user.tenant,
      ],
    );
    check(rows.length, 409, "Unavailable or already reviewed");
    res.json({ ok: true });
  });
  api.post("/policy", async (req, res) => {
    const { cid, prerequisite, deadline, paid } = z
      .object({
        cid: number,
        prerequisite: number.nullable(),
        deadline: z.string().datetime().nullable(),
        paid: z.boolean(),
      })
      .parse(req.body);
    check(
      !prerequisite || prerequisite < cid,
      400,
      "Choose an earlier course to prevent cycles",
    );
    const rows = await q(
      "update courses set prerequisite=$1,deadline=$2,paid=$3 where id=$4 and tenant=$7 and (owner=$5 or $6) and ($1::int is null or exists(select 1 from courses p where p.id=$1 and p.tenant=$7)) returning id",
      [
        prerequisite,
        deadline,
        paid,
        cid,
        req.user.id,
        req.user.role === "administrator",
        req.user.tenant,
      ],
    );
    check(rows.length, 403, "Course owner required");
    res.json({ ok: true });
  });
}
