import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app, db } from "./local.mjs";
const l = request.agent(app),
  a = request.agent(app);
const post = (u, path, data = {}) =>
  u
    .post("/api/v1/" + path)
    .set("X-Edu", "1")
    .send(data);
const act = (path, data) => post(l, "courses/1/" + path, data);
const studio = async () =>
  (await l.get("/api/v1/studio").expect(200)).body.courses[0];
test("anonymous denied", async () => {
  await l.get("/api/v1/studio").expect(401);
});
test("enrollment and sequential access", async () => {
  await post(l, "login", {
    name: "learner",
    password: "testing-only-123",
  }).expect(200);
  assert.equal((await studio()).content, null);
  await act("complete", { index: 0 }).expect(403);
  await act("enroll").expect(200);
  await act("complete", { index: 1 }).expect(409);
  await act("attempt", { choice: 1 }).expect(409);
  for (let index of [0, 1]) await act("complete", { index }).expect(200);
});
test("quiz validation and pass gate", async () => {
  await act("attempt", { choice: 7 }).expect(400);
  await act("attempt", { choice: 0 }).expect(200);
  await act("submit", { body: "test" }).expect(403);
  await act("attempt", { choice: 1 }).expect(200);
  await act("attempt", { choice: 1 }).expect(409);
  await act("submit", { body: "items[-1]" }).expect(200);
  await act("submit", { body: "again" }).expect(409);
});
test("grade and revoke certificate", async () => {
  const data = { uid: 1, score: 90, feedback: "Good" };
  await act("grade", data).expect(403);
  await post(a, "login", {
    name: "assessor",
    password: "testing-only-123",
  }).expect(200);
  await post(a, "courses/1/grade", data).expect(200);
  assert.ok((await studio()).certificate);
  await post(a, "courses/1/grade", { ...data, score: 50 }).expect(200);
  assert.equal((await studio()).certificate, null);
});
test("human approval and replay protection", async () => {
  await post(l, "coach", { cid: 1 }).expect(200);
  await post(l, "coach", { cid: 1 }).expect(200);
  const pending = (await a.get("/api/v1/messages").expect(200)).body.requests;
  assert.equal(pending.length, 1);
  const d = { id: pending[0].id, approve: true };
  await post(l, "decision", d).expect(409);
  await post(a, "decision", d).expect(200);
  await post(a, "decision", d).expect(409);
  assert.match(
    (await l.get("/api/v1/messages")).body.inbox[0].message,
    /feedback/,
  );
});
test("ownership, prerequisites, sandbox and deadline", async () => {
  const owner = request.agent(app);
  await post(owner, "login", {
    name: "instructor",
    password: "testing-only-123",
  }).expect(200);
  const policy = {
    cid: 2,
    prerequisite: 1,
    paid: true,
    deadline: "2020-01-01T00:00:00.000Z",
  };
  await post(l, "policy", policy).expect(403);
  await post(owner, "policy", policy).expect(200);
  await post(l, "courses/2/enroll", { sandbox: true }).expect(409);
  await post(owner, "policy", { ...policy, prerequisite: null }).expect(200);
  await post(l, "courses/2/enroll").expect(402);
  await post(l, "courses/2/enroll", { sandbox: true }).expect(200);
  for (let index of [0, 1])
    await post(l, "courses/2/complete", { index }).expect(200);
  await post(l, "courses/2/attempt", { choice: 2 }).expect(409);
});
test("tutor rejects other courses", async () => {
  await post(l, "tutor", { cid: 3, question: "SQL" }).expect(403);
});
test("MCP constrained tools and tenant guard", async () => {
  const call = (name, cid) =>
    post(l, "mcp", {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: { cid } },
    });
  let r = await call("read_progress", 1).expect(200);
  assert.deepEqual(JSON.parse(r.body.result.content[0].text), {
    done: 2,
    total: 2,
  });
  r = await call("shell", 1).expect(200);
  assert.ok(r.body.result.isError);
  r = await call("read_progress", 3).expect(200);
  assert.ok(r.body.result.isError);
  await db.query("update courses set tenant='other' where id=1");
  assert.equal((await call("read_progress", 1)).body.result.isError, true);
  await post(l, "tutor", { cid: 1, question: "Variables" }).expect(403);
  assert.equal(
    (await l.get("/api/v1/studio")).body.courses.some((x) => x.id === 1),
    false,
  );
  await db.query("update courses set tenant='demo' where id=1");
});
test("revision, resource authorization, and job creation", async () => {
  const owner = request.agent(app);
  await post(owner, "login", {
    name: "instructor",
    password: "testing-only-123",
  }).expect(200);
  const draft = (await owner.get("/api/v1/author/3").expect(200)).body;
  const revised = { ...draft, title: "Practical SQL v2" };
  await post(l, "author/3", revised).expect(403);
  await post(owner, "author/3", revised).expect(200);
  assert.equal(
    (await db.query("select count(*)::int n from quiz_versions where cid=3"))
      .rows[0].n,
    2,
  );
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from knowledge where cid=3 and revoked",
      )
    ).rows[0].n,
    2,
  );
  const file = (
    await post(owner, "resources/3", {
      name: "guide.txt",
      content: "Safe resource",
    }).expect(200)
  ).body.id;
  await l.get("/api/v1/file/" + file).expect(403);
  await owner.get("/api/v1/file/" + file).expect(200);
  assert.ok(
    (await db.query("select count(*)::int n from delivery_jobs")).rows[0].n >=
      1,
  );
});
test("idempotent attempts and closure after limit", async () => {
  await post(l, "courses/3/enroll").expect(200);
  for (let index of [0, 1])
    await post(l, "courses/3/complete", { index }).expect(200);
  const key = "11111111-1111-4111-8111-111111111111";
  const data = { choice: 1, key };
  await post(l, "courses/3/attempt", data).expect(200);
  assert.equal(
    (await post(l, "courses/3/attempt", data).expect(200)).body.replayed,
    true,
  );
  await post(l, "courses/3/attempt", { choice: 2, key }).expect(409);
  for (let i = 0; i < 2; i++)
    await post(l, "courses/3/attempt", { choice: 1 }).expect(200);
  await post(l, "courses/3/attempt", { choice: 0 }).expect(409);
});
test("delivery drains once and operations is admin-only", async () => {
  const { deliverOne } = await import("../api/deliver.mjs");
  while (await db.tx(deliverOne)) {}
  assert.equal(await db.tx(deliverOne), false);
  const deliveries = (
    await db.query("select count(*)::int n from sandbox_delivery")
  ).rows[0].n;
  assert.ok(deliveries >= 2);
  await l.get("/api/v1/metrics").expect(403);
  const admin = request.agent(app);
  await post(admin, "login", {
    name: "administrator",
    password: "testing-only-123",
  }).expect(200);
  const data = (await admin.get("/api/v1/metrics").expect(200)).body;
  assert.ok(data.tool_calls >= 2);
  await db.query(
    "insert into delivery_jobs(uid,kind,payload) values(1,'email',repeat('x',3001))",
  );
  await db.tx(deliverOne);
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from delivery_jobs where state='failed'",
      )
    ).rows[0].n,
    1,
  );
});
test("signed sandbox event and replay", async () => {
  const { createHmac, randomUUID } = await import("node:crypto");
  process.env.SERVICE_KEY = "test-only";
  const {
    rows: [{ receipt }],
  } = await db.query("select receipt from sandbox_receipts limit 1");
  const event = randomUUID(),
    ts = Math.floor(Date.now() / 1000);
  const send = (s) =>
    request(app)
      .post("/api/v1/webhooks/payment")
      .set("X-Sandbox-Signature", s)
      .send({ event, receipt, ts });
  await send("00".repeat(32)).expect(403);
  const key = createHmac("sha256", "test-only")
    .update(event + "|" + receipt + "|" + ts)
    .digest("hex");
  assert.equal((await send(key).expect(200)).body.replayed, false);
  assert.equal((await send(key).expect(200)).body.replayed, true);
  delete process.env.SERVICE_KEY;
});
