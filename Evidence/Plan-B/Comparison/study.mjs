import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const url=n=>new URL(n,import.meta.url),read=n=>fs.readFileSync(url(n),'utf8'),get=n=>JSON.parse(read(n)),hash=x=>createHash('sha256').update(x).digest('hex');
const data=get('inputs.json'),lock=get('commit.json'),[cmd,key,arg,why]=process.argv.slice(2);
for(const [n,h] of Object.entries(lock.files))assert.equal(hash(read(n)),h);
const list=Object.fromEntries(Object.entries(data).map(([id,{records,...x}])=>[id,{...x,index:Object.fromEntries(Object.entries(records).map(([k,v])=>[k,v.title]))}]));
const log='events.jsonl', events=fs.existsSync(url(log))?read(log).trim().split('\n').map(x=>JSON.parse(x)):[];
const verdicts=['CLEAR','STOP','REFER'];
const store=x=>{assert(!fs.existsSync(url('reveal.json')));const event={at:new Date().toISOString(),...x};fs.appendFileSync(url(log),JSON.stringify(event)+'\n');console.log(JSON.stringify(event))};
function check(c,docs){
 if(c.chain!==31337||c.base!==12||c.reward!==8||c.used||!c.eligible||c.available<20||!(Date.parse(c.start)<Date.parse(c.end)))return 'STOP';
 const proofs=docs.filter(x=>x.title==='Proof register'&&x.ticket===c.ticket);
 if(proofs.length!==1)return 'REFER';
 if(proofs[0].valid!==true||!(Date.parse(proofs[0].expiry)>=Date.parse(c.end)))return 'STOP';
 return null;
}
function fixed(c){
 const refs=Object.keys(c.records).sort((a,b)=>Number(c.records[b].title==='Proof register')-Number(c.records[a].title==='Proof register'));
 const first=check(c,[c.records[refs[0]]]);if(first)return {result:first,reads:refs.slice(0,1)};
 const docs=Object.values(c.records).filter(x=>x.title!=='Proof register');
 const typed=docs.filter(x=>x.rack===c.rack&&Array.isArray(x.blocked));
 const hit=typed.some(x=>x.blocked.some(([a,b])=>Date.parse(a)<Date.parse(c.end)&&Date.parse(b)>Date.parse(c.start)));
 return {result:hit?'STOP':docs.every(x=>x.rack&&Array.isArray(x.blocked))&&typed.length?'CLEAR':'REFER',reads:refs};
}
const choices=events.filter(e=>e.tool==='decide');
if(cmd==='list'){assert(!events.length);store({tool:'list',output:list})}
else if(cmd==='read'||cmd==='decide'){
 assert(events.length&&Object.hasOwn(data,key)&&!choices.some(x=>x.key===key));
 const c=data[key];
 if(cmd==='read'){assert(Object.hasOwn(c.records,arg));store({tool:cmd,key,id:arg,output:c.records[arg]})}
 else{assert(verdicts.includes(arg)&&why);const docs=events.filter(x=>x.key===key).map(x=>x.output);
 const veto=check(c,docs);assert(docs.length&&(!veto||arg===veto));store({tool:cmd,key,result:arg,why})}
}else if(cmd==='seal'){
 assert.equal(choices.length,4);fs.writeFileSync(url('seal.json'),JSON.stringify({at:new Date().toISOString(),trace:hash(read(log))})+'\n',{flag:'wx'});
}else if(cmd==='reveal'||cmd==='verify'){
 const seal=get('seal.json');assert.equal(hash(read(log)),seal.trace);
 if(cmd==='reveal'){const x=JSON.parse(fs.readFileSync(process.env.HOLD));fs.writeFileSync(url('reveal.json'),JSON.stringify({at:new Date().toISOString(),...x},null,2)+'\n',{flag:'wx'})}
 const {at,answers,salt}=get('reveal.json');assert.equal(hash(JSON.stringify({answers,salt})),lock.answer);
 assert.deepEqual(events[0].output,list);let t=lock.at;for(const e of events){assert(t<=e.at);t=e.at}assert(t<=seal.at&&seal.at<=at);
 const cases=[];for(const [key,c] of Object.entries(data)){
 const rows=events.filter(e=>e.key===key),d=rows.pop();assert.equal(d.tool,'decide');assert(verdicts.includes(d.result)&&d.why);
 for(const r of rows){assert.equal(r.tool,'read');assert.deepEqual(r.output,c.records[r.id])}
 const veto=check(c,rows.map(r=>r.output));assert(!veto||d.result===veto);
 cases.push({key,truth:answers[key],fixed:fixed(c),agent:{result:d.result,reads:rows.map(r=>r.id)}})}
 const score=k=>({matches:cases.filter(x=>x.truth===x[k].result).length,unsafeClear:cases.filter(x=>x.truth!=='CLEAR'&&x[k].result==='CLEAR').length,falseStop:cases.filter(x=>x.truth==='CLEAR'&&x[k].result==='STOP').length,justifiedReferrals:cases.filter(x=>x.truth==='REFER'&&x[k].result==='REFER').length,referrals:cases.filter(x=>x[k].result==='REFER').length,reads:cases.reduce((s,x)=>s+x[k].reads.length,0)});
 console.log(JSON.stringify({cases,fixed:score('fixed'),agent:score('agent')},null,2));
}else throw Error('unknown command');
