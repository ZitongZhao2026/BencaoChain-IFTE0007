// Scope authorises previews only. The signed wallet envelope is checked separately.
// Protocol shared between the isolated VM, read-only checks and receipt verification.
import assert from 'node:assert/strict';
import {validateSigned,nonce as firstNonce,candidate} from '../statement.mjs';
import fs from 'node:fs';
import {AbiCoder,keccak256,ZeroHash,ZeroAddress,getAddress,Transaction,isHexString} from 'ethers';
import {fixed,batch,backing,roles,proof,creation,lifecycle,handoff,expectedState,terms,dossier} from '../prepare.mjs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
assert.equal(read('Terms.sol'),terms);
assert.deepEqual(JSON.parse(read('review.json')),dossier);
export const providers=['publicnode','nodies','tenderly'];
export const steps=['deploy','approve','execute'];
export const stages=['backed','approved','issued'];
export const register=lifecycle.encodeFunctionData('attest',[backing.hours,backing.bondPence,backing.escrowPence,proof,fixed.proofExpiry]);
const coder=AbiCoder.defaultAbiCoder();
export function review(d,anchor,phase,approval=null){
 assert([0,1].includes(phase)&&Boolean(phase)===!!approval);
 assert(Number.isSafeInteger(anchor.number)&&Number.isSafeInteger(anchor.time)&&isHexString(anchor.hash,32)&&anchor.hash!==ZeroHash);
 const prev=phase?approval.evidence:ZeroHash;
 if(phase)assert(anchor.number>=approval.number&&isHexString(approval.hash,32)&&approval.hash!==ZeroHash&&prev!==ZeroHash);
 const until=Math.min(anchor.time+fixed.reviewSeconds,phase?approval.time+fixed.approvalSeconds:fixed.deadline-fixed.approvalSeconds);
 assert(anchor.time>=Date.parse(batch.asOf)/1000&&anchor.time<until&&until<=fixed.deadline);
 const evidence=keccak256(coder.encode(['bytes32','bytes32','bytes32','uint8','bytes32','uint256','bytes32','uint256'],
  [d.intent,proof,d.request,phase,prev,anchor.number,anchor.hash,until]));
 const tail=[evidence,anchor.number,anchor.hash,until];
 const data=phase?handoff.encodeFunctionData('executeAlice',[d.intent,approval.hash,...tail]):handoff.encodeFunctionData('approveAlice',[d.intent,...tail]);
 return {data,evidence,ancestor:anchor.number,anchor:anchor.hash,anchorTime:anchor.time,until};
}
export function plan(step,d,nonce,gas,anchor,approval,statement){
 assert.deepEqual(d,candidate);
 assert.equal(nonce,firstNonce+steps.indexOf(step));
 assert(steps.includes(step));assert(Number.isSafeInteger(nonce)&&nonce>=0);
 const limits={deploy:50000000,approve:1500000,execute:1500000};
 assert(Number.isSafeInteger(gas)&&gas>21000&&gas<=limits[step]);
 const cap=2000000000,from=roles.nct;
 const action=step==='deploy'?{data:validateSigned(statement),until:statement.until,statementHash:statement.digest}:review(d,anchor,Number(step==='execute'),approval);
 const to=step==='deploy'?null:d.g;
 const tx={type:2,chainId:11155111,nonce,to,value:0,data:action.data,gasLimit:gas,maxFeePerGas:String(cap),maxPriorityFeePerGas:'1000000000',accessList:[]};
 return {step,from,...tx,...action,request:d.request,intent:d.intent,maximumWei:String(BigInt(gas)*BigInt(cap)),unsignedHash:Transaction.from(tx).unsignedHash};
}
export function checkState(d,stage,approval){
 assert(stages.includes(stage));
 const accepted=stage==='approved'||stage==='issued';
 if(accepted)assert(approval?.time&&approval.number&&approval.evidence!==ZeroHash);
 const gate=[['token',d.t],['request',d.request],['intent',d.intent],['tokenCodeHash',d.tokenCodeHash],
 ['verifierProof',d.a],['adapterHash',d.adapterHash],['phase',stage==='issued'?2:accepted?1:0],['approvalBlock',accepted?approval.number:0],
 ['approvedAt',accepted?approval.time:0],['expires',accepted?approval.time+1800:0],
 ['approvalEvidence',accepted?approval.evidence:ZeroHash],['NCT',roles.nct],['VERIFIER',roles.verifier],
 ['ALICE',roles.alice],['BATCH',fixed.batchID],['SCHEDULE',fixed.schedule],['PROOF',proof],
 ['APPROVAL_TTL',1800],['REVIEW_TTL',900],['PRICE_LIMIT',2000000000],['PRIORITY_LIMIT',1000000000],['EXECUTE_GAS',1500000]];
 return [...expectedState(d,stage).map(r=>({...r,to:d.t})),...gate.map(([fn,x])=>({to:d.g,fn,data:handoff.encodeFunctionData(fn),expected:handoff.encodeFunctionResult(fn,[x])}))];
}
export function checkLogs(step,d,rows,pin,when,approval){
 const wanted={deploy:[[d.t,lifecycle,'Evidence',[proof,75,fixed.proofExpiry]]],
 approve:[[d.g,handoff,'HumanApproval',[d.intent,d.request,pin.evidence,roles.nct,roles.alice,12,8,when,when+1800]]],
 execute:[[d.t,lifecycle,'TransferSingle',[d.g,ZeroAddress,roles.alice,101,12]],
  [d.t,lifecycle,'TransferSingle',[d.g,ZeroAddress,roles.alice,102,8]],
  [d.t,lifecycle,'Issued',[d.request,roles.alice,12,8]],
  [d.g,handoff,'Completed',[d.intent,d.request,approval?.hash,pin.evidence]]]}[step];
 assert.equal(rows.length,wanted.length);
 return wanted.map(([addr,abi,name,args],i)=>{
 const x=rows[i],e=abi.encodeEventLog(abi.getEvent(name),args);
 assert.equal(getAddress(x.address),addr);assert.deepEqual(x.topics,e.topics);assert.equal(x.data,e.data);return name});
}
export function beforeWallet(p,expected,snapshot){
 assert.deepEqual(p,expected,'exact transaction changed');
 assert.equal(snapshot.chainId,11155111);assert.deepEqual(snapshot.accounts,[p.from]);
 assert.equal(snapshot.latest,p.nonce);assert.equal(snapshot.pending,p.nonce);
 assert(BigInt(snapshot.balance)>=BigInt(p.maximumWei));
 assert(snapshot.checkedAt<=snapshot.now&&snapshot.now-snapshot.checkedAt<=30000);
 assert(snapshot.now/1000 < (p.until??fixed.deadline)-300,'insufficient wallet review time');
 assert.deepEqual(snapshot.providers,providers);assert(snapshot.reviewHash&&snapshot.reviewHash!==ZeroHash&&isHexString(snapshot.reviewHash,32));
 assert(snapshot.decision==='AUTHORIZED_PREVIEW_ONLY_WALLET_DECIDES'&&snapshot.previewDigest===p.unsignedHash&&snapshot.boundReview===snapshot.reviewHash);
 assert(!snapshot.alreadyHandedOff);return 'ONE_EXACT_WALLET_PREVIEW';
}
