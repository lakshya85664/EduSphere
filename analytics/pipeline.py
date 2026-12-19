"""Deterministic sparse-vector ingestion; input is synthetic, lesson-level text."""
from pydantic import BaseModel, Field
import hashlib
from main import vector
class Lesson(BaseModel):
    tenant:str=Field(min_length=1,max_length=80)
    source:str=Field(min_length=1,max_length=100)
    revision:int=Field(gt=0)
    text:str=Field(min_length=1,max_length=2000)
def ingest(rows):
    seen=set()
    chunks=[]
    for row in rows:
        lesson=Lesson.model_validate(row)
        clean=" ".join(lesson.text.split())
        if not clean:
            raise ValueError("Empty lesson")
        # Keep one chunk per short lesson, stable source-scoped ID.
        key=hashlib.sha256(f"{lesson.tenant}:{lesson.source}:{lesson.revision}:{clean}".encode()).hexdigest()
        if key in seen:continue
        seen.add(key)
        chunks.append(dict(id=key,tenant=lesson.tenant,source=lesson.source,revision=lesson.revision,text=clean,features=dict(vector(clean)),embedding_version="word-count-v1"))
    return chunks
