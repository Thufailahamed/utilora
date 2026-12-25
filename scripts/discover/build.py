"""Compile the reviewed source manifest, with a separate record of rejected URLs."""
import json, re, pathlib, unicodedata, sys
root = pathlib.Path(__file__).resolve().parents[2]
dest = root/'packages/tool-registry/discover'
checks = json.loads((dest/'checks.json').read_text())
decisions = json.loads(pathlib.Path(sys.argv[1]).read_text())['decisions'] if len(sys.argv)>1 else []
holds = {row['slug'] for row in decisions if row['status']=='hold'}
sites = []
seen = set()
for line in pathlib.Path(__file__).with_name('sources.txt').read_text().splitlines():
    if not line or line.startswith('#'):
        continue
    name, address, category, description, tags, price, account, kind, art, *sources = line.split('|')
    # An optional last field lists editorial subjects: subjects=Fashion,Luxury
    subjects = sources.pop()[9:].split(',') if sources and sources[-1].startswith('subjects=') else []
    start = 'https://'+address
    check = checks[start]
    if check['state'] != 'checked' or 'challenge' in check['title'].lower():
        continue
    slug = re.sub('[^a-z0-9]+','-',unicodedata.normalize('NFKD',name).encode('ascii','ignore').decode().lower()).strip('-')
    if slug in holds:
        continue
    url = check['url']
    key = url.rstrip('/').replace('https://www.', 'https://')
    if key in seen:
        continue
    seen.add(key)
    assert not any(site['slug']==slug for site in sites)
    assert price in ('Free','Freemium','Unknown','Paid','Free trial') and account in ('Optional','Required','Unknown')
    sites.append(dict(name=name,slug=slug,url=url,category=category,description=description,tags=tags.split(','),price=price,account=account,kind=kind,art=int(art),sources=[url,*sources],subjects=subjects,lang=check['lang'].split('-')[0].lower(),verified=check['verified']))
(dest/'catalog.json').write_text(json.dumps(sites,ensure_ascii=False,indent=2)+'\n')
print(len(sites), 'published of',len(checks),'checked',len(set(s['category'] for s in sites)),'categories')
