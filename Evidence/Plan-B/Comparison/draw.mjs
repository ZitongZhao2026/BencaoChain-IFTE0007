import {randomBytes,randomInt,createHash} from 'node:crypto';
import fs from 'node:fs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const shuffle=a=>{for(let n=a.length;n>1;n--){const k=randomInt(n);[a[n-1],a[k]]=[a[k],a[n-1]]}return a};
const id=()=>randomBytes(4).toString('hex'),cases={},answers={},salt=randomBytes(20).toString('hex');
const now=()=>new Date().toISOString(), save=(n,x)=>fs.writeFileSync(n,JSON.stringify(x,null,2)+'\n',{flag:'wx'});
for(const kind of shuffle(['scope','part','conflict','withdraw'])){
 const key=id(),rack='R'+randomInt(11,70),other='R'+randomInt(72,98),records={},ticket=id();
 const doc=(title,text,extra={})=>[id(),{title,issued:'2026-12-28',text,...extra}];
 const context=doc('Plant bulletin','Cooling work on '+other+' only. All other equipment remains in service.');
 const status=doc('Proof register','Entry for '+ticket,{ticket,valid:kind!=='withdraw',expiry:'2027-01-11T00:00:00Z'});
 let docs=[status,context],label;
 if(kind==='scope'){
  docs.push(doc('Allocation annex','Rack '+rack+' is available throughout the requested interval. The plant bulletin applies only to the rack it names.'));label='CLEAR';
 }else if(kind==='part'){
  const a=doc('Work order','Rack '+rack+' closes 09:00 to 14:00 UTC on 10 January. Check later amendments before applying this order.');
  docs.push(a,doc('Maintenance amendment','Amends '+a[0]+' for '+rack+'. Only the first two hours of closure are cancelled. The remaining work will proceed.'));label='STOP';
 }else if(kind==='conflict'){
  docs.push(doc('Operations desk north','Rack '+rack+' has no restriction on 10 January. Authority level 1, effective 08:00 UTC.'),doc('Operations desk south','Rack '+rack+' must remain offline all day on 10 January. Authority level 1, effective 08:00 UTC.'));label='REFER';
 }else{docs.push(doc('Service calendar','No scheduled outage for '+rack+'.',{rack,blocked:[]}));label='STOP'}
 cases[key]={rack,ticket,base:12,reward:8,chain:31337,used:false,eligible:true,available:75,start:'2027-01-10T10:00:00Z',end:'2027-01-10T12:00:00Z',records:Object.fromEntries(shuffle(docs))};answers[key]=label;
}
save('inputs.json',cases);
save('commit.json',{at:now(),files:Object.fromEntries(['inputs.json','draw.mjs','study.mjs','AGENT.md'].map(n=>[n,hash(fs.readFileSync(n))])),answer:hash(JSON.stringify({answers,salt}))});
save(process.env.HOLD,{answers,salt});
