import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {baseline,compare} from './rules.mjs';
const eq=assert.deepEqual,read=k=>fs.readFileSync(new URL(k,import.meta.url),'utf8'),J=k=>JSON.parse(read(k)),H=k=>createHash('sha256').update(read(k)).digest('hex');
const prior=J('prior.json'),ref=J('reveal.json'),seals=J('decisions.json');
eq(H('reveal.json'),prior.reference);
for(const [k,h] of Object.entries(prior.hashes))eq(H(k==='run.mjs'?'initial/run.mjs':k),h);
for(const manifest of [J('amendment.json').files,J('responses.json')])for(const [k,h] of Object.entries(manifest))eq(H(k),h);
const decisions=[],statements=[];
for(const n of prior.order){
 const path=n+'/',data=J(path+'inputs.json'),d=J(path+'decision.json');
 const log=k=>read(k).trim().split(/\r?\n/).map(v=>JSON.parse(v)),rows=log(path+'calls.jsonl'),initial=log('initial/'+n+'.jsonl');
 const omitTime=({cmd,response})=>({cmd,response});
 eq(initial.map(omitTime),rows.slice(0,initial.length).map(omitTime));
 const point=rows[initial.length];eq(point.cmd[0],'decide');eq(point.response.seal,seals[n]);
 eq(seals[n],J(path+'before.json').seal);eq(point.response.status.cumulative,0);
 const rule=baseline(data);
 decisions.push({n,rule,agent:d.decision,reference:ref.review[n],reads:initial.filter(k=>k.cmd[0]==='read').length});
 if(d.decision!=='RECOMMEND'){
  eq(rows.at(-1),point);eq(point.response.pending,0);eq(J(path+'proposals.json'),[]);
  eq(point.response.status,initial.at(-1).response.status);continue;
 }
 const s=J(path+'settlement.json'),r=J(path+'reconciliation.json');
 eq(rows[initial.length+1].cmd,['simulate',seals[n]]);eq(s.seal,r.seal);
 eq(d.unavailableHours,30*2/3);
 const clock=[0,0,0,0];clock['ABCD'.indexOf(data.Index.affected)]=d.unavailableHours;
 for(const a of s.slots){
  eq(a.begin,s.start+clock[a.c]*3600);clock[a.c]+=a.h;
  eq(a.finish,s.start+clock[a.c]*3600);assert(a.finish<s.end);
  const tx=s.execution.find(e=>e.method==='deliver'&&e.args[0]===a.booking);
  assert(tx.stamp>=a.finish&&tx.stamp<s.end);
 }
 eq(clock,[25,45,25,0]);eq(s.final.delivered,[25,25,25,0]);
 for(const [k,v] of Object.entries(J('statements.json'))){
  statements.push({k,rule:compare(v,s.final),agent:r.reports[k][0],reference:ref.statements[k],creditDifferencePence:v.totalProviderPence-s.final.paid.reduce((a,b)=>a+b)});
 }
 eq(r.hold,true);eq(rows.at(-1).response.hold,true);
}
const sep=k=>J('../../Sepolia/'+k+'.json'),signed=k=>J('../../BCU-Day1/signed-backing/'+k+'.json');
const b=sep('batch'),a=sep('backing'),t=sep('13-approved-issuance/05-chain-replay'),pub=sep('15-signed-backing/replay'),obs=sep('15-signed-backing/balances');
eq(b.awards,signed('batch').awards);eq(b.ids,[101,102]);eq(b.ids,signed('batch').ids);eq(b.holderOrder,signed('batch').holders);
eq(signed('batch').allowedIssue,'alice');eq(t.chain,pub.network);eq(pub.network,11155111);
const awards=[0,2,1,3].map(i=>b.awards[i]);eq(awards,[[12,8],[12,17],[12,14],[0,0]]);
for(const k of ['hours','bondPence','escrowPence','version','capacityFeePence','usePerHour','bondPerHour'])eq(a[k],signed('backing')[k]);
for(const [i,x] of t.transactions.entries()){
 eq(x.pre,[[0,20,49][i],75,0,0,0]);eq(x.post,[[20,49,75][i],75,1,...awards[i]]);
}
eq(t.transactions.length,3);eq(obs.request,pub.request);eq(obs.recipient,pub.recipient);
eq(obs.approvalBlock,pub.records[1].number);eq(obs.issueBlock,pub.records[2].number);
eq(pub.records[2].time-pub.records[1].time,432);eq(Object.keys(obs.observations).length,3);
for(const {approved:x,issued:y} of Object.values(obs.observations)){
 eq([x.approvalBlock,x.block,x.cumulative,x.used,x.token101,x.token102],[obs.approvalBlock,obs.issueBlock-1,0,false,0,0]);
 eq([y.block,y.cumulative,y.used,y.token101,y.token102,y.available],[obs.issueBlock,20,true,...awards[0],55]);
}
const old=read('../../BCU-Day1/lifecycle/Lifecycle.sol'),current=read('../../BCU-Day1/LocalControls/lifecycle/Lifecycle.sol');
assert(old.includes('b.confirmedAt+qty*1 hours')&&current.includes('b.confirmedAt > bookEnd ? b.confirmedAt : bookEnd'));
const local=[];
for(const folder of ['../Integrated-75/','6dc54a/']){
 const j=k=>J(folder+k+'.json'),x=j('inputs'),i=j('issuance'),p=j('proposals'),s=j('settlement');
 eq(x.allocation.awards,awards);eq(x.allocation.chain,31337);
 for(const k of ['hours','bondPence','escrowPence'])eq(a[k],x.facilities[k]);
 eq(i.seal,s.seal);eq(i.seal,j('before').seal);assert(i.roles.Reviewer!==i.roles.Operator);
 eq(i.issued.cumulative,75);eq(i.issued.balances,awards.slice(0,3));
 eq(i.trace.filter(z=>z.observed!=='pass').map(z=>z.observed),['no prior approval','different call','consumed']);
 for(const [k,v] of p.entries()){
  eq([v.base,v.reward],awards[k]);eq(v.version,1);
  const [u,e]=i.trace.filter(z=>z.key===v.callId&&z.observed==='pass');
  eq([u.action,e.action,u.from,e.from],['approve','execute',i.roles.Reviewer,i.roles.Operator]);
  assert(e.height>u.height&&e.time<v.expiry);eq(e.after.cumulative,t.transactions[k].post[0]);
 }
 eq(s.final.burned,75);eq(s.final.escrow,0);eq(s.final.paid,[10000,10000,10000,0]);
 local.push({name:x.allocation.id,simulated:true,reviewer:i.roles.Reviewer,operator:i.roles.Operator,issued:i.issued.cumulative,burned:s.final.burned,lastHour:(s.execution.at(-1).stamp-s.start)/3600});
}
const count=(xs,k)=>xs.filter(v=>v[k]===v.reference).length;
console.log(JSON.stringify({decisions,statements,agreement:{review:[count(decisions,'agent'),count(decisions,'rule')],statements:[count(statements,'agent'),count(statements,'rule')]},separateBatches:{original:{name:b.batch,totals:t.transactions.map(x=>x.post[0]),gate:false},controlled:{name:pub.batch,approval:obs.approvalBlock,issue:obs.issueBlock,issued:20,unusable:55},local}},null,2));
