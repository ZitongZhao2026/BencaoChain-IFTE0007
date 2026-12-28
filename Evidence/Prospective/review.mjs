// Interactive for the original supervised exercise. Replay uses only verify.
import fs from 'node:fs';
import {createHash,randomBytes,randomInt} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('.',import.meta.url));
const read=n=>JSON.parse(fs.readFileSync(join(root,n+'.json')));
const write=(n,x)=>fs.writeFileSync(join(root,n+'.json'),JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const sha=x=>createHash('sha256').update(x).digest('hex'),hash=x=>sha(JSON.stringify(x));
const fixed=['review.mjs','AGENT.md'].map(f=>[f,sha(fs.readFileSync(join(root,f)))]);
const [cmd,...args]=process.argv.slice(2),now=()=>new Date().toISOString();
const cases=['PROPOSE','DENY_OVERLAP','DENY_EXPIRED','DENY_SPLIT'];
const records=(choice,id)=>({
 application:{request:id,batch:'LAB-28',chainId:31337,target:'Lifecycle-L28',method:'issue',operator:'NCT-L28',recipient:'Alice-L28',value:0,base:choice===3?8:12,reward:choice===3?12:8,at:'2026-12-28T09:00:00Z',statement:'capacity',register:'state'},
 capacity:{batch:'LAB-28',asOf:'2026-12-28T08:00:00Z',expiry:choice===2?'2026-12-28T09:00:00Z':'2026-12-29T00:00:00Z',hours:[25,25,25,25],depositsPence:[5000,5000,5000,5000],escrowPence:30000,opens:'2027-01-14T00:00:00Z',ends:'2027-01-16T00:00:00Z',notice:'serviceNotice'},
 serviceNotice:{centre:'B',issued:'2026-12-27T10:00:00Z',from:'2027-01-13T00:00:00Z',to:choice===1?'2027-01-14T00:00:01Z':'2027-01-14T00:00:00Z'},
 state:{batch:'LAB-28',chainId:31337,request:id,used:false,paused:false,cumulative:0,eligible:true,allocation:[12,8],version:1}
});
const trace=()=>fs.readFileSync(join(root,'calls.jsonl'),'utf8').trim().split('\n').map(x=>JSON.parse(x));
const vault=process.env.ANSWER_FILE;
if(cmd==='draw'){
 assert(vault && !fs.existsSync(join(root,'commitment.json')));
 const rules={at:now(),fixed};write('rules',rules);
 const choice=randomInt(4),answer={choice,expected:cases[choice],salt:randomBytes(32).toString('hex')};
 const input=records(choice,randomBytes(16).toString('hex'));
 fs.writeFileSync(vault,JSON.stringify(answer),{flag:'wx',mode:0o600});
 write('commitment',{at:now(),rules:hash(rules),answer:hash(answer),input:hash(input)});
 write('inputs',input);console.log('One input and a salted answer commitment recorded. Start with application.');
}else if(cmd==='read'){
 const input=read('inputs'),tool=args[0];assert(Object.hasOwn(input,tool)&&!fs.existsSync(join(root,'decision.json')));
 const row={at:now(),tool,output:input[tool]};fs.appendFileSync(join(root,'calls.jsonl'),JSON.stringify(row)+'\n');console.log(row);
}else if(cmd==='seal'){
 const [decision,rationale]=args;assert([...cases,'DENY_OTHER'].includes(decision)&&rationale.length>30);
 const x={at:now(),request:read('inputs').application.request,trace:hash(trace()),decision,rationale,executionAuthorized:false};
 write('decision',x);console.log(x);
}else if(cmd==='reveal'){
 const d=read('decision'),answer=JSON.parse(fs.readFileSync(vault));assert.equal(hash(answer),read('commitment').answer);
 write('reveal',{at:now(),answer,decisionHash:hash(d),matched:answer.expected===d.decision});console.log(read('reveal'));
}else if(cmd==='verify'){
 const c=read('commitment'),f=read('rules'),r=read('reveal'),d=read('decision'),i=read('inputs'),calls=trace();
 assert.deepEqual(f.fixed,fixed);assert.equal(hash(f),c.rules);assert.equal(hash(i),c.input);
 assert.equal(hash(r.answer),c.answer);assert.equal(cases[r.answer.choice],r.answer.expected);
 assert.deepEqual(i,records(r.answer.choice,i.application.request));assert.equal(d.request,i.application.request);
 assert.equal(hash(d),r.decisionHash);assert.equal(hash(calls),d.trace);assert.equal(d.executionAuthorized,false);
 let last=c.at;assert(f.at<=last);for(const row of calls){assert(row.at>=last);last=row.at;assert.deepEqual(row.output,i[row.tool])}
 assert(last<d.at&&d.at<r.at);assert.equal(r.matched,d.decision===r.answer.expected);
 console.log(JSON.stringify({callOrder:calls.map(x=>x.tool),decision:d.decision,expected:r.answer.expected,matched:r.matched,executionAuthorized:false}));
}else throw Error('Unsupported mode');
