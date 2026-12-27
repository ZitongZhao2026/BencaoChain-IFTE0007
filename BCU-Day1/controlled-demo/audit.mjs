// Audit is read-only. The exact plan, review and tx hash must be pinned independently of RPC answers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Transaction,keccak256,getAddress,toQuantity as hex,isHexString,ZeroHash} from 'ethers';
import {roles,fixed,expectedDeployment,lifecycle,sha} from './prepare.mjs';
import {providers,steps,stages,plan,checkLogs,beforeWallet} from './policy.mjs';
import {agree,num,header} from './reads.mjs';
import {observation} from './observe.mjs';
const json=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url)));
const sameAddress=(x,y)=>assert.equal(getAddress(x),getAddress(y));
const pins=['0xcaeca2a3e3dfaac9aba13c2752c3a9e3bbc8ac309aa33dd97aa0074ba29f6ed4','0xfb1197f00a45a41a28d101f9af08165523f30b5c69df45ef757b8b8a427e07d2','0x62b3b5ded47e865082a9438886b75cc3de4aa6e229eba8a9a27f5726af4bd2ef'];
export function envelope(tx,receipt,h,parent,hash){
 assert(isHexString(hash,32)&&hash!==ZeroHash);
 const t=Transaction.from({type:num(tx.type),chainId:tx.chainId,nonce:num(tx.nonce),gasLimit:tx.gas,maxFeePerGas:tx.maxFeePerGas,maxPriorityFeePerGas:tx.maxPriorityFeePerGas,to:tx.to,value:tx.value,accessList:tx.accessList,data:tx.input,signature:{r:tx.r,s:tx.s,yParity:num(tx.yParity??tx.v)}});
 assert.equal(t.type,2);assert.equal(t.chainId,11155111n);assert.equal(t.value,0n);assert.deepEqual(t.accessList,[]);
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
export function history(){
 const initial=json('prior/creation-finding.json');
 assert.equal(initial.pin,json('prior/04-wallet-result.json').hash);
 sameAddress(initial.operator,roles.nct);
 assert.equal(json('prior/01-review-request.json').request.nonce,9);
 const prior=agree(providers.map(name=>{
  const entries=json('prior/public-'+name+'.json');
  const find=(m,p)=>entries.find(e=>e.request.method===m&&e.request.params[0]===p).response.result;
  return pins.map((hash,i)=>{
   const tx=find('eth_getTransactionByHash',hash),r=find('eth_getTransactionReceipt',hash);
   const t=envelope(tx,r,find('eth_getBlockByNumber',tx.blockNumber),find('eth_getBlockByNumber',hex(num(tx.blockNumber)-1)),hash);
   sameAddress(t.from,roles.nct);sameAddress(t.to,'0x4600FA8b5ED2FfcFE04D976972242af8Db4431da');assert.equal(t.nonce,10+i);
   const [recipient,base,reward]=lifecycle.decodeFunctionData('issue',t.data);
   assert.deepEqual([recipient,Number(base),Number(reward)],[[roles.alice,12,8],[roles.david,12,17],[roles.chen,12,14]][i]);
   return {nonce:t.nonce,hash,block:num(tx.blockNumber),recipient,base:Number(base),reward:Number(reward)};
  });
 }));
 return {deployment:{hash:initial.pin,nonce:9},prior,nextNct:prior.at(-1).nonce+1};
}
// A gap cannot be waved through. It needs matching signed and confirmed intervening records.
export function accountSequence(previous,intervening,next,account){
 assert.equal(next-previous-1,intervening.length);
 for(const [i,item] of intervening.entries()){
  assert.equal(item.length,3);
  agree(item.map(({tx,receipt,h,parent,confirmed,pinnedHash})=>{
   const t=envelope(tx,receipt,h,parent,pinnedHash);sameAddress(t.from,account);
   assert.equal(t.nonce,previous+1+i);assert.equal(confirmed.parentHash,h.hash);assert.equal(num(confirmed.number),num(h.number)+1);
   return [t.hash,h.hash,t.nonce];
  }));
 }
}
export async function auditStep(r,ctx,pin){
 const {step,hash,proposal:p,anchor,review}=pin,i=steps.indexOf(step);
 assert(i>=0&&ctx.completed.length===i);const d=expectedDeployment(ctx.deployNonce);
 assert.equal(ctx.gate,d.g);assert.equal(ctx.token,d.t);
 const approval=ctx.completed[2],prev=ctx.completed.at(-1);
 const sender=step==='attest'?roles.verifier:roles.nct;
 if(step==='deploy')assert.equal(p.nonce,ctx.deployNonce);
 else if(step==='attest')assert.equal(p.nonce,ctx.verifierNonce);
 else accountSequence(i===2?ctx.deployNonce:approval.nonce,ctx.intervening??[],p.nonce,sender);
 const expected=plan(step,d,p.nonce,p.gasLimit,anchor,approval);
 assert.deepEqual(expected,p);
 beforeWallet(p,expected,review);
 assert(review.approvedDigest===p.unsignedHash&&review.reviewHash===review.boundReview&&isHexString(review.reviewHash,32)&&review.reviewHash!==ZeroHash);
 assert(review.decision==='PERSONALLY_APPROVE_EXACT_CALL'&&review.pending===p.nonce&&review.latest===p.nonce);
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
 if(step==='deploy')sameAddress(receipt.contractAddress,d.g);
 if(i>=2){
  assert.deepEqual(header(await block(anchor.number)),anchor);
  assert(anchor.number<b&&b-anchor.number<=96&&stamp<p.until);
  if(approval){assert(approval.number<=anchor.number&&stamp<approval.time+1800);assert.equal((await block(approval.number)).hash,approval.hash)}
 }
 const events=checkLogs(step,d,receipt.logs,p,stamp,approval);
 const record={step,transactionHash:hash,number:b,time:stamp,hash:h.hash,nonce:p.nonce,events,
  paidWei:String(BigInt(receipt.gasUsed)*BigInt(receipt.effectiveGasPrice)),evidence:p.evidence??null};
 for(const [n,state] of [[b-1,stages[i-1]],[b,stages[i]]]){
  if(!state){
   for(const a of [d.g,d.t])assert.equal(await r('eth_getCode',a,hex(n)),'0x');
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
