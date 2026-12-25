"""Extract review leads from the existing GitHub index. Never fetch or publish these URLs."""
import json, pathlib, re
from urllib.parse import urlsplit
root = pathlib.Path(__file__).resolve().parents[2]
repos = json.loads((root/'packages/tool-registry/opensource/catalog.json').read_text())
checks = json.loads((root/'packages/tool-registry/discover/checks.json').read_text())
def key(url):
    return url.rstrip('/').replace('https://www.', 'https://')
seen = {key(url) for url in checks}
leads = []
for repo in repos:
    url = repo.get('site') or ''
    if repo.get('archived') or repo.get('fork') or not re.fullmatch(r'https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}(/[a-zA-Z0-9_./~-]*)?',url):
        continue
    if urlsplit(url).hostname in ('github.com','www.github.com') or key(url) in seen:
        continue
    seen.add(key(url))
    leads.append({'url':url,'source':'https://github.com/'+repo['name']})
print(json.dumps(leads, indent=2))
