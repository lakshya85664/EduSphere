"""Health check public HTTPS with default certificate verification."""
import sys, urllib.request, json
from urllib.parse import urlparse
url=sys.argv[1].rstrip("/")
assert urlparse(url).scheme=="https","HTTPS required"
req=urllib.request.Request(url+"/api/v1/health",headers={"ngrok-skip-browser-warning":"true"})
with urllib.request.urlopen(req,timeout=15) as res:
    assert urlparse(res.geturl()).scheme=="https" and json.load(res)=={"ok":True}
print("HTTPS PASS",url)
