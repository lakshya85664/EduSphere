import { scryptSync, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
export const digest = (pw, salt) => scryptSync(pw, salt, 64);
export async function seed(db, password) {
  if (!password || password.length < 12)
    throw Error("Set DEMO_PASSWORD (12+ characters)");
  await db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  for (const role of [
    "learner",
    "instructor",
    "author",
    "assessor",
    "administrator",
  ]) {
    const salt = randomBytes(16).toString("hex");
    await db.query(
      "insert into users(name,role,hash) values($1,$1,$2) on conflict do nothing",
      [role, salt + "." + digest(password, salt).toString("hex")],
    );
  }
  for (const row of [
    [
      "Python foundations",
      "Engineering",
      [
        "Variables • Assign a value with =. For example, count = 3 stores an integer.",
        "Lists • Use square brackets to group items. Indexing starts at zero, so items[0] selects the first item.",
      ],
      "What does [4, 7, 9][1] return?",
      ["4", "7", "9"],
      1,
      "Write a Python expression that selects the last item in a list and explain it.",
    ],
    [
      "Visual storytelling",
      "Design",
      [
        "Hierarchy • Contrast in scale or weight helps readers identify the most important information first.",
        "Composition • Group related elements with proximity. Leave more space between unrelated groups.",
      ],
      "What helps group related items?",
      ["Random spacing", "More fonts", "Proximity"],
      2,
      "Describe the visual hierarchy of a landing page.",
    ],
    [
      "Practical SQL",
      "Data science",
      [
        "Selection • SELECT names the columns to retrieve. FROM specifies a table.",
        "Filtering • WHERE limits rows before grouping. HAVING filters groups after aggregation.",
      ],
      "Which clause filters rows before grouping?",
      ["WHERE", "HAVING", "ORDER BY"],
      0,
      "Write a query to find all orders above 500.",
    ],
  ])
    await db.query(
      "insert into courses(owner,title,topic,lessons,question,choices,answer,task) select id,$1,$2,$3,$4,$5,$6,$7 from users where role='instructor' on conflict do nothing",
      row,
    );
}
