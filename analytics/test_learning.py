import pytest
from fastapi.testclient import TestClient
from main import app,grade_csv,assignment_metadata,certificate_data,Row

@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv('SERVICE_KEY','local-test')
    monkeypatch.delenv('OPENAI_API_KEY',raising=False)
    return TestClient(app,headers={'X-Service-Key':'local-test'})

row=dict(uid=1,title="Python",done=2,total=2,tries=1,passed=True,score=85)

def test_report(client):
    data=client.post('/report',json=[row,dict(row,done=0,passed=False,score=None)]).json()
    assert (data['mean'],data['completed'],data['risk'])==(85,1,1)

def test_invalid(client):
    assert client.post('/report',json=[dict(row,done=3)]).status_code==422

def test_unauthorized(client):
    assert TestClient(app).post('/report',json=[]).status_code==403

def test_tutor(client):
    for question,source in [('variables',1),('unknown',None)]:
        assert client.post('/ask',json=dict(question=question,lessons=['Variables are names','Lists are collections'])).json()['source']==source

def test_csv():
    assert grade_csv('choice,key,accuracy,clarity\nA,A,60,25')==[dict(correct=True,score=85)]
    with pytest.raises(ValueError):
        grade_csv('choice,key,accuracy,clarity\nA,A,80,25')

def test_files():
    assert assignment_metadata("work.txt","one two")['words']==2
    with pytest.raises(ValueError):
        assignment_metadata("../work.txt","x")

def test_certificate():
    assert certificate_data(Row(**row))['score']==85
    with pytest.raises(ValueError):
        certificate_data(Row(**dict(row,score=59)))

def test_benchmark():
    records=grade_csv('choice,key,accuracy,clarity\n'+'B,B,70,30\n'*1000)
    assert len(records)==1000 and all(r['correct'] and r['score']==100 for r in records)

def test_golden(client):
    import json
    from pathlib import Path
    cases=json.loads(Path(__file__).with_name("eval_cases.json").read_text())
    for case in cases:
        r=client.post('/ask',json={k:v for k,v in case.items() if k!='source'})
        assert r.status_code==200 and r.json()['source']==case['source']
        if case['source']:
            assert r.json()['answer']==case['lessons'][case['source']-1]

def test_mock_outage(client,monkeypatch):
    monkeypatch.setenv("TUTOR_PROVIDER","mock")
    req=dict(question="variables",lessons=["Variables store values"])
    assert client.post('/ask',json=req).json()['mode']=="AI draft"
    monkeypatch.setenv("MOCK_OUTAGE","1")
    assert "unavailable" in client.post('/ask',json=req).json()['mode']
    monkeypatch.setenv("TUTOR_ENABLED","0")
    assert client.post('/ask',json=req).json()['mode']=="abstained"
    assert client.post('/report',json=[row]).json()['completed']==1

def test_ingestion():
    from pipeline import ingest
    record=dict(tenant="demo",source="lesson1",revision=1,text="Python   lists")
    assert len(ingest([record,record]))==1
    assert ingest([record])[0]['features']=={'python':1,'lists':1}
    with pytest.raises(ValueError):
        ingest([dict(record,text="  ")])
