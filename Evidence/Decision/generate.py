# Create a fresh constructed exercise in an empty directory only. Archive the secret separately.
from pathlib import Path as P
import json,hashlib,secrets,sys
def put(p,x):
 with p.open('x') as f:f.write(json.dumps(x,indent=2)+'\n')
def h(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def rnd():return secrets.token_hex(3)
def shuffle(a):secrets.SystemRandom().shuffle(a);return a
d=P(__file__).resolve().parent
original=json.loads((d.parent/'Integrated-75/inputs.json').read_text())
key={'salt':secrets.token_hex(32),'review':{},'statements':{}}
order=[]
for verdict in shuffle(['RECOMMEND','STOP','REFER']):
 name=rnd();order.append(name);folder=d/name;folder.mkdir()
 a=dict(original['allocation'],id='G1-DEC-'+name,issued='2026-12-30')
 f=dict(original['facilities'],issued='2026-12-30',notice='Index')
 x={'allocation':a,'facilities':f}
 site=secrets.choice('ABCD')
 def notice(s,rev,end,body=''):
  return dict(issued='2026-12-30',site=s,revision=rev,origin='Facilities',signed=True,begin='2027-01-05T00:00:00Z',end=end,text=body)
 codes=[rnd() for _ in range(4)]
 base,rev,other,spare=codes
 x[base]=notice(site,1,'2027-01-06T06:00:00Z')
 x[rev]=notice(site,2,'2027-01-06T03:00:00Z' if verdict=='STOP' else '2027-01-05T20:00:00Z')
 if verdict=='RECOMMEND':
  x[rev]=notice(site,2,None,'Keep the first two thirds of the original shutdown only. Resume unrestricted service immediately thereafter.')
 x[other]=notice(site if verdict=='REFER' else 'West annex',2,'2027-01-06T09:00:00Z')
 x[spare]=notice('Library',1,'2027-01-07T00:00:00Z')
 x['Index']={'issued':'2026-12-30','affected':site,'catalogue':shuffle([[i,x[i]['site'],x[i]['revision']]for i in codes])}
 put(folder/'inputs.json',x);key['review'][name]=verdict
statements={}
for n in shuffle([30000,29600]):
 i=rnd();statements[i]=dict(totalProviderPence=n,escrowPence=0,unitsRetired=75,restrictedPence=[2750,0,0,7250]);key['statements'][i]='MATCH' if n==30000 else 'DISCREPANCY'
put(d/'statements.json',statements)
private=P(sys.argv[1]);put(private,key)
files=['run.mjs','AGENT.md','generate.py','rules.mjs','statements.json','../Integrated-75/IntegratedLab.sol','../../BCU-Day1/LocalControls/lifecycle/Lifecycle.sol']+[n+'/inputs.json' for n in order]
put(d/'prior.json',dict(order=order,reference=h(private),hashes={k:h(d/k) for k in files}))
