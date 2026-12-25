import json,collections,statistics,sys
from concurrent.futures import ProcessPoolExecutor
import os,glob
F=glob.glob('bl/opendata*.jsonl')[0]
def part(a):
    lo,hi=a;R=collections.defaultdict(list)
    with open(F,'rb') as f:
        f.seek(lo)
        if lo: f.readline()
        while f.tell()<hi:
            l=f.readline()
            if not l: break
            try: d=json.loads(l)
            except Exception: continue
            runs=d['data'] if isinstance(d['data'],list) else None
            if not runs: continue
            per={}
            for r in runs:
                try:
                    spm=r['stats'].get('samples_per_minute');v=r['blender_version']['version'];di=r['device_info']
                    dev=di['compute_devices']
                    if not spm or len(dev)!=1: continue
                    n=dev[0]['name'] if isinstance(dev[0],dict) else dev[0]
                    if di['device_type']=='CPU' and r['system_info'].get('num_cpu_sockets',1)!=1: continue
                    k=(n,di['device_type'],v);per.setdefault(k,{})[r['scene']['label']]=spm
                except Exception: pass
            for k,s in per.items():
                if {'monster','junkshop','classroom'}<=set(s): R[k].append(s['monster']+s['junkshop']+s['classroom'])
    return dict(R)
if __name__=='__main__':
    z=os.path.getsize(F);n=6;cut=[(z*i//n,z*(i+1)//n) for i in range(n)];A=collections.defaultdict(list)
    with ProcessPoolExecutor(n) as ex:
        for r in ex.map(part,cut):
            for k,v in r.items(): A[k]+=v
    vers=collections.Counter()
    for (n,t,v),s in A.items(): vers['.'.join(v.split('.')[:2])]+=len(s)
    print(vers.most_common(14))
    B=collections.defaultdict(list)
    for (n,t,v),s in A.items(): B[(n,t,'.'.join(v.split('.')[:2]))]+=s
    out=[{'n':k[0],'t':k[1],'v':k[2],'c':len(s),'m':round(statistics.median(s),2),'lo':round(statistics.quantiles(s,n=10)[0],2) if len(s)>4 else round(min(s),2),'hi':round(statistics.quantiles(s,n=10)[-1],2) if len(s)>4 else round(max(s),2)} for k,s in B.items()]
    json.dump(out,open('blender_agg.json','w'));print(len(out))
    c=collections.Counter()
    for o in out:
        if o['c']>=3:c[(o['v'],o['t'])]+=1
    print(c.most_common(30))
