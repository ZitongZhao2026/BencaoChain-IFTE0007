import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url), base=new URL('BCU-Day1/signed-backing/',root);
const get=(n,b=import.meta.url)=>JSON.parse(fs.readFileSync(new URL(n+'.json',b)));
const pub=n=>get('Sepolia/15-signed-backing/'+n,root);
const run=(...args)=>JSON.parse(execFileSync(process.execPath,args,{cwd:fileURLToPath(base)}));
const decision=get('01-agent-decision'),raw=get('03-unsigned-intent'),events=get('04-handoff-timeline');
for(const name of ['terms','notice','inspect'])assert.deepEqual(run('evidence-review.mjs',name),get(name));
const z=run('replay-public.mjs'),b=run('balance-audit.mjs');
assert.deepEqual(z,pub('replay'));assert.deepEqual(b,pub('balances'));
for(const x of [decision,get('inspect').output,get('05-human-approval'),get('06-execution-reconciliation')]){
 assert.equal(x.request,z.request);assert.equal(x.intent,z.intent);
}
assert.equal(decision.executionAuthorized,false);
for(const r of z.records){
 const {step}=r, src=pub(step),{proposal:p,review}=raw[step];
 assert.deepEqual(p,src.pin.proposal);assert.deepEqual(review,src.pin.review);
 assert.equal(p.request,z.request);assert.equal(p.intent,z.intent);
 assert.equal(src.pin.hash,r.transactionHash);
 assert.equal(review.decision,'AUTHORIZED_PREVIEW_ONLY_WALLET_DECIDES');
 const phases=events.filter(x=>x.step===step);
 assert.deepEqual(phases.slice(0,7).map(x=>x.phase),['checking','rechecking','verified','wallet-preview','processing','awaiting-receipt','verified-result']);
 assert(phases[3].time>=review.checkedAt && phases[3].time<r.time*1000);
 assert.equal(phases[6].time,r.time);
 console.log(step,'matched original proposal, wallet preview, archived call and event(s):',r.number,r.events.join(','));
}
const a=get('05-human-approval'),e=get('06-execution-reconciliation');
assert.deepEqual(a.approval,z.records[1]);assert.deepEqual(e.execution,z.records[2]);
assert.equal(e.seconds,e.execution.time-a.approval.time);assert.equal(e.seconds,432);
assert.equal(b.request,z.request);assert.equal(b.recipient,z.recipient);
assert.equal(Object.keys(b.observations).length,3);
for(const o of Object.values(b.observations)){
 assert.deepEqual(o,e.observed);
 for(const [s,v] of [[o.approved,[0,0,0,false,1]],[o.issued,[12,8,20,true,2]]]){
  assert.deepEqual([s.token101,s.token102,s.cumulative,s.used,s.phase],v);assert.equal(s.escrow,30000);
  assert.equal(s.approvalBlock,a.approval.number);
 }
 assert.equal(o.issued.liveLimit-o.issued.cumulative,e.unusedBacking);
}
assert(fs.statSync(new URL(get('07-rejection-reference').path,root)).size>0);
console.log('Matched three providers, 432 seconds, 0/0 to 12/8, used false to true. Separate refusal retained.');
