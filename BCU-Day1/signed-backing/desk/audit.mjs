// Scope authorises previews only. The signed wallet envelope is checked separately.
// Audit is read-only. The exact plan, review and tx hash must be pinned independently of RPC answers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Transaction,keccak256,getAddress,toQuantity as hex,isHexString,ZeroHash} from 'ethers';
import {roles,fixed,expectedDeployment,lifecycle,sha} from '../prepare.mjs';
import {providers,steps,stages,plan,checkLogs,beforeWallet} from './policy.mjs';
import {agree,num,header} from '../reads.mjs';
import {observation} from '../observe.mjs';
import {marker,targets,verifierNonce} from '../statement.mjs';

const sameAddress=(x,y)=>assert.equal(getAddress(x),getAddress(y));
export function envelope(tx,receipt,h,parent,hash){
 assert(isHexString(hash,32)&&hash!==ZeroHash);
 const t=Transaction.from({type:num(tx.type),chainId:tx.chainId,nonce:num(tx.nonce),gasLimit:tx.gas,maxFeePerGas:tx.maxFeePerGas,maxPriorityFeePerGas:tx.maxPriorityFeePerGas,to:tx.to,value:tx.value,accessList:tx.accessList,data:tx.input,signature:{r:tx.r,s:tx.s,yParity:num(tx.yParity??tx.v)}});
 assert(!tx.authorizationList?.length && receipt.type==='0x2');assert.equal(t.type,2);assert.equal(t.chainId,11155111n);assert.equal(t.value,0n);assert.deepEqual(t.accessList,[]);
 assert.equal(t.hash,hash);assert.equal(tx.hash,hash);assert.equal(receipt.transactionHash,hash);
 sameAddress(t.from,tx.from);sameAddress(t.from,receipt.from);
 if(t.to){sameAddress(receipt.to,t.to);assert.equal(receipt.contractAddress,null)}else assert.equal(receipt.to,null);
 assert.equal(receipt.status,'0x1');assert.equal(tx.blockHash,h.hash);assert.equal(receipt.blockHash,h.hash);
 assert.equal(tx.blockNumber,h.number);assert.equal(receipt.blockNumber,h.number);assert.equal(tx.transactionIndex,receipt.transactionIndex);
 assert.equal(h.transactions[num(tx.transactionIndex)],hash);assert.equal(h.parentHash,parent.hash);
 assert.equal(num(parent.number)+1,num(h.number));assert(num(parent.timestamp)<num(h.timestamp));
 assert(BigInt(receipt.gasUsed)<=t.gasLimit&&BigInt(receipt.effectiveGasPrice)<=t.maxFeePerGas);
 let last=-1;
 for(const l of receipt.logs){
  assert(l.removed!==true&&l.transactionHash===hash&&l.blockHash===h.hash&&l.blockNumber===h.number&&l.transactionIndex===tx.transactionIndex);
  assert(num(l.logIndex)>last);last=num(l.logIndex);
 }
 return t;
}
export async function auditStep(r,ctx,pin){
 const {step,hash,proposal:p,anchor,review}=pin,i=steps.indexOf(step);
 assert(i>=0&&ctx.completed.length===i);const d=expectedDeployment(ctx.deployNonce);
 assert.equal(ctx.gate,d.g);assert.equal(ctx.token,d.t);
 const approval=ctx.completed[1],prev=ctx.completed.at(-1);
 const sender=roles.nct;
 assert.equal(p.nonce,ctx.deployNonce+i);
 if(prev)assert.equal(prev.nonce+1,p.nonce);
 const expected=plan(step,d,p.nonce,p.gasLimit,anchor,approval,ctx.statement);
 assert.deepEqual(expected,p);
 beforeWallet(p,expected,review);
 assert(review.previewDigest===p.unsignedHash&&review.reviewHash===review.boundReview&&isHexString(review.reviewHash,32)&&review.reviewHash!==ZeroHash);
 assert(review.decision==='AUTHORIZED_PREVIEW_ONLY_WALLET_DECIDES'&&review.pending===p.nonce&&review.latest===p.nonce);
 assert(review.now>=review.checkedAt&&review.now-review.checkedAt<=30000);
 assert.equal(await r('eth_chainId'),hex(11155111));
 const tx=await r('eth_getTransactionByHash',hash),receipt=await r('eth_getTransactionReceipt',hash);
 const b=num(tx.blockNumber);
 const block=async n=>r('eth_getBlockByNumber',hex(n),false);
 const h=await block(b),parent=await block(b-1),confirmed=await block(b+1);
 const signed=envelope(tx,receipt,h,parent,hash);
 assert.equal(signed.unsignedHash,p.unsignedHash);sameAddress(signed.from,sender);
 assert.equal(confirmed.parentHash,h.hash);assert.equal(num(confirmed.number),b+1);
 const stamp=num(h.timestamp);assert(stamp<fixed.deadline&&review.now<stamp*1000);
 if(prev)assert(prev.number<b&&prev.time<stamp);
 if(step==='deploy'){sameAddress(receipt.contractAddress,d.g);assert(stamp<ctx.statement.until)}
 if(i>=1){
  assert.deepEqual(header(await block(anchor.number)),anchor);
  assert(anchor.number<b&&b-anchor.number<=96&&stamp<p.until);
  if(approval){assert(approval.number<=anchor.number&&stamp<approval.time+1800);assert.equal((await block(approval.number)).hash,approval.hash)}
 }
 const events=checkLogs(step,d,receipt.logs,p,stamp,approval);
 const record={step,transactionHash:hash,number:b,time:stamp,hash:h.hash,nonce:p.nonce,events,
  paidWei:String(BigInt(receipt.gasUsed)*BigInt(receipt.effectiveGasPrice)),evidence:p.evidence??null};
 for(const [n,state] of [[b-1,stages[i-1]],[b,stages[i]]]){
  assert.equal(await r('eth_getCode',roles.nct,hex(n)),'0x');
  assert.equal(await r('eth_getCode',roles.alice,hex(n)),'0x');
  assert.equal(await r('eth_getCode',roles.verifier,hex(n)),marker);
  assert.equal(num(await r('eth_getTransactionCount',roles.verifier,hex(n))),verifierNonce);
  assert.equal(num(await r('eth_getTransactionCount',roles.nct,hex(n))),p.nonce+(n===b?1:0));
  if(!state){
   for(const a of targets)assert.equal(await r('eth_getCode',a,hex(n)),'0x');
   continue;
  }
  const view=observation(d,state,step==='approve'?record:approval);
  assert.equal(keccak256(await r('eth_call',view.input,hex(n))),view.hash);
 }
 assert.equal((await block(b)).hash,h.hash);return record;
}
export async function auditAll(readers,ctx,pin){
 const answers=await Promise.all(readers.map(r=>auditStep(r,ctx,pin)));
 return agree(answers);
}

export function validatePair(machine,pin){
 const {first,second,logs}=machine;
 assert.deepEqual(first.proposal,pin.proposal);assert.deepEqual(second.proposal,pin.proposal);
 assert.deepEqual(first.anchor,pin.anchor);assert.deepEqual(second.anchor,pin.anchor);
 assert(first.balance===second.balance&&pin.review.balance===second.balance);
 assert.equal(pin.review.checkedAt,second.checkedAt);
 assert(pin.review.decidedAt<=first.started&&pin.review.decidedAt>0);
 assert(second.started-first.started>=61000&&second.head.number>first.head.number&&second.checkedAt-first.started<120000);
 for(const item of [first,second]){
  assert(item.checkedAt>=item.started&&item.checkedAt-item.started<60000&&item.checks.length===3);
  for(const [i,name] of providers.entries()){
   const rows=logs[name].filter(x=>x.at>=item.started&&x.end<=item.checkedAt&&!x.error);
   assert(rows.some(x=>x.request.method==='eth_getBlockByNumber'&&x.response.result.hash===item.head.hash));
   assert(rows.some(x=>x.request.method==='eth_estimateGas'&&num(x.response.result)===item.checks[i].gas));
   assert(rows.some(x=>x.request.method==='eth_call'&&x.request.params.length===2&&x.request.params[0].data===pin.proposal.data));
  }
 }
 assert.equal(pin.review.reviewHash,'0x'+sha(JSON.stringify({first,second,logs})));
}
