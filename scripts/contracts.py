"""Generate checked-in OpenAPI and Postman files from the explicit route contract."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
paths={}
requests=[]
def add(method,path,summary,example=None,auth=True,role="authenticated",body=True,artifact=False):
    route={}
    op={"summary":summary,"description":"Scope: "+role,"security":[{"session":[]}] if auth else [],
        "responses":{str(s):{"description":d} for s,d in [(200,"Success"),(400,"Invalid input"),(401,"Authentication required"),(403,"Scope denied"),(409,"State conflict"),(503,"Service unavailable")]}}
    if method=="post":
        op["parameters"]=[{"name":"X-Edu","in":"header","required":True,"schema":{"type":"string","enum":["1"]}}] if path!="/webhooks/payment" else [{"name":"X-Sandbox-Signature","in":"header","required":True,"schema":{"type":"string"}}]
    for part in path.split("/"):
        if part.startswith("{"):
            op.setdefault("parameters",[]).append({"name":part[1:-1],"in":"path","required":True,"schema":{"type":"string"}})
    if example is not None:
        def schema(x):
            if isinstance(x,bool):return {"type":"boolean"}
            if isinstance(x,int):return {"type":"integer"}
            if isinstance(x,str):return {"type":"string"}
            if isinstance(x,list):return {"type":"array","items":schema(x[0]) if x else {}}
            if isinstance(x,dict):return {"type":"object","properties":{k:schema(v) for k,v in x.items()},"required":list(x)}
            return {}
        op["requestBody"]={"required":True,"content":{"application/json":{"schema":schema(example),"example":example}}}
    paths.setdefault(path,{})[method]=op
    headers=[{"key":"X-Edu","value":"1"}] if method=="post" else []
    req={"method":method.upper(),"header":headers,"url":"{{base}}/api/v1"+path.replace("{cid}","1").replace("{id}","{{id}}").replace("{action}","{{action}}")}
    if example is not None:
        headers.append({"key":"Content-Type","value":"application/json"})
        req["body"]={"mode":"raw","raw":json.dumps(example,indent=2)}
    requests.append({"name":summary,"request":req})
add("get","/health","Database health",auth=False)
add("post","/login","Sign in",{"name":"learner","password":"{{password}}"},False)
add("post","/logout","Revoke session",{})
add("post","/password","Rotate account password",{"current":"{{password}}","next":"{{newPassword}}"})
add("get","/studio","Course catalog and scoped progress")
course={"title":"Demo course","topic":"Engineering","lessons":["Variables • Store values"],"question":"What stores values?","choices":["Variable","Query","None"],"answer":0,"task":"Explain variables"}
add("post","/courses","Publish course",course,role="author/instructor/admin")
add("get","/author/{cid}","Read editable revision",role="owner/admin")
add("post","/author/{cid}","Revise unenrolled course",course,role="owner/admin")
add("post","/courses/{cid}/{action}","Learning action (enroll, complete, attempt, submit, grade)",role="learner or authorized grader")
actions={
"enroll":{"sandbox":False},"complete":{"index":0},"attempt":{"choice":1,"key":"{{requestId}}"},"submit":{"body":"Example response"},"grade":{"uid":1,"accuracy":60,"score":85,"feedback":"Good indexing"}}
# Concrete Postman examples. OpenAPI uses shared dynamic action and oneOf.
op=paths["/courses/{cid}/{action}"]["post"]
op["parameters"][-1]["schema"]={"type":"string","enum":list(actions)}
op["requestBody"]={"required":True,"content":{"application/json":{"schema":{"type":"object"},"examples":{k:{"value":v} for k,v in actions.items()}}}}
for k,v in actions.items():
    requests.append({"name":k,"request":{"method":"POST","url":"{{base}}/api/v1/courses/1/"+k,"header":[{"key":"X-Edu","value":"1"},{"key":"Content-Type","value":"application/json"}],"body":{"mode":"raw","raw":json.dumps(v)}}})
add("post","/policy","Set enrollment conditions",{"cid":2,"prerequisite":1,"deadline":None,"paid":False},role="owner/admin")
add("get","/insights","Scoped analytics")
add("post","/tutor","Ask about unlocked lessons",{"cid":1,"question":"variables"},role="enrolled learner")
add("post","/feedback","Record tutor feedback",{"id":"{{id}}","helpful":True})
add("post","/coach","Propose study plan",{"cid":1})
add("post","/decision","Review proposed plan",{"id":1,"approve":True},role="course owner/assessor/admin")
add("get","/messages","Inbox and coaching queue")
add("get","/resources/{cid}","List course resources")
add("post","/resources/{cid}","Publish text resource",{"name":"guide.txt","content":"Study guide"},role="owner/admin")
add("get","/file/{id}","Download authorized file")
add("post","/calendar","Download deadline event",{"cid":1})
add("get","/deliveries","Own sandbox mailbox")
add("post","/mcp","MCP JSON-RPC tools",{"jsonrpc":"2.0","id":1,"method":"tools/list"})
add("post","/webhooks/payment","Signed mock receipt notification",{"event":"{{id}}","receipt":"{{receipt}}","ts":0},auth=False)
add("get","/metrics","Operational measures",role="administrator")
openapi={"openapi":"3.0.3","info":{"title":"EduSphere API","version":"1.0","description":"Educational deployment. Cookie login; X-Edu header on mutations. Quiz key is optional UUID for request replay; same key with different choice returns 409. Tutor 20 requests/minute and login 30/minute."},"servers":[{"url":"http://localhost:3400/api/v1"}],"paths":paths,"components":{"securitySchemes":{"session":{"type":"apiKey","in":"cookie","name":"edu"}}}}
(ROOT/"docs/openapi.json").write_text(json.dumps(openapi,indent=2))
(ROOT/"docs/postman.json").write_text(json.dumps({"info":{"name":"EduSphere","schema":"https://schema.getpostman.com/json/collection/v2.1.0/collection.json"},"variable":[{"key":"base","value":"http://localhost:3400"},{"key":"password","value":""}],"item":requests},indent=2))
