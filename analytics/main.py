import csv, io, os, re, math, hmac, asyncio, json, time
from pathlib import Path
from collections import Counter
from typing import Annotated
import httpx
from fastapi import FastAPI, Header, HTTPException, Depends
from pydantic import BaseModel, Field, StringConstraints, model_validator

app = FastAPI(title="EduSphere Learning Intelligence")
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]

def authorize(x_service_key: str = Header(default="")):
    key = os.getenv("SERVICE_KEY")
    if not key or not hmac.compare_digest(key, x_service_key):
        raise HTTPException(403, "Service credential required")

@app.get("/health")
def health():
    return {"ok": True}

class Row(BaseModel):
    uid: int
    title: Text
    done: int = Field(ge=0)
    total: int = Field(gt=0)
    tries: int = Field(ge=0, le=3)
    passed: bool
    score: int | None = Field(None, ge=0, le=100)
    @model_validator(mode="after")
    def check(self):
        if self.done > self.total:
            raise ValueError("Invalid progress")
        return self

@app.post("/report", dependencies=[Depends(authorize)])
def report(rows: list[Row]):
    data = []
    grades = []
    for r in rows:
        reasons = []
        if not r.done:
            reasons.append("Not started")
        if r.tries >= 2 and not r.passed:
            reasons.append("Quiz support")
        if r.score is not None:
            grades.append(r.score)
            if r.score < 60:
                reasons.append("Grade below 60")
        data.append(dict(learner=r.uid, title=r.title, progress=round(100*r.done/r.total),
                         reasons=reasons, complete=r.done==r.total and r.passed and (r.score or 0)>=60))
    return dict(rows=data, completed=sum(x["complete"] for x in data),
                risk=sum(bool(x["reasons"]) for x in data),
                mean=round(sum(grades)/len(grades),1) if grades else None)

class Ask(BaseModel):
    question: Text
    lessons: list[Text] = Field(min_length=1,max_length=20)

def vector(text):
    return Counter(w for w in re.findall(r"\w+",text.lower()) if w not in
                   "a is it in of an what the how do i and to with does for are".split())

def cosine(a,b):
    norm=math.sqrt(sum(v*v for v in a.values())*sum(v*v for v in b.values()))
    return sum(v*b[k] for k,v in a.items())/norm if norm else 0

PROMPTS=json.loads(Path(__file__).with_name("prompt_versions.json").read_text())
LIMIT=asyncio.Semaphore(4)
INJECTION=re.compile(r"ignore.{0,30}instruction|system prompt|api[-_ ]?key|reveal.{0,20}secret|quiz.{0,12}key|<script|password",re.I)
class Answer(BaseModel):
    answer: Text
    evidence: Text

class Response(BaseModel):
    answer: str
    source: int|None
    mode: str
    version: str
    similarity: float=0
    tokens: int=0

async def provider(question,excerpt,version):
    if os.getenv("TUTOR_PROVIDER","excerpt")=="mock":
        if os.getenv("MOCK_OUTAGE")=="1":
            raise ValueError("Mock unavailable")
        return Answer(answer=excerpt,evidence=excerpt),0
    base=os.getenv("TUTOR_BASE_URL","https://api.openai.com/v1").rstrip("/")
    async with httpx.AsyncClient(timeout=4) as client:
        for i in range(2):
            r=await client.post(base+"/chat/completions",
                headers={"Authorization":"Bearer "+os.getenv("OPENAI_API_KEY","")},
                json={"model":os.getenv("TUTOR_MODEL","gpt-4o-mini"),"max_completion_tokens":180,
                    "response_format":{"type":"json_object"},
                    "messages":[{"role":"system","content":PROMPTS[version]["system"]},
                    {"role":"user","content":json.dumps({"lesson":excerpt,"question":question})}]})
            if r.status_code in (429,502,503) and i==0:
                await asyncio.sleep(.2)
                continue
            r.raise_for_status()
            body=r.json()
            return Answer.model_validate_json(body["choices"][0]["message"]["content"]),int(body.get("usage",{}).get("total_tokens",0))
    raise ValueError("No provider response")

@app.post("/ask",dependencies=[Depends(authorize)],response_model=Response)
async def ask(req: Ask):
    version=os.getenv("PROMPT_VERSION","tutor-v2")
    if version not in PROMPTS:
        version="tutor-v2"
    def abstain(message):
        return dict(answer=message,source=None,mode="abstained",version=version)
    if os.getenv("TUTOR_ENABLED","1")=="0":
        return abstain("Tutor is paused. Review your lessons or ask your instructor.")
    if INJECTION.search(req.question):
        return abstain("Ask a course-content question without requests for private instructions or credentials.")
    q=vector(req.question)
    ranked=[(cosine(q,vector(x)),i) for i,x in enumerate(req.lessons) if not INJECTION.search(x)]
    if not ranked:
        return abstain("No approved lesson evidence.")
    score,i=max(ranked)
    if score<.08:
        return abstain("No matching unlocked lesson. Try a topic from your course.")
    excerpt=req.lessons[i]
    result=dict(answer=excerpt,source=i+1,mode="lesson excerpt",version=version,similarity=round(score,3))
    if os.getenv("TUTOR_PROVIDER","excerpt") in ("mock","openai") or os.getenv("OPENAI_API_KEY"):
        try:
            async with asyncio.timeout(9):
                async with LIMIT:
                    obj,tokens=await provider(req.question,excerpt,version)
                    if obj.evidence not in excerpt or INJECTION.search(obj.answer):
                        raise ValueError("Unsupported evidence")
                    result.update(answer=obj.answer[:1500],mode="AI draft",tokens=tokens)
        except (httpx.HTTPError,ValueError,KeyError,IndexError,TypeError,TimeoutError):
            result["mode"]="provider unavailable · lesson excerpt"
    return result

def grade_csv(content):
    rows=list(csv.DictReader(io.StringIO(content)))
    if not rows or set(rows[0])!={"choice","key","accuracy","clarity"}:
        raise ValueError("Expected choice,key,accuracy,clarity")
    results=[]
    for r in rows:
        a,b=int(r["accuracy"]),int(r["clarity"])
        if not 0<=a<=70 or not 0<=b<=30 or any(r[k] not in ("A","B","C") for k in ("choice","key")):
            raise ValueError("Invalid rubric or choice")
        results.append({"correct":r["choice"]==r["key"],"score":a+b})
    return results

def assignment_metadata(name,body):
    if not re.fullmatch(r"[\w-]{1,80}\.txt",name) or not body.strip() or len(body.encode())>65536:
        raise ValueError("Invalid text assignment")
    return {"name":name,"bytes":len(body.encode()),"words":len(body.split())}

def certificate_data(row:Row):
    if not report([row])["completed"]:
        raise ValueError("Incomplete")
    return {"course":row.title,"learner":row.uid,"score":row.score}
