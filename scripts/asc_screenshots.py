"""Replace an App Store screenshot set.

App Store Connect uploads are three steps per image: reserve the asset and get
back one or more upload operations, PUT the exact byte ranges they name, then
PATCH the asset as uploaded with its MD5. asc.py only speaks JSON, so the byte
PUTs live here.

Usage:
    python3 scripts/asc_screenshots.py list   <setId>
    python3 scripts/asc_screenshots.py replace <setId> <dir-of-pngs>

`replace` deletes every screenshot already in the set before uploading, because
a display type holds at most ten and a replacement set would otherwise overflow.
Files upload in sorted filename order, which is the order Apple displays them.
"""
import hashlib, json, os, sys, urllib.request
from asc import req, token, BASE

def _put(url, method, headers, chunk):
    r = urllib.request.Request(url, data=chunk, method=method)
    for h in headers:
        r.add_header(h["name"], h["value"])
    with urllib.request.urlopen(r, timeout=300) as resp:
        return resp.status

def listing(set_id):
    d = req("GET", f"/v1/appScreenshotSets/{set_id}/appScreenshots").get("data", [])
    for i, s in enumerate(d, 1):
        a = s["attributes"]
        state = (a.get("assetDeliveryState") or {}).get("state")
        print(f"  {i}. {a.get('fileName'):<22} {state:<10} {s['id']}")
    return d

def upload_one(set_id, path):
    name = os.path.basename(path)
    blob = open(path, "rb").read()
    made = req("POST", "/v1/appScreenshots", {
        "data": {
            "type": "appScreenshots",
            "attributes": {"fileName": name, "fileSize": len(blob)},
            "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": set_id}}},
        }
    })
    sid = made["data"]["id"]
    for op in made["data"]["attributes"]["uploadOperations"]:
        chunk = blob[op["offset"]: op["offset"] + op["length"]]
        _put(op["url"], op["method"], op.get("requestHeaders", []), chunk)
    req("PATCH", f"/v1/appScreenshots/{sid}", {
        "data": {"type": "appScreenshots", "id": sid,
                 "attributes": {"uploaded": True,
                                "sourceFileChecksum": hashlib.md5(blob).hexdigest()}}
    })
    return sid

def replace(set_id, folder):
    existing = req("GET", f"/v1/appScreenshotSets/{set_id}/appScreenshots").get("data", [])
    for s in existing:
        req("DELETE", f"/v1/appScreenshots/{s['id']}")
        print(f"  removed {s['attributes'].get('fileName')}")
    files = sorted(f for f in os.listdir(folder) if f.lower().endswith(".png"))
    for f in files:
        sid = upload_one(set_id, os.path.join(folder, f))
        print(f"  uploaded {f}  -> {sid}")

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "list":
        listing(sys.argv[2])
    elif cmd == "replace":
        replace(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
