// In-memory review of retained read-only data and client-side comparisons. No browser or provider.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import * as ethers from 'ethers';
import {initial,summary,d,propose} from './stages.mjs';
import {statement,validateSigned,targets,marker,nonce,verifierNonce} from './statement.mjs';
import {sha,roles,batch,creation,compilation} from './prepare.mjs';
import {envelope} from './audit.mjs';
import {ticket} from './handoff.mjs';
import {providers} from './policy.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const json=p=>JSON.parse(read(p));
const ctx=initial();
const old=read('../controlled-demo/private-session/deploy-confirmed.json');
assert.equal(sha(old),'be4d48071b5dab201972a3260a005454359d8cd9eb7c52afb66be735be8f3025');
const historical=JSON.parse(old);
const txHash='0xe4b9aa1eb99517f7c4f5b5534609d10ba89b98f3185f6ff7da9974ccea44df98';
for(const name of providers){
 const logs=historical.logs[name];
 const get=(method,p)=>logs.find(x=>x.request.method===method&&x.request.params[0]===p).response.result;
 const tx=get('eth_getTransactionByHash',txHash),rc=get('eth_getTransactionReceipt',txHash);
 const t=envelope(tx,rc,get('eth_getBlockByNumber',tx.blockNumber),get('eth_getBlockByNumber',ethers.toQuantity(Number(tx.blockNumber)-1)),txHash);
 assert.equal(t.nonce+1,nonce);assert.equal(t.from,roles.nct);
 assert.throws(()=>envelope({...tx,type:'0x4'},rc,get('eth_getBlockByNumber',tx.blockNumber),get('eth_getBlockByNumber',ethers.toQuantity(Number(tx.blockNumber)-1)),txHash));
}
const hist=read('../controlled-demo/private-session/attest-reconciled-12416781.json');
assert.equal(sha(hist),'ccbb1f791e36cbf797cb7c20da64196a24f9543d9827748e88b737ec27a4f9b7');
const registration=JSON.parse(hist);
assert.equal(registration.nonceAfter,verifierNonce);assert.equal('0xef0100'+registration.delegatedTo.toLowerCase().slice(2),marker);
const s=statement(1798394400);
const info={owner:roles.verifier,nct:roles.nct,targets,nonce,statement:JSON.parse(JSON.stringify(s)),batch:batch.id};
const client=read('verifier.js'),nct=read('operator.js');
new vm.Script(client);new vm.Script(nct);assert(!client.includes('eth_sendTransaction'));assert(!nct.includes('eth_signTypedData'));
const check=client.slice(client.indexOf('function checkMessage'),client.indexOf('async function signBacking'));
const run=info=>vm.runInNewContext(check+';checkMessage()',{ethers,info,check:assert.ok,Date:{now:()=>1798318400000}});
assert.equal(run(info),s.digest);assert.throws(()=>run({...info,nonce:13}));
assert.throws(()=>validateSigned({...s,signature:json('offline/eip712-example.json').signature}));
assert.throws(()=>propose(ctx,summary.anchor,nonce)); // cannot start deployment without proof
const history=json('offline/guarded-rehearsal.json');
assert.equal(history.productionInitHash,ethers.keccak256(creation));
assert.deepEqual(history.states.map(x=>x.readings.length),[93,93,93]);
assert.equal(summary.candidate.initHash,history.productionInitHash);
for(const name of providers)for(const step of ['approve','execute']){
 const trial=summary.counterfactual.nodes[name][step];assert(trial.ok&&trial.matched===93);
}
const unsigned=nct.slice(nct.indexOf('function unsigned'),nct.indexOf('async function crossCheck'));
const anchor=summary.anchor;
ctx.completed.push({number:anchor.number-1,time:anchor.time-12,nonce:14});
for(const [i,step] of ['approve','execute'].entries()){
 const p=propose(ctx,anchor,15+i),t=ticket(ctx,{head:anchor,proposal:p,anchor});
 const test=t=>vm.runInNewContext(unsigned+';unsigned(t)',{ethers,t,info:{step,owner:roles.nct},check:assert.ok});
 assert.equal(test(t),p.unsignedHash);assert.throws(()=>test({...t,tx:{...t.tx,value:'0x1'}}));
 ctx.completed.push({...anchor,nonce:p.nonce,evidence:p.evidence});
}
const report={mode:'OFFLINE_COMPARISONS_ONLY',wallet:false,approval:false,signed:false,submission:false,
 previousNctReceiptReplayed:txHash,previousVerifierEnvelopeWasDifferent:true,priorDelegationMatched:true,
 absentProofStopsDeployment:true,nonType2Rejected:true,verifiedClientComparisons:['typed message','approval','execution'],
 changedNonceAndNonzeroValueRejected:true,unsignedDigest:s.digest,preflightBlock:anchor.number,modeledStates:93};
console.log(JSON.stringify(report,null,2));
