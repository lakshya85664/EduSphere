"""Explicitly run once before publicly exposing the synthetic demo. Rotates demo account passwords."""
import json, urllib.request, http.cookiejar, secrets
from pathlib import Path
import getpass
root=Path(__file__).resolve().parents[1]
save=root/"backups"/"public-demo-credentials.json"
save.parent.mkdir(exist_ok=True)
if save.exists():
    raise SystemExit("Credentials file already exists. Use it or rotate accounts manually.")
current=getpass.getpass("Current shared DEMO_PASSWORD: ")
roles=["learner","instructor","author","assessor","administrator"]
results={}
for role in roles:
    jar=http.cookiejar.CookieJar()
    opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    def post(path,data):
        req=urllib.request.Request("http://localhost:3400/api/v1/"+path,data=json.dumps(data).encode(),headers={"Content-Type":"application/json","X-Edu":"1"})
        with opener.open(req,timeout=10) as r:return json.load(r)
    password=secrets.token_urlsafe(24)
    post("login",{"name":role,"password":current})
    post("password",{"current":current,"next":password})
    results[role]=password
    # Save each success immediately so interruptions do not lose credentials.
    save.write_text(json.dumps(results,indent=2))
print("Credentials saved privately in backups/public-demo-credentials.json. Do not commit or share administrator credentials.")
