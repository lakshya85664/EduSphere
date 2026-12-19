import { z } from "zod";
import { check } from "./extensions.mjs";
export const definitions = [
  {
    name: "read_progress",
    description: "Read own enrolled course lesson progress",
    inputSchema: {
      type: "object",
      properties: { cid: { type: "integer", minimum: 1 } },
      required: ["cid"],
      additionalProperties: false,
    },
  },
  {
    name: "read_assessment",
    description: "Read own course attempt counts and pass state",
    inputSchema: {
      type: "object",
      properties: { cid: { type: "integer", minimum: 1 } },
      required: ["cid"],
      additionalProperties: false,
    },
  },
];
export async function callTool(db, user, name, args) {
  const { cid } = z
    .object({ cid: z.number().int().positive() })
    .strict()
    .parse(args);
  check(user.role === "learner", 403, "Learner tool access required");
  const {
    rows: [r],
  } = await db.query(
    "select done,cardinality(lessons) total from enrollments join courses on cid=id where uid=$1 and cid=$2 and tenant=$3",
    [user.id, cid, user.tenant],
  );
  check(r, 403, "Enroll first");
  if (name === "read_progress")
    return z
      .object({
        done: z.number().int().nonnegative(),
        total: z.number().int().positive(),
      })
      .parse(r);
  check(name === "read_assessment", 400, "Unknown tool");
  const {
    rows: [a],
  } = await db.query(
    "select count(*)::int tries,coalesce(bool_or(passed),false) passed from attempts where uid=$1 and cid=$2",
    [user.id, cid],
  );
  return z
    .object({ tries: z.number().int().min(0).max(3), passed: z.boolean() })
    .parse(a);
}
export function mcp(api, db) {
  api.post("/mcp", async (req, res) => {
    const { id, method, params } = z
      .object({
        jsonrpc: z.literal("2.0"),
        id: z.union([z.number(), z.string()]).optional(),
        method: z.string(),
        params: z.any().optional(),
      })
      .parse(req.body);
    const reply = (result) => res.json({ jsonrpc: "2.0", id, result });
    if (method === "initialize")
      return reply({
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "edusphere", version: "1.0" },
      });
    if (method === "notifications/initialized") return res.sendStatus(202);
    if (method === "tools/list") return reply({ tools: definitions });
    if (method === "tools/call") {
      try {
        const result = await callTool(
          db,
          req.user,
          params?.name,
          params?.arguments,
        );
        return reply({
          content: [{ type: "text", text: JSON.stringify(result) }],
        });
      } catch {
        return reply({
          isError: true,
          content: [{ type: "text", text: "Tool denied or invalid input" }],
        });
      }
    }
    res.json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: "Unknown method" },
    });
  });
}
