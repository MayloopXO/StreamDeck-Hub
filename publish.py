#!/usr/bin/env python3
"""Regenerates manifest.json (file list + SHA-256 checksums) from catalog.json and the files/ folder.
Run it after changing anything under files/ or hub/, then commit and push."""
import hashlib, json, os, sys
root = os.path.dirname(os.path.abspath(__file__))
cat = json.load(open(os.path.join(root, "catalog.json"), encoding="utf8"))
sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()
out = {"hub": dict(cat["hub"]), "plugins": []}
out["hub"]["sha256"] = sha(os.path.join(root, cat["hub"]["file"]))
for p in cat["plugins"]:
    base = os.path.join(root, "files", p["id"])
    files = []
    for d, _, fs in os.walk(base):
        for f in sorted(fs):
            full = os.path.join(d, f)
            rel = os.path.relpath(full, base).replace(os.sep, "/")
            e = {"path": rel, "sha256": sha(full), "size": os.path.getsize(full)}
            if rel.startswith("imgs/"): e["ifMissing"] = True  # never overwrite icons you already have
            files.append(e)
    q = dict(p); q["files"] = sorted(files, key=lambda x: x["path"]); out["plugins"].append(q)
    if p["kind"] == "plugin":
        mv = json.load(open(os.path.join(base, "manifest.json"), encoding="utf8")).get("Version")
        if mv != p["version"]: sys.exit("catalog version %s != plugin manifest Version %s" % (p["version"], mv))
json.dump(out, open(os.path.join(root, "manifest.json"), "w", encoding="utf8"), indent=1, ensure_ascii=False)
print("manifest.json written:", len(out["plugins"]), "items")
