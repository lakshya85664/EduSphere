CREATE TABLE IF NOT EXISTS users(id serial primary key, name text unique not null, role text not null check(role in ('learner','instructor','author','assessor','administrator')), hash text not null);
CREATE TABLE IF NOT EXISTS sessions(token text primary key, uid int references users, expires timestamptz not null);
CREATE TABLE IF NOT EXISTS courses(id serial primary key, owner int references users not null,title text unique not null,topic text not null,lessons text[] not null check(cardinality(lessons) between 1 and 20),question text not null,choices text[] not null check(cardinality(choices)=3),answer int not null check(answer between 0 and 2),task text not null);
CREATE TABLE IF NOT EXISTS enrollments(uid int references users,cid int references courses,done int default 0 check(done>=0), primary key(uid,cid));
CREATE TABLE IF NOT EXISTS attempts(uid int,cid int,n int check(n between 1 and 3),choice int not null,passed boolean not null,primary key(uid,cid,n),foreign key(uid,cid) references enrollments);
CREATE TABLE IF NOT EXISTS submissions(uid int,cid int,body text not null,score int check(score between 0 and 100),feedback text,certificate uuid unique,primary key(uid,cid),foreign key(uid,cid) references enrollments);
CREATE INDEX IF NOT EXISTS course_roster ON enrollments(cid);

ALTER TABLE courses ADD COLUMN IF NOT EXISTS prerequisite int REFERENCES courses;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS deadline timestamptz;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS paid boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS learning_units(cid int references courses, position int,topic text not null,content text not null,primary key(cid,position));
CREATE TABLE IF NOT EXISTS quiz_versions(cid int references courses,version int,question text,choices text[],answer int,primary key(cid,version));
INSERT INTO learning_units SELECT id,n,topic,lessons[n] FROM courses CROSS JOIN LATERAL generate_subscripts(lessons,1) n ON CONFLICT DO NOTHING;
INSERT INTO quiz_versions SELECT id,1,question,choices,answer FROM courses ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION snapshot_course() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO learning_units SELECT NEW.id,n,NEW.topic,NEW.lessons[n] FROM generate_subscripts(NEW.lessons,1) n;
 INSERT INTO quiz_versions VALUES(NEW.id,1,NEW.question,NEW.choices,NEW.answer);
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS snapshot_new ON courses;
CREATE TRIGGER snapshot_new AFTER INSERT ON courses FOR EACH ROW EXECUTE FUNCTION snapshot_course();
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS version int NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS evaluations(id serial primary key,uid int,cid int,reviewer int references users,accuracy int check(accuracy between 0 and 70),clarity int check(clarity between 0 and 30),feedback text,created timestamptz default now(),foreign key(uid,cid) references submissions);
CREATE TABLE IF NOT EXISTS coaching(id serial primary key,uid int,cid int,state text default 'pending' check(state in ('pending','approved','rejected')),message text,reviewer int references users,created timestamptz default now(),foreign key(uid,cid) references enrollments);
CREATE UNIQUE INDEX IF NOT EXISTS pending_help ON coaching(uid,cid) WHERE state='pending';
CREATE TABLE IF NOT EXISTS inbox(id serial primary key,uid int references users,message text,created timestamptz default now());
CREATE TABLE IF NOT EXISTS sandbox_receipts(uid int,cid int,receipt uuid unique,primary key(uid,cid),foreign key(uid,cid) references enrollments);
