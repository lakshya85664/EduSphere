import { z } from "zod";
import { createHmac, timingSafeEqual } from "node:crypto";
import { check } from "./extensions.mjs";
export function webhook(api, db) {
  api.post("/webhooks/payment", async (req, res) => {
    const secret = process.env.SERVICE_KEY;
    check(secret, 503, "Sandbox unavailable");
    const signature = req.get("X-Sandbox-Signature") || "";
    const { event, receipt, ts } = z
      .object({ event: z.uuid(), receipt: z.uuid(), ts: z.number().int() })
      .strict()
      .parse(req.body);
    check(
      Math.abs(Math.floor(Date.now() / 1000) - ts) <= 300,
      403,
      "Expired event",
    );
    const expected = createHmac("sha256", secret)
      .update(event + "|" + receipt + "|" + ts)
      .digest();
    check(
      /^[a-f0-9]{64}$/.test(signature) &&
        timingSafeEqual(expected, Buffer.from(signature, "hex")),
      403,
      "Invalid signature",
    );
    const { rows } = await db.query(
      "select 1 from sandbox_receipts where receipt=$1",
      [receipt],
    );
    check(rows.length, 404, "Unknown sandbox receipt");
    const result = await db.query(
      "insert into payment_events(event_id,receipt) values($1,$2) on conflict do nothing returning event_id",
      [event, receipt],
    );
    if (!result.rows.length) {
      const {
        rows: [old],
      } = await db.query(
        "select receipt from payment_events where event_id=$1",
        [event],
      );
      check(old.receipt === receipt, 409, "Event conflict");
    }
    res.json({ ok: true, replayed: !result.rows.length });
  });
}
