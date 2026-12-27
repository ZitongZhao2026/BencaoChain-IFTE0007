// Offline boundary checks only. No service, wallet, signing, real decision or output usable as approval.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as ethers from 'ethers';
import {sha,roles} from './prepare.mjs';
import {propose,initial,d} from './stages.mjs';
import {release,ticket} from './handoff.mjs';
import {providers,steps,stages} from './policy.mjs';
import {observation} from './observe.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
const path='evidence/refresh-1798274591338/';
const trial=JSON.parse(read(path+'summary.json')),ctx=initial(),logs={};
assert(trial.passed&&!trial.wallet&&!trial.approved);
for(const name of providers){
 const s=read(path+name+'.json');assert.equal(sha(s),trial.logHashes[name]);logs[name]=JSON.parse(s);
}
const anchor=trial.rounds[0].head;
const [first,second]=trial.rounds.map(r=>{
 const proposal=propose(ctx,anchor,13);assert.equal(proposal.unsignedHash,r.digest);
 return {anchor,head:r.head,balance:r.checks[0].balance,proposal,checks:r.checks,view:null,started:r.started,checkedAt:r.finished};
});
const reviewHash='0x'+sha(JSON.stringify({first,second,logs}));assert.equal(reviewHash,trial.reviewHash);
const decision={at:first.started-1,action:'PERSONALLY_APPROVE_EXACT_CALL',digest:first.proposal.unsignedHash,intent:d.intent};
const sample={chainId:11155111,account:roles.nct,pending:13,latest:13,block:second.head.hash,balance:second.balance,boundReview:reviewHash};
function test(s=sample,elapsed=5000,locked=false){
 release(ctx,ticket(ctx,first),decision,{...second,first,reviewHash},logs,s,second.checkedAt+elapsed,locked);
}
test();assert.throws(()=>test(sample,31000));assert.throws(()=>test(sample,1000,true));
for(const x of [{account:roles.verifier},{pending:14},{chainId:1},{block:anchor.hash},{boundReview:ethers.ZeroHash}])assert.throws(()=>test({...sample,...x}));
const source=read('operator.js');
new vm.Script(source);
const unsigned=source.slice(source.indexOf('function unsigned('),source.indexOf('async function crossCheck'));
// Replay the client read comparison against the retained second round, in memory.
const head=second.head;
const input={...ticket(ctx,second),boundReview:reviewHash};
const compare=source.slice(source.indexOf('async function crossCheck'),source.indexOf('async function decide'));
const archiveRead=async(method,...params)=>{
 const hit=logs.publicnode.find(r=>r.at>=second.started&&r.request.method===method&&JSON.stringify(params)===JSON.stringify(r.request.params));
 assert(hit,method);return hit.response.result;
};
const result=await vm.runInNewContext(compare+';crossCheck(input)',{input,ethers,info:{owner:roles.nct},read:archiveRead,check:assert.ok,
 identity:async()=>({account:roles.nct,chainId:11155111})});
assert.deepEqual(JSON.parse(JSON.stringify(result)),sample);
for(const [i,step] of steps.entries()){
 const proposal=propose(ctx,head,[13,1,14,15][i]);
 const stage={proposal,head,anchor:head,view:i?observation(d,stages[i-1],ctx.completed[2]):null};
 const t=ticket(ctx,stage);
 const run=target=>vm.runInNewContext(unsigned+';unsigned(target)',{ethers,target,info:{step,owner:proposal.from},check:assert.ok});
 assert.equal(run(t),proposal.unsignedHash);
 assert.throws(()=>run({...t,tx:{...t.tx,value:'0x1'}}));
 ctx.completed.push({nonce:proposal.nonce,number:anchor.number,hash:anchor.hash,time:anchor.time,evidence:proposal.evidence});
}
console.log(JSON.stringify({mode:'OFFLINE_BOUNDARY_ONLY',approved:false,walletAccess:false,syntheticDecisionOnly:true,signatureCount:0,
 archivedReadCounts:providers.map(n=>logs[n].length),intervalMs:second.started-first.started,elapsedMs:second.checkedAt-first.started,
 archivedClientComparison:true,matchedWalletDigests:steps,rejectedChanges:['account','nonce','chain','block','review','stale','second handoff','nonzero value per step']},null,2));
