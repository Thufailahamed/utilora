"""Offline editorial checks. Accept only the reviewed HTTPS seeds, never submissions."""
import sqlite3, argparse, concurrent.futures, datetime, hashlib, http.client, ipaddress, json, pathlib, re, socket, ssl, time
from html.parser import HTMLParser
from urllib.parse import urlsplit, urljoin
from urllib.robotparser import RobotFileParser

ROOT = pathlib.Path(__file__).resolve().parents[2]
DIR = ROOT / 'packages/tool-registry/discover'
AGENT = 'UtiloraDiscover/1.0 (+https://utilora.com/contact)'
CACHE = DIR / 'checks.json'

class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ''
        self.in_title = False
        self.lang = ''
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.in_title = tag == 'title'
        if tag == 'html':
            self.lang = attrs.get('lang') or ''
    def handle_endtag(self, tag):
        self.in_title = False
    def handle_data(self, data):
        if self.in_title:
            self.title += data

def request(url):
    parts = urlsplit(url)
    host = parts.hostname
    if parts.query or parts.fragment or parts.scheme != 'https' or parts.netloc != host or not re.fullmatch(r'[a-z0-9.-]+\.[a-z]{2,63}', host):
        raise ValueError('Invalid hostname')
    addresses = {entry[4][0] for entry in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)}
    if not addresses or any(not ipaddress.ip_address(ip).is_global or ipaddress.ip_address(ip).is_multicast for ip in addresses):
        raise ValueError('Private DNS')
    ip = min(addresses, key=lambda ip: ':' in ip)
    with socket.create_connection((ip,443), timeout=7) as raw:
        with ssl.create_default_context().wrap_socket(raw,server_hostname=host) as tls:
            conn = http.client.HTTPSConnection(host)
            conn.sock = tls
            conn.request('GET', parts.path or '/', headers={'User-Agent':AGENT,'Accept-Encoding':'identity','Connection':'close'})
            response = conn.getresponse()
            body = response.read(196608)
            return response.status, response.getheader('Location'), body, response.getheader('Content-Type','')

def check(url):
    origin = urlsplit(url).hostname
    for _ in range(4):
        status, _, body, _ = request('https://'+urlsplit(url).hostname+'/robots.txt')
        if status == 200:
            rules = RobotFileParser()
            rules.parse(body.decode('utf8','replace').splitlines())
            if not rules.can_fetch(AGENT,url) or not rules.can_fetch('*',url) or rules.crawl_delay('*') or rules.request_rate('*'):
                return {'state':'robots'}
        elif status not in (404,410):
            return {'state':'robots '+str(status)}
        time.sleep(1)
        status, location, body, mime = request(url)
        if 300 <= status < 400 and location:
            target = urljoin(url,location)
            parts = urlsplit(target)
            if parts.hostname.removeprefix('www.') != origin.removeprefix('www.') or parts.query or parts.fragment:
                return {'state':'redirect review','target':target[:160]}
            url = target
            continue
        if status != 200 or 'text/html' not in mime:
            return {'state':'http '+str(status)}
        head = Head()
        head.feed(body.decode('utf8','replace'))
        title = ' '.join(head.title.split())[:160]
        if re.search(r'client challenge|parked|domain for sale|access denied|just a moment|captcha|not found|forbidden|security check|blocked|discontinued|expired|attention required|verify you',title,re.I) or not title:
            return {'state':'review','title':title}
        return dict(state='checked',url=url,title=title,lang=head.lang[:20],digest=hashlib.sha256(body).hexdigest(),verified=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'))
    return {'state':'redirect loop'}

def run(url):
    for attempt in range(2):
        try:
            return check(url)
        except (ValueError, OSError, http.client.HTTPException) as exc:
            if attempt:
                return {'state':type(exc).__name__}
            time.sleep(3)

if __name__ == '__main__':
    data = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    urls = ['https://'+line.split('|')[1] for line in pathlib.Path(__file__).with_name('sources.txt').read_text().splitlines() if line and not line.startswith('#')]
    parser = argparse.ArgumentParser()
    parser.add_argument('--refresh',action='store_true',help='Recheck stale reviewed URLs')
    parser.add_argument('--limit',type=int,default=100)
    parser.add_argument('--popular',nargs='*',default=[],help='High engagement URLs, checked weekly')
    args = parser.parse_args()
    history = sqlite3.connect(ROOT/'.discover-history.sqlite')
    history.execute('CREATE TABLE IF NOT EXISTS checks (url TEXT, observed INTEGER, state TEXT, digest TEXT, changed INTEGER)')
    def due(url):
        if url not in data:
            return True
        if not args.refresh:
            return False
        previous = data[url].get('verified')
        if not previous:
            return False
        age = time.time()-datetime.datetime.fromisoformat(previous).timestamp()
        return age >= (7 if url in args.popular else 30)*86400
    pending = [url for url in dict.fromkeys(urls) if due(url)][:max(0,args.limit)]
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        jobs = {pool.submit(run,url):url for url in pending}
        for task in concurrent.futures.as_completed(jobs):
            url = jobs[task]
            result = task.result()
            old = data.get(url,{})
            changed = bool(old and (old.get('digest')!=result.get('digest') or old.get('url')!=result.get('url')))
            if changed and result['state']=='checked':
                result['state']='changed: review'
            history.execute('INSERT INTO checks VALUES(?,?,?,?,?)',(url,int(time.time()),result['state'],result.get('digest'),int(changed)))
            history.commit()
            data[url] = result
            temp = CACHE.with_suffix('.tmp')
            temp.write_text(json.dumps(data,indent=2,sort_keys=True)+'\n')
            temp.replace(CACHE)
            print(url,data[url]['state'],data[url].get('title',''),flush=True)
