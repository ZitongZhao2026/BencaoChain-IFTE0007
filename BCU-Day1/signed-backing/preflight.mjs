// Read-only planning. No wallet, no user signature. Never send a fixture authority to a public RPC.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {toQuantity as hex,keccak256,toBeHex,formatEther,concat,AbiCoder} from 'ethers';
import {observation} from './observe.mjs';
import {handoff,roles,layouts,fixed,creation,sha,batch,seconds} from './prepare.mjs';
import {plan,providers} from './policy.mjs';
import {common,reader,identity,agree,num,header,rpcCall,hosts} from './reads.mjs';
import {statement,marker,nonce,verifierNonce,candidate as d,targets} from './statement.mjs';
import {probe} from './probe.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
assert.equal(process.argv[2],'--read-only');
const s=statement(Math.min(fixed.deadline,Math.floor(Date.now()/1000)+3600));
const cost=probe(s);
const fixture=JSON.parse(execFileSync(process.execPath,['rehearse.mjs','--fixture'],{encoding:'utf8',maxBuffer:2000000}));
assert(fixture.mode==='VM_OVERRIDES_ONLY'&&fixture.nonce===nonce);
const start=Date.now(),dest='evidence/read-'+start;
fs.mkdirSync(dest,{mode:0o700});
const save=(n,x)=>fs.writeFileSync(dest+'/'+n+'.json',JSON.stringify(x,null,2)+'\n',{flag:'wx',mode:0o600});
const logs={},readers=providers.map(n=>reader(n,logs[n]=[]));
const out={batch:batch.id,scope:'PUBLIC_READ_ONLY_UNSIGNED_PLANNING',start,hosts,approval:false,executionAuthorized:false,wallet:false,signatures:0,submissions:0,passed:false};
const all=async fn=>{
 const xs=await Promise.allSettled(readers.map(fn));
 const bad=xs.filter(x=>x.status==='rejected');if(bad.length)throw Error(bad.map(x=>x.reason.message.slice(0,240)).join(' | '));
 return xs.map(x=>x.value);
};
const guard=()=>{assert(Date.now()-start<180000);assert(Date.now()/1000<fixed.deadline-1800);assert(Date.now()/1000>=seconds(batch.asOf))};
async function identities(r,tag){
 const nct=await identity(r,roles.nct,tag);assert.equal(nct.nonce,nonce);
 const balances=[];
 for(const t of [tag,'latest','pending']){
  assert.equal(await r('eth_getCode',roles.verifier,t),marker);
  assert.equal(num(await r('eth_getTransactionCount',roles.verifier,t)),verifierNonce);
  balances.push(await r('eth_getBalance',roles.verifier,t));
 }
 assert.equal(new Set(balances).size,1);
 for(const k of batch.holders)assert.equal(await r('eth_getCode',roles[k],tag),'0x');
 for(const a of targets)assert.deepEqual(await identity(r,a,tag),{nonce:0,balance:'0'});
 return {nct,verifier:{nonce:verifierNonce,marker,balance:balances[0]}};
}
try{
 guard();
 const anchor=out.anchor=await common(readers);const tag=hex(anchor.number);
 const account=out.accounts=agree(await all(async r=>identities(r,tag)));
 out.candidate={gate:d.g,adapter:d.a,token:d.t,gateCodeHash:d.gateCodeHash,adapterHash:d.adapterHash,tokenCodeHash:d.tokenCodeHash,request:d.request,intent:d.intent,initHash:keccak256(creation)};
 const unsigned={from:roles.nct,value:'0x0',maxFeePerGas:hex(fixed.maxFeePerGas),maxPriorityFeePerGas:hex(fixed.maxPriorityFeePerGas)};
 const negative=concat([creation,AbiCoder.defaultAbiCoder().encode(['uint256','bytes'],[s.until,'0x'])]);
 out.model='Inert cost probe with actual adapter, actual token, same gate runtime length, no valid backing. Positive transaction and real gas estimate require the personal signature.';
 const results=await all(async(r,i)=>{
  const quote=num(await r('eth_gasPrice'));assert(quote>0&&quote<=2000000000);assert(anchor.baseFee+1000000000<=2000000000);
  let rejected=false;
  try{await r('eth_call',{...unsigned,data:negative,gas:hex(50000000)},tag)}
  catch(e){const err=logs[providers[i]].at(-1).response?.error;assert(err&&(/missing or unsupported signature/.test(err.message)||JSON.stringify(err).includes(Buffer.from('missing or unsupported signature').toString('hex'))),e.message);rejected=true}
  assert(rejected);
  const tx={...unsigned,data:cost.data};const estimate=num(await r('eth_estimateGas',tx,tag));
  assert(estimate>0&&estimate<=anchor.gasLimit);
  const result=await r('eth_call',{...tx,gas:hex(Math.min(anchor.gasLimit,Math.ceil(estimate*1.15)))},tag);
  assert.equal(keccak256(result),keccak256(cost.result));
  return {estimate,quote,emptyProofRejected:rejected,statementDigestMatched:s.digest};
 });
 out.quotes=Object.fromEntries(providers.map((p,i)=>[p,results[i]]));
 const gas=Math.ceil(Math.max(...results.map(x=>x.estimate))*1.2);
 const required=BigInt(gas)*2000000000n+2n*BigInt(fixed.maxCostWei);
 assert(BigInt(account.nct.balance)>=required);
 out.budget={modeledLimit:gas,nctAll:formatEther(required),verifierAll:'0',withinCeiling:gas<=anchor.gasLimit&&gas<=50000000};
 guard();
 const {backed,approved}=fixture.overrides;
 const pivot=await common(readers),testTag=hex(pivot.number);
 const hs=agree(await all(async r=>{
  const h=header(await r('eth_getBlockByHash',pivot.parentHash,false));
  const before=header(await r('eth_getBlockByHash',h.parentHash,false));
  assert(before.number+1===h.number&&h.number+1===pivot.number&&h.hash===pivot.parentHash&&before.hash===h.parentHash);
  return {h,before};
 }));
 const testApproval=plan('approve',d,nonce+1,1500000,hs.before);
 const modeled={...hs.h,evidence:testApproval.evidence};
 const tests=[['approve',plan('approve',d,nonce+1,1500000,hs.h),backed],
  ['execute',plan('execute',d,nonce+2,1500000,hs.h,modeled),approved]];
 for(const [label,value] of Object.entries({approvedAt:hs.h.time,approvalBlock:hs.h.number,expires:hs.h.time+1800,approvalEvidence:modeled.evidence})){
  const item=layouts.gate.storage.find(x=>x.label===label);assert.equal(item.offset,0);
  approved[d.g].state[toBeHex(BigInt(item.slot),32)]=toBeHex(BigInt(value),32);
 }
 out.counterfactual={anchor:pivot,description:'NOT real registration or approval. Runtime and storage from isolated EVM. Header references model the prior block only.',nodes:{}};
 await all(async(r,i)=>{
  const node=out.counterfactual.nodes[providers[i]]={};
  for(const [name,proposal,state] of tests){
   const tx=rpcCall(proposal);
   try{
    const stage={approve:'backed',execute:'approved'}[name];
    const view=observation(d,stage,modeled);
    const actual=await r('eth_call',view.input,testTag,state);
    assert.equal(keccak256(actual),view.hash,'missing bytecode or incorrect virtual state');
    if(name==='execute'){
     const data=handoff.encodeFunctionData('checkExecution',[...handoff.decodeFunctionData('executeAlice',tx.data)]);
     assert.equal(await r('eth_call',{...tx,data},testTag,state),handoff.encodeFunctionResult('checkExecution',[true]));
    }
    const result=await r('eth_call',tx,testTag,state);assert.equal(result,'0x');
    node[name]={ok:true,gasCeiling:proposal.gasLimit,matched:93,stateDigest:view.hash,checkExecution:name==="execute"};
   }catch(e){node[name]={ok:false,error:e.message.slice(0,240)}}
  }
 });
 out.closing=await common(readers);
 const closing=agree(await all(async r=>{
   const again=header(await r('eth_getBlockByNumber',tag,false));assert.deepEqual(again,anchor);
   const repeated=header(await r('eth_getBlockByNumber',testTag,false));assert.deepEqual(repeated,pivot);
   for(const [a,n] of [[roles.nct,nonce],[roles.verifier,verifierNonce],[d.g,0],[d.t,0],[d.a,0],[roles.alice,null]]){
    for(const t of ['latest','pending']){if(n!==null)assert.equal(num(await r('eth_getTransactionCount',a,t)),n);assert.equal(await r('eth_getCode',a,t),a===roles.verifier?marker:'0x')}
   }
   return true;
 }));assert(closing);guard();
 out.allFutureCallsModeled=Object.values(out.counterfactual.nodes).every(x=>tests.every(([s])=>x[s].ok));
 out.passed=out.allFutureCallsModeled&&out.budget.withinCeiling;out.status=out.passed?'UNSIGNED_PLANNING_PASS':'MODEL_OR_BUDGET_INCOMPLETE';
}catch(e){out.error=e.message.slice(0,750);out.location=e.stack.split('\n').find(x=>x.includes('preflight.mjs'))?.split('/').at(-1)}
finally{
 out.finish=Date.now();out.logHashes={};for(const name of providers){save(name,logs[name]);out.logHashes[name]=sha(fs.readFileSync(dest+'/'+name+'.json'))}
 save('summary',out);console.log(dest,JSON.stringify(out,null,2));if(!out.passed)process.exitCode=2;
}
