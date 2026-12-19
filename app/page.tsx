"use client";
import { useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
  useQuery,
} from "@tanstack/react-query";
import {
  BookOpen,
  Layers,
  ArrowUpRight,
  LogOut,
  Search,
  GraduationCap,
  ArrowRight,
  CheckCircle,
} from "lucide-react";
type Course = {
  paid: boolean;
  deadline: string | null;
  prerequisite: number | null;
  owned: boolean;
  id: number;
  title: string;
  topic: string;
  total: number;
  done: number | null;
  content: string[];
  question: string;
  choices: string[];
  tries: number;
  task: string;
  body: string;
  score: number | null;
  feedback: string;
  certificate: string;
  enrolled: number;
};
type Studio = {
  role: string;
  courses: Course[];
  queue: {
    uid: number;
    cid: number;
    title: string;
    task: string;
    body: string;
    score: number | null;
  }[];
};
async function api(path: string, data?: unknown) {
  const r = await fetch(
    "/api/v1/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Edu": "1" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (!data && r.status === 401) return null;
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Request failed");
  return result;
}
export default function Page() {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <StudioView />
    </QueryClientProvider>
  );
}
function Art({ n = 0 }) {
  return (
    <div aria-hidden className={"art a" + (n % 3)}>
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}
function StudioView() {
  const queryClient = useQueryClient();
  const {
    data: s,
    refetch,
    isLoading,
    error,
  } = useQuery<Studio | null>({
    queryKey: ["studio"],
    queryFn: () => api("studio"),
    retry: false,
    refetchInterval: 15000,
  });
  const [view, go] = useState("Overview"),
    [id, select] = useState(0),
    [search, filter] = useState(""),
    [msg, tell] = useState(""),
    [busy, set] = useState(false);
  function nav(v: string, i = 0) {
    select(i);
    go(v);
    tell("");
    filter("");
  }
  async function send(path: string, data: unknown = {}, after?: () => void) {
    if (busy) return;
    set(true);
    tell("");
    try {
      const r = await api(path, data);
      await refetch();
      after?.();
      tell(
        r.passed === false
          ? "Incorrect. Review your lessons before trying again."
          : r.passed
            ? "Quiz passed. Your assignment is ready."
            : "",
      );
    } catch (e) {
      tell((e as Error).message);
    } finally {
      set(false);
    }
  }
  const brand = (
    <strong>
      <Layers size={30} /> EduSphere
    </strong>
  );
  const notice = <p role="status">{msg || error?.message}</p>;
  if (isLoading) return <main>Loading studio…</main>;
  if (!s)
    return (
      <main className="login">
        <section>
          {brand}
          <h1>Welcome back</h1>
          <p>Sign in to your learning studio.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(
                "login",
                Object.fromEntries(new FormData(e.currentTarget)),
                () => nav("Overview"),
              );
            }}
          >
            <label>
              Account
              <select name="name">
                {[
                  "learner",
                  "instructor",
                  "author",
                  "assessor",
                  "administrator",
                ].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Password
              <input type="password" name="password" required />
            </label>
            <button disabled={busy}>
              Sign in <ArrowRight />
            </button>
            {notice}
          </form>
        </section>
        <aside>
          <Art />
          <h2>
            One lesson
            <br />
            at a time.
          </h2>
        </aside>
      </main>
    );
  const { role, courses, queue } = s,
    learner = role === "learner",
    mine = courses.filter((c) => c.done !== null),
    current = courses.find((c) => c.id === id),
    tabs = [
      "Overview",
      "Insights",
      "Inbox",
      "Catalog",
      "Account",
      ...(role === "administrator" ? ["Operations"] : []),
      ...(learner ? ["My learning"] : []),
      ...(["administrator", "author", "instructor"].includes(role)
        ? ["Create course"]
        : []),
      ...(!learner && role !== "author" ? ["Review work"] : []),
    ];
  const cards = (view === "My learning" ? mine : courses).filter((c) =>
    (c.title + " " + c.topic).toLowerCase().includes(search.toLowerCase()),
  );
  const focus = mine.find((c) => !c.certificate) || courses[0];
  function open(c: Course) {
    nav("Course", c.id);
  }
  function player(c: Course) {
    const act = (op: string, data = {}) =>
      send("courses/" + c.id + "/" + op, data);
    return (
      <section>
        <button className="plain" onClick={() => nav("Catalog")}>
          ← Catalog
        </button>
        <h1>{c.title}</h1>
        <p>
          {c.topic} · {c.total} lessons
        </p>
        {c.prerequisite && (
          <p>
            Prerequisite · {courses.find((x) => x.id === c.prerequisite)?.title}
          </p>
        )}
        {c.deadline && (
          <p>Assessment closes {new Date(c.deadline).toLocaleString()}</p>
        )}
        {(c.owned || role === "administrator") && (
          <article>
            <h3>Enrollment settings</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                send(
                  "policy",
                  {
                    cid: c.id,
                    prerequisite: Number(d.get("pre")) || null,
                    deadline: d.get("due")
                      ? new Date(String(d.get("due")) + "Z").toISOString()
                      : null,
                    paid: d.has("paid"),
                  },
                  () => tell("Settings saved"),
                );
              }}
            >
              <label>
                Prerequisite
                <select name="pre" defaultValue={c.prerequisite ?? 0}>
                  <option value="0">None</option>
                  {courses
                    .filter((x) => x.id < c.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Deadline (UTC)
                <input
                  name="due"
                  type="datetime-local"
                  defaultValue={c.deadline?.slice(0, 16)}
                />
              </label>
              <label>
                <input
                  name="paid"
                  type="checkbox"
                  style={{ width: 20 }}
                  defaultChecked={c.paid}
                />{" "}
                Require sandbox checkout
              </label>
              <button>Save settings</button>
            </form>
          </article>
        )}
        {(c.owned || role === "administrator" || c.done !== null) && (
          <CourseTools
            key={c.id}
            course={c}
            canEdit={c.owned || role === "administrator"}
            refresh={() => {
              refetch();
            }}
          />
        )}
        {c.done !== null && <Tutor key={c.id} cid={c.id} />}
        {c.done === null ? (
          learner ? (
            <button onClick={() => act("enroll", { sandbox: c.paid })}>
              {c.paid ? "Confirm sandbox checkout · no charge" : "Enroll now"}{" "}
              <ArrowRight />
            </button>
          ) : (
            <p>{c.enrolled} learners enrolled</p>
          )
        ) : (
          <>
            {c.content.map((x, i) => (
              <article key={i}>
                <small>
                  Lesson {i + 1} {i < c.done! ? " · Completed" : ""}
                </small>
                <h3>{x.split("•")[0]}</h3>
                <p>{x.includes("•") ? x.split("•").slice(1).join("•") : ""}</p>
                {i === c.done && (
                  <button onClick={() => act("complete", { index: i })}>
                    Mark complete <CheckCircle />
                  </button>
                )}
              </article>
            ))}
            {c.question && !c.task && (
              <article>
                <small>Knowledge check · {3 - c.tries} attempts left</small>
                <h3>{c.question}</h3>
                {c.choices.map((x, choice) => (
                  <button
                    disabled={c.tries >= 3}
                    key={choice}
                    onClick={() =>
                      act("attempt", { choice, key: crypto.randomUUID() })
                    }
                  >
                    {x}
                  </button>
                ))}
              </article>
            )}
            {c.task && (
              <article>
                <small>Assignment · Pass at 60%</small>
                <h3>{c.task}</h3>
                {c.body ? (
                  <>
                    <p>{c.body}</p>
                    <b>
                      {c.score === null
                        ? "Awaiting review"
                        : c.score + "/100 · " + c.feedback}
                    </b>
                  </>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      act("submit", {
                        body: new FormData(e.currentTarget).get("body"),
                      });
                    }}
                  >
                    <textarea
                      aria-label="Assignment response"
                      name="body"
                      required
                    />
                    <button>Submit work</button>
                  </form>
                )}
              </article>
            )}
            {c.certificate && (
              <article className="cert">
                <GraduationCap />
                <h2>Certificate of completion</h2>
                <p>
                  Learner · {c.title} · {c.score}%
                </p>
                {c.certificate}
                <button onClick={() => window.print()}>
                  Print certificate
                </button>
              </article>
            )}
          </>
        )}
      </section>
    );
  }
  return (
    <>
      <header>
        {brand}
        <nav>
          {tabs.map((t) => (
            <button
              className={view === t ? "active" : "plain"}
              key={t}
              onClick={() => nav(t)}
            >
              {t}
            </button>
          ))}
        </nav>
        <button
          className="plain"
          onClick={() =>
            send("logout", {}, () => {
              queryClient.removeQueries({
                predicate: (q) => q.queryKey[0] !== "studio",
              });
              nav("Overview");
            })
          }
        >
          {role} <LogOut size={17} />
        </button>
      </header>
      <main>
        {notice}
        <fieldset disabled={busy}>
          {current ? (
            player(current)
          ) : view === "Account" ? (
            <Settings
              logout={() => {
                queryClient.removeQueries({
                  predicate: (q) => q.queryKey[0] !== "studio",
                });
                refetch();
                nav("Overview");
              }}
            />
          ) : view === "Operations" ? (
            <Operations />
          ) : view === "Insights" || view === "Inbox" ? (
            <Learning key={view} view={view} role={role} />
          ) : view === "Create course" ? (
            <section>
              <h1>Course builder</h1>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = Object.fromEntries(new FormData(e.currentTarget));
                  send(
                    "courses",
                    {
                      ...d,
                      lessons: String(d.lessons).split("\n"),
                      choices: String(d.choices).split("\n"),
                      answer: Number(d.answer) - 1,
                    },
                    () => nav("Catalog"),
                  );
                }}
              >
                {[
                  "title",
                  "topic",
                  "lessons",
                  "question",
                  "choices",
                  "answer",
                  "task",
                ].map((k, i) => (
                  <label key={k}>
                    {
                      [
                        "Course title",
                        "Topic",
                        "Lessons (one per line, title • content)",
                        "Quiz question",
                        "Three options, one per line",
                        "Correct option (1–3)",
                        "Assignment",
                      ][i]
                    }
                    {i === 2 || i === 4 ? (
                      <textarea required name={k} />
                    ) : (
                      <input required name={k} />
                    )}
                  </label>
                ))}
                <button>Publish course</button>
              </form>
            </section>
          ) : view === "Review work" ? (
            <section>
              <h1>Review work</h1>
              {!queue.length && "No submissions yet."}
              {queue.map((q) => (
                <article key={q.uid + "-" + q.cid}>
                  <small>
                    {q.title} · Learner #{q.uid} · {q.score ?? "Ungraded"}
                  </small>
                  <h3>{q.task}</h3>
                  <p>{q.body}</p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const d = new FormData(e.currentTarget);
                      send("courses/" + q.cid + "/grade", {
                        uid: q.uid,
                        accuracy: Number(d.get("accuracy")),
                        score:
                          Number(d.get("accuracy")) + Number(d.get("clarity")),
                        feedback: d.get("feedback"),
                      });
                    }}
                  >
                    <label>
                      Accuracy (0–70)
                      <input
                        type="number"
                        name="accuracy"
                        min="0"
                        max="70"
                        required
                      />
                    </label>
                    <label>
                      Clarity (0–30)
                      <input
                        type="number"
                        name="clarity"
                        min="0"
                        max="30"
                        required
                      />
                    </label>
                    <label>
                      Feedback
                      <input name="feedback" required />
                    </label>
                    <button>Save grade</button>
                  </form>
                </article>
              ))}
            </section>
          ) : (
            <>
              {view === "Overview" && (
                <div className="hero">
                  <div>
                    <small>
                      <BookOpen size={17} />
                      {learner
                        ? mine.length
                          ? "Continue learning"
                          : "Start learning"
                        : "Teaching studio"}
                    </small>
                    <h1>{learner ? focus.title : "Course overview"}</h1>
                    <p>
                      {learner
                        ? focus.topic +
                          " · " +
                          (focus.done || 0) +
                          " of " +
                          focus.total +
                          " lessons complete"
                        : courses.length +
                          " courses · " +
                          courses.reduce((n, c) => n + c.enrolled, 0) +
                          " enrollments · " +
                          queue.filter((q) => q.score === null).length +
                          " pending reviews"}
                    </p>
                    <button
                      onClick={() =>
                        learner ? open(focus) : nav(tabs.at(-1)!)
                      }
                    >
                      {learner
                        ? mine.length
                          ? "Continue"
                          : "Explore course"
                        : tabs.at(-1)}{" "}
                      <ArrowRight size={19} />
                    </button>
                  </div>
                  <Art n={focus.id - 1} />
                </div>
              )}
              <div className="row">
                <h2>{view === "Overview" ? "Course catalog" : view}</h2>
                <label className="search">
                  <Search size={18} />
                  <input
                    type="search"
                    placeholder="Search courses"
                    value={search}
                    onChange={(e) => filter(e.target.value)}
                  />
                </label>
              </div>
              <div className="gridbox">
                {cards.map((c) => (
                  <button className="card" key={c.id} onClick={() => open(c)}>
                    <Art n={c.id - 1} />
                    <span>
                      <small>
                        {c.topic}
                        <ArrowUpRight size={19} />
                      </small>
                      <h3>{c.title}</h3>
                      {learner
                        ? c.certificate
                          ? "Certified"
                          : c.done === null
                            ? c.total + " lessons"
                            : c.done + " / " + c.total + " lessons complete"
                        : c.enrolled + " enrollments"}
                      {c.done !== null && (
                        <progress value={c.done} max={c.total} />
                      )}
                    </span>
                  </button>
                ))}
              </div>
              {!cards.length && (
                <p>
                  {search
                    ? "No matching courses."
                    : "Enroll from the catalog to start learning."}
                </p>
              )}
            </>
          )}
        </fieldset>
      </main>
    </>
  );
}
function Learning({ role, view }: { role: string; view: string }) {
  const messages = view === "Inbox";
  const { data, error, refetch } = useQuery({
    queryKey: [view, role],
    queryFn: () => api(messages ? "messages" : "insights"),
    refetchInterval: 15000,
  });
  const { data: deliveries } = useQuery({
    queryKey: ["deliveries", role],
    queryFn: () => api("deliveries"),
    enabled: messages,
    refetchInterval: 15000,
  });
  const [status, set] = useState("");
  if (error) return <p role="status">{error.message}</p>;
  if (!data) return <p>Loading…</p>;
  async function decide(id: number, approve: boolean) {
    try {
      await api("decision", { id, approve });
      await refetch();
      set("Decision saved");
    } catch (e) {
      set((e as Error).message);
    }
  }
  if (messages)
    return (
      <section>
        <h1>Inbox</h1>
        {deliveries?.length > 0 && (
          <article>
            <h3>Sandbox email deliveries</h3>
            {deliveries.map(
              (
                d: { kind: string; content: string; delivered: string },
                i: number,
              ) => (
                <p key={i}>{d.content}</p>
              ),
            )}
          </article>
        )}
        <p role="status">{status}</p>
        {!data.requests.length && !data.inbox.length && <p>No new messages.</p>}
        {data.requests.map(
          (r: {
            id: number;
            title: string;
            state: string;
            message: string;
            uid: number;
          }) => (
            <article key={r.id}>
              <small>
                {r.state} · Learner #{r.uid}
              </small>
              <h3>{r.title}</h3>
              <p>{r.message}</p>
              {r.state === "pending" && role !== "learner" && (
                <div className="flex gap-2">
                  <button onClick={() => decide(r.id, true)}>Approve</button>
                  <button onClick={() => decide(r.id, false)}>Decline</button>
                </div>
              )}
            </article>
          ),
        )}
        {data.inbox.map((r: { id: number; message: string }) => (
          <article key={r.id}>{r.message}</article>
        ))}
      </section>
    );
  return (
    <>
      <h1>Learning insights</h1>
      <p>
        Each row represents one course enrollment. Risk flags indicate where a
        check-in may help.
      </p>
      <div className="gridbox">
        {[
          ["Completed", data.completed],
          ["At risk", data.risk],
          ["Average grade", data.mean ?? "—"],
        ].map(([k, v]) => (
          <article key={k}>
            <small>{k}</small>
            <h2>{v}</h2>
          </article>
        ))}
      </div>
      {data.rows.map(
        (r: {
          title: string;
          learner: number;
          progress: number;
          reasons: string[];
          complete: boolean;
        }) => (
          <article key={r.title + r.learner}>
            <small>
              Learner #{r.learner} · {r.progress}% of lessons
            </small>
            <h3>{r.title}</h3>
            <progress max={100} value={r.progress} />
            {r.reasons.join(" · ") ||
              (r.complete ? "Certified" : "In progress")}
          </article>
        ),
      )}
    </>
  );
}
function Tutor({ cid }: { cid: number }) {
  const [answer, set] = useState(""),
    [responseId, setResponseId] = useState(""),
    [feedbackStatus, setFeedbackStatus] = useState(""),
    [busy, wait] = useState(false);
  async function run(question?: string) {
    wait(true);
    setResponseId("");
    setFeedbackStatus("");
    try {
      if (question) {
        const r = await api("tutor", { cid, question });
        setResponseId(r.id || "");
        set(
          r.mode + (r.source ? " · Lesson " + r.source : "") + " — " + r.answer,
        );
      } else {
        await api("coach", { cid });
        set("Your study plan is awaiting review in Inbox.");
      }
    } catch (e) {
      set((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <small>Study tools</small>
      <h3>Ask about an unlocked lesson</h3>
      <p>
        Check the source before relying on an AI answer. Leave out personal
        information.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(String(new FormData(e.currentTarget).get("question")));
        }}
      >
        <input
          name="question"
          aria-label="Lesson question"
          required
          pattern=".*\S.*"
          maxLength={500}
          placeholder="What are variables?"
        />
        <button disabled={busy}>Ask tutor</button>
      </form>
      <button disabled={busy} onClick={() => run()}>
        Request study plan
      </button>
      <div aria-live="polite" className="mt-4">
        {busy ? "Working…" : answer}
        {responseId && !busy && (
          <div className="flex flex-wrap gap-2">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                onClick={async () => {
                  try {
                    await api("feedback", { id: responseId, helpful: v });
                    setFeedbackStatus("Feedback saved");
                  } catch (e) {
                    setFeedbackStatus((e as Error).message);
                  }
                }}
              >
                {v ? "Helpful" : "Needs improvement"}
              </button>
            ))}
            <span>{feedbackStatus}</span>
          </div>
        )}
      </div>
    </article>
  );
}
function CourseTools({
  course,
  canEdit,
  refresh,
}: {
  course: Course;
  canEdit: boolean;
  refresh: () => void;
}) {
  const [status, set] = useState(""),
    [editing, edit] = useState(false);
  const { data, refetch } = useQuery({
    queryKey: ["resources", course.id],
    queryFn: () => api("resources/" + course.id),
  });
  const [draft, change] = useState<any>(null);
  async function run(path: string, body: unknown) {
    try {
      const r = await api(path, body);
      set("Saved");
      await refetch();
      refresh();
      return r;
    } catch (e) {
      set((e as Error).message);
    }
  }
  return (
    <article>
      <small>Course resources</small>
      {data && (
        <>
          <video
            controls
            preload="none"
            style={{ width: "100%", borderRadius: 12 }}
            src={data.video}
          />
          <p className="block">Demo study guide video</p>
          {data.files.map((f: { id: string; name: string }) => (
            <p key={f.id}>
              <a className="underline" href={"/api/v1/file/" + f.id}>
                {f.name}
              </a>
            </p>
          ))}
        </>
      )}
      {course.deadline && (
        <button
          onClick={async () => {
            const r = await run("calendar", { cid: course.id });
            if (r) {
              const url = URL.createObjectURL(
                new Blob([r.ics], { type: "text/calendar" }),
              );
              const a = document.createElement("a");
              a.href = url;
              a.download = "assessment.ics";
              a.click();
              URL.revokeObjectURL(url);
            }
          }}
        >
          Download calendar event
        </button>
      )}
      {canEdit && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                "resources/" + course.id,
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            <label>
              Resource filename (.txt)
              <input name="name" placeholder="study-guide.txt" required />
            </label>
            <label>
              Text resource
              <textarea name="content" required maxLength={2000} />
            </label>
            <button>Publish resource</button>
          </form>
          <button
            onClick={async () => {
              try {
                change(await api("author/" + course.id));
                edit(true);
              } catch (e) {
                set((e as Error).message);
              }
            }}
          >
            Edit course
          </button>
          {editing && draft && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const d = Object.fromEntries(new FormData(e.currentTarget));
                const r = await run("author/" + course.id, {
                  ...d,
                  lessons: String(d.lessons).split("\n"),
                  choices: String(d.choices).split("\n"),
                  answer: Number(d.answer) - 1,
                });
                if (r) edit(false);
              }}
            >
              <p>
                Revision {draft.revision}. Enrolled courses are protected from
                edits; publish a new course when needed.
              </p>
              {[
                "title",
                "topic",
                "lessons",
                "question",
                "choices",
                "answer",
                "task",
              ].map((k) => (
                <label key={k}>
                  {k}
                  {["lessons", "choices"].includes(k) ? (
                    <textarea
                      name={k}
                      defaultValue={draft[k].join("\n")}
                      required
                    />
                  ) : (
                    <input
                      name={k}
                      defaultValue={k === "answer" ? draft[k] + 1 : draft[k]}
                      required
                    />
                  )}
                </label>
              ))}
              <button>Save revision</button>
              <button type="button" onClick={() => edit(false)}>
                Cancel
              </button>
            </form>
          )}
        </>
      )}
      <p role="status">{status}</p>
    </article>
  );
}
function Settings({ logout }: { logout: () => void }) {
  const [status, set] = useState("");
  return (
    <section>
      <h1>Account settings</h1>
      <p>
        Change your account password. Existing sessions for this account will
        expire.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api(
              "password",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
            logout();
          } catch (e) {
            set((e as Error).message);
          }
        }}
      >
        <label>
          Current password
          <input name="current" type="password" required />
        </label>
        <label>
          New password
          <input name="next" type="password" minLength={12} required />
        </label>
        <button>Change password</button>
        <p role="status">{status}</p>
      </form>
    </section>
  );
}
function Operations() {
  const { data, error } = useQuery({
    queryKey: ["operations"],
    queryFn: () => api("metrics"),
    refetchInterval: 10000,
  });
  return (
    <section>
      <h1>Operations</h1>
      {error && <p>{error.message}</p>}
      {data && (
        <>
          <div className="gridbox metrics">
            {[
              "requests",
              "latency_ms",
              "tokens",
              "fallbacks",
              "tool_calls",
            ].map((k) => (
              <article key={k}>
                <small>{k.replaceAll("_", " ")}</small>
                <h2>{Math.round(data[k])}</h2>
              </article>
            ))}
          </div>
          <h3>Delivery queue</h3>
          {data.queue.map((q: { state: string; count: number }) => (
            <p key={q.state}>
              {q.state}: {q.count}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
