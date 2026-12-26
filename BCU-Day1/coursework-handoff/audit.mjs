// Offline receipt audit only. Never requests a signature, connects a wallet or releases a transaction.
// The operator must independently pin the transaction hashes and retain the actual review archives.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {Transaction,ZeroAddress,getAddress,keccak256,ZeroHash,id,isHexString} from 'ethers';
import {roles,fixed,handoff,lifecycle,expectedDeployment,expectedState,creation,backing,proof} from './prepare.mjs';
export const providers=['publicnode','nodies','tenderly'];
const same=(a,b,why)=>assert(isDeepStrictEqual(a,b),why);
const address=(a,b)=>assert.equal(getAddress(a),getAddress(b));
const integer=q=>{const n=Number(BigInt(q));assert(Number.isSafeInteger(n)&&n>=0);return n};
const hash=x=>{assert(isHexString(x,32)&&x!==ZeroHash);return x};
function event(log,contract,iface,name,args){
 address(log.address,contract);assert(log.removed!==true);
 const canonical=iface.encodeEventLog(iface.getEvent(name),args);
 same(log.topics,canonical.topics,name+' topics');assert.equal(log.data,canonical.data,name+' fields');
}
export function checkState(d,stage,snap){
 assert.equal(snap.tokenCode,d.tokenCode);assert.equal(snap.gateCode,d.gateCode);
 same(snap.readings,expectedState(d,stage).map(x=>[x.data,x.expected]),'71 getters');
}
export const register=lifecycle.encodeFunctionData('attest',[backing.hours,backing.bondPence,backing.escrowPence,proof,fixed.proofExpiry]);
function envelope(record,pin,expectedSender,recipient,calldata){
 const {tx:t,receipt:r,header:h,parent,confirmed}=record;
 const signed=Transaction.from({type:integer(t.type),chainId:t.chainId,nonce:integer(t.nonce),gasLimit:t.gas,
   maxFeePerGas:t.maxFeePerGas,maxPriorityFeePerGas:t.maxPriorityFeePerGas,to:t.to,value:t.value,
   accessList:t.accessList,data:t.input,signature:{r:t.r,s:t.s,yParity:integer(t.yParity??t.v)}});
 assert.equal(signed.type,2);assert.equal(signed.chainId,11155111n);assert.equal(signed.value,0n);
 assert.equal(signed.hash,hash(pin.hash));assert.equal(t.hash,pin.hash);assert.equal(r.transactionHash,pin.hash);
 address(signed.from,expectedSender);address(t.from,expectedSender);address(r.from,expectedSender);
 if(recipient){address(t.to,recipient);address(r.to,recipient);assert.equal(r.contractAddress,null)}
 else {assert.equal(t.to,null);assert.equal(r.to,null)}
 assert.equal(signed.data,calldata);assert.equal(signed.nonce,pin.nonce);same(t.accessList,[],'access list');
 assert.equal(integer(r.status),1);assert.equal(hash(h.hash),r.blockHash);assert.equal(t.blockHash,h.hash);
 assert.equal(integer(h.number),integer(r.blockNumber));assert.equal(t.blockNumber,r.blockNumber);
 assert.equal(t.transactionIndex,r.transactionIndex);assert.equal(h.transactions[integer(r.transactionIndex)],pin.hash);
 assert.equal(h.parentHash,hash(parent.hash));assert.equal(integer(parent.number)+1,integer(h.number));
 assert(integer(parent.timestamp)<integer(h.timestamp));
 assert.equal(confirmed.parentHash,h.hash);assert.equal(integer(confirmed.number),integer(h.number)+1);
 assert.equal(pin.gasLimit,integer(t.gas));assert.equal(pin.maxFeePerGas,BigInt(t.maxFeePerGas).toString());
 assert.equal(pin.maxPriorityFeePerGas,BigInt(t.maxPriorityFeePerGas).toString());
 assert(BigInt(t.maxPriorityFeePerGas)<=BigInt(t.maxFeePerGas));
 assert(BigInt(t.maxFeePerGas)*BigInt(t.gas)<=BigInt(pin.maxCostWei));
 assert(BigInt(r.gasUsed)<=BigInt(t.gas) && BigInt(r.effectiveGasPrice)<=BigInt(t.maxFeePerGas));
 assert(integer(h.timestamp)>=Date.parse(backing.asOf)/1000 && integer(h.timestamp)<fixed.deadline);
 let last=-1;
 for(const l of r.logs){
  assert(l.transactionHash===pin.hash && l.blockHash===h.hash && l.blockNumber===h.number && l.transactionIndex===t.transactionIndex);
  assert(integer(l.logIndex)>last);last=integer(l.logIndex);
 }
 return {hash:pin.hash,number:integer(h.number),block:hash(h.hash),time:integer(h.timestamp),paidWei:String(BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice))};
}
function review(pin,at,d,approval){
 const {evidence,ancestor,anchor,until,startMs,secondMs,checkedMs,decisionMs}=pin;
 assert([startMs,secondMs,checkedMs,decisionMs,ancestor,until].every(Number.isSafeInteger));
 assert(secondMs-startMs>=61000 && secondMs<=checkedMs && checkedMs<=decisionMs && decisionMs<until*1000);
 assert(until*1000<=Math.min(startMs+120000,secondMs+30000,fixed.deadline*1000));
 assert(at.time<until && decisionMs<at.time*1000);
 assert(ancestor<at.number && at.number-ancestor<=10);hash(anchor);hash(evidence);
 assert.equal(pin.intent,d.intent);assert.equal(pin.request,d.request);
 if(approval)assert(ancestor>=approval.number && until<=approval.time+120 && startMs>approval.time*1000);
 assert(BigInt(pin.maxFeePerGas)<=BigInt(fixed.maxFeePerGas) &&
   BigInt(pin.maxPriorityFeePerGas)<=BigInt(fixed.maxPriorityFeePerGas) && pin.gasLimit<=fixed.gasLimit &&
   BigInt(pin.maxCostWei)<=BigInt(fixed.maxCostWei));
}
export function compareRecords(pins,records){
 // Supply independently authenticated pins, never infer them from a candidate receipt.
 same(Object.keys(records).sort(),[...providers].sort(),'three archives required');
 const d=expectedDeployment(pins.deploy.nonce);
 const seen=providers.map(provider=>{
  const {deploy,attest,approve,execute}=records[provider];
  const creationReceipt=envelope(deploy,pins.deploy,roles.nct,null,creation);
  address(deploy.receipt.contractAddress,d.g);
  assert.equal(deploy.receipt.logs.length,0);
  assert(deploy.before.gateCode==='0x' && deploy.before.tokenCode==='0x');
  checkState(d,'created',deploy.after);checkState(d,'created',attest.before);
  const registration=envelope(attest,pins.attest,roles.verifier,d.t,register);
  assert.equal(attest.receipt.logs.length,1);
  event(attest.receipt.logs[0],d.t,lifecycle,'Evidence',[proof,75,fixed.proofExpiry]);
  checkState(d,'backed',attest.after);checkState(d,'backed',approve.before);
  const a=pins.approve,b=pins.execute;
  const approval=envelope(approve,a,roles.nct,d.g,handoff.encodeFunctionData('approveAlice',[d.intent,a.evidence,a.ancestor,a.anchor,a.until]));
  review(a,approval,d);assert.equal(approve.receipt.logs.length,1);
  event(approve.receipt.logs[0],d.g,handoff,'HumanApproval',[d.intent,d.request,a.evidence,roles.nct,roles.alice,12,8,approval.time,approval.time+120]);
  checkState(d,'approved',approve.after);checkState(d,'approved',execute.before);
  assert(a.evidence!==b.evidence && b.nonce===a.nonce+1 && a.nonce===pins.deploy.nonce+1);
  const issue=envelope(execute,b,roles.nct,d.g,handoff.encodeFunctionData('executeAlice',[d.intent,approval.block,b.evidence,b.ancestor,b.anchor,b.until]));
  review(b,issue,d,approval);
  assert(creationReceipt.number<registration.number && registration.number<approval.number && approval.number<issue.number);
  assert(approval.time<issue.time && issue.time<approval.time+120);
  const logs=execute.receipt.logs;assert.equal(logs.length,4);
  for(const [i,qty] of [12,8].entries())event(logs[i],d.t,lifecycle,'TransferSingle',[d.g,ZeroAddress,roles.alice,101+i,qty]);
  event(logs[2],d.t,lifecycle,'Issued',[d.request,roles.alice,12,8]);
  event(logs[3],d.g,handoff,'Completed',[d.intent,d.request,approval.block,b.evidence]);
  checkState(d,'issued',execute.after);
  return {creationReceipt,registration,approval,issue};
 });
 same(seen[0],seen[1],'different chain observations');same(seen[1],seen[2],'different chain observations');
 return {scope:'RECEIPTS_AND_SUPPLIED_OBSERVATIONS_ONLY',authorizationGranted:false,
   requiresIndependentReviewOfIdentityAndSourceLogs:true,matched:seen[0]};
}
