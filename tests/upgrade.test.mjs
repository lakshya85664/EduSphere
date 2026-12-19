import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { seed } from "../api/seed.mjs";
import test from "node:test";
import assert from "node:assert/strict";
test("two upgrades preserve a Batch 01 enrollment and attempts", async () => {
  const db = new PGlite();
  const initial = readFileSync(
    new URL("../api/schema.sql", import.meta.url),
    "utf8",
  ).split("ALTER TABLE courses")[0];
  await db.exec(initial);
  await db.exec(`insert into users(name,role,hash) values('learner','learner','old'),('instructor','instructor','old');
 insert into courses(owner,title,topic,lessons,question,choices,answer,task) values(2,'Existing','topic',ARRAY['one'],'Q',ARRAY['A','B','C'],1,'task');
 insert into enrollments values(1,1,1);
 insert into attempts values(1,1,1,1,true);`);
  for (let i = 0; i < 2; i++) await seed(db, "testing-only-123");
  const r = await db.query(
    "select done,passed,version,hash from enrollments join attempts using(uid,cid) join users on uid=id",
  );
  assert.deepEqual(r.rows, [
    { done: 1, passed: true, version: 1, hash: "old" },
  ]);
  await db.close();
});
test('Batch 02 migration preserves existing approved plan and quiz history',async()=>{
 const db=new PGlite()
 await db.exec(readFileSync(new URL('./fixtures/batch02.sql',import.meta.url),'utf8'))
 await db.exec(`insert into users(name,role,hash) values('learner','learner','old'),('instructor','instructor','old');
 insert into courses(owner,title,topic,lessons,question,choices,answer,task) values(2,'Existing','topic',ARRAY['one'],'Q',ARRAY['A','B','C'],1,'task');
 insert into enrollments values(1,1,1);
 insert into attempts(uid,cid,n,choice,passed) values(1,1,1,1,true);
 insert into coaching(uid,cid,state,message) values(1,1,'approved','Keep studying');`)
 await seed(db,'testing-only-123')
 const result=await db.query('select state,message from coaching where uid=1 and cid=1')
 assert.deepEqual(result.rows,[{state:'approved',message:'Keep studying'}])
 const {rows:[row]}=await db.query('select count(*)::int n from knowledge where cid=1')
 assert.equal(row.n,1)
 await db.close()
})
