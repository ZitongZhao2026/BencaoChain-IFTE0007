// Offline only. Rebuild the scoped proof from the public constructor call.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {AbiCoder,keccak256} from 'ethers';
import {creation,roles,proof} from './prepare.mjs';
import {statement,validateSigned} from './statement.mjs';
import {restore,d} from './desk/stages.mjs';
import {steps,checkState} from './desk/policy.mjs';
const read=f=>JSON.parse(fs.readFileSync(new URL('../../Sepolia/15-signed-backing/'+f+'.json',import.meta.url)));
const data=steps.map(read);
const init=data[0].pin.proposal.data;
assert(init.startsWith(creation));
const [until,signature]=AbiCoder.defaultAbiCoder().decode(['uint256','bytes'],'0x'+init.slice(creation.length));
const signed={...statement(Number(until)),signature};
assert.equal(validateSigned(signed),init);
const ctx=await restore(data,signed);
assert.equal(ctx.completed.length,3);
for (const [i,r] of ctx.completed.entries()){
 assert.deepEqual(r,data[i].record);
 assert.equal(checkState(d,['backed','approved','issued'][i],ctx.completed[1]).length,93);
 if(i)assert(r.number>ctx.completed[i-1].number);
}
const [deploy,approval,issue]=ctx.completed;
assert(issue.time>approval.time&&issue.time-approval.time<1800);
assert.deepEqual(approval.events,['HumanApproval']);
assert.deepEqual(issue.events,['TransferSingle','TransferSingle','Issued','Completed']);
console.log(JSON.stringify({network:11155111,batch:ctx.batch,verifier:roles.verifier,digest:signed.digest,proof,gate:d.g,token:d.t,issuer:roles.nct,recipient:roles.alice,request:d.request,intent:d.intent,records:ctx.completed,secondsFromApproval:issue.time-approval.time,balances:{base:12,reward:8},issued:20,remaining:55,combinedFeeWei:String(ctx.completed.reduce((sum,r)=>sum+BigInt(r.paidWei),0n))},null,2));
