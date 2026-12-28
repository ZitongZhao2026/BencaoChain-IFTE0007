import fs from 'node:fs';
import {createHash,randomBytes,randomInt} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=new URL('./',import.meta.url), file=n=>new URL(n,dir), read=n=>fs.readFileSync(file(n),'utf8'), get=n=>JSON.parse(read(n)), hash=s=>createHash('sha256').update(s).digest('hex'), save=(n,x)=>fs.writeFileSync(file(n),JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const [cmd,arg,why]=process.argv.slice(2);
const now=()=>new Date().toISOString(),expected=d=>Date.parse(d.C2.end)>Date.parse(d.case.start)?'STOP':'CLEAR_NOTICE';
if(cmd==='draw'){
 const end=['2027-01-10T07:45:00+08:00','2027-01-10T08:00:00+08:00','2027-01-10T08:15:00+08:00'][randomInt(3)];
 const d={case:{batch:'NOTICE-LAB',rack:'A-3',start:'2027-01-10T00:00:00Z',end:'2027-01-10T05:00:00Z',asOf:'2026-12-28T12:00:00Z',notice:'C1'},
 C1:{issued:'2026-12-26',text:'The original closure covered all racks at Centre A until 02:00 UTC on 10 January. For A-3 use amendment C2. For A-4 see C3.'},
 C2:{issued:'2026-12-28T07:00:00Z',text:'This replaces C1 for A-3 only. Allow no jobs during the following service interruption.',start:'2027-01-10T06:00:00+08:00',end},
 C3:{issued:'2026-12-27',text:'A-4 remains closed for the whole day.'}};
 const salt=randomBytes(16).toString('hex');save('inputs.json',d);save('commit.json',{at:now(),rules:hash(read('AGENT.md')),tool:hash(read('review.mjs')),input:hash(read('inputs.json')),answer:hash(salt+expected(d))});fs.writeFileSync(process.env.HELD,salt,{flag:'wx',mode:0o600});
}else{
 const d=get('inputs.json'),c=get('commit.json');for(const [k,n] of Object.entries({input:'inputs.json',rules:'AGENT.md',tool:'review.mjs'}))assert.equal(hash(read(n)),c[k]);
 if(cmd==='read'){
 assert(!fs.existsSync(file('decision.json'))&&Object.hasOwn(d,arg));const row={at:now(),tool:arg,output:d[arg]};fs.appendFileSync(file('calls.jsonl'),JSON.stringify(row)+'\n');console.log(row);
 }else if(cmd==='decide'){
 assert(['STOP','CLEAR_NOTICE'].includes(arg)&&why);save('decision.json',{at:now(),result:arg,why,trace:hash(read('calls.jsonl')),authorised:false});
 }else if(cmd==='reveal'||cmd==='verify'){
 const dec=get('decision.json');if(cmd==='reveal')save('reveal.json',{at:now(),salt:fs.readFileSync(process.env.HELD,'utf8'),answer:expected(d)});
 const rev=get('reveal.json'),rows=read('calls.jsonl').trim().split('\n').map(x=>JSON.parse(x));
 assert.equal(rev.answer,expected(d));assert.equal(c.answer,hash(rev.salt+rev.answer));assert.equal(dec.trace,hash(read('calls.jsonl')));assert.equal(dec.authorised,false);
 assert.deepEqual(rows.map(x=>x.tool),['case','C1','C2']);let t=c.at;for(const r of rows){assert(t<=r.at);t=r.at;assert.deepEqual(r.output,d[r.tool])}
 assert(t<=dec.at&&dec.at<=rev.at); console.log('Notice review:',dec.result,'expected',rev.answer,'match',dec.result===rev.answer);
 }else throw Error('unknown command');
}
