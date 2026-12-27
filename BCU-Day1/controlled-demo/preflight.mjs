// Feasibility only. All RPC calls use reads.mjs. Later stages are counterfactual state overrides.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {toQuantity as hex,keccak256,toBeHex,ZeroHash,formatEther} from 'ethers';
import {observation} from "./observe.mjs";
import {handoff,expectedDeployment,roles,layouts,fixed,creation,sha,batch,seconds} from './prepare.mjs';
import {plan,providers,checkState} from './policy.mjs';
import {common,reader,identity,agree,num,header,rpcCall,hosts} from './reads.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
assert.equal(process.argv[2],'--read-only');
const start=Date.now(),dest='evidence/read-'+start;
fs.mkdirSync(dest,{mode:0o700});
const save=(n,x)=>fs.writeFileSync(dest+'/'+n+'.json',JSON.stringify(x,null,2)+'\n',{flag:'wx',mode:0o600});
const logs={},readers=providers.map(n=>reader(n,logs[n]=[]));
const out={batch:batch.id,scope:'PUBLIC_READ_ONLY_FEASIBILITY',start,hosts,approval:false,executionAuthorized:false,wallet:false,signatures:0,submissions:0,passed:false};
const all=async fn=>{
 const xs=await Promise.allSettled(readers.map(fn));
 const bad=xs.filter(x=>x.status==='rejected');if(bad.length)throw Error(bad.map(x=>x.reason.message.slice(0,240)).join(' | '));
 return xs.map(x=>x.value);
};
const guard=()=>{assert(Date.now()-start<150000);assert(Date.now()/1000<fixed.deadline-1800);assert(Date.now()/1000>=seconds(batch.asOf))};
try{
 guard();
 const anchor=out.anchor=await common(readers);const tag=hex(anchor.number);
 const account=out.accounts=agree(await all(async r=>{
  const nct=await identity(r,roles.nct,tag),verifier=await identity(r,roles.verifier,tag);
  for(const h of batch.holders)assert.equal(await r('eth_getCode',roles[h],tag),'0x');
  return {nct,verifier};
 }));
 const nonce=account.nct.nonce, vn=account.verifier.nonce;
 const d=expectedDeployment(nonce);
 out.candidate={gate:d.g,token:d.t,gateCodeHash:d.gateCodeHash,tokenCodeHash:d.tokenCodeHash,request:d.request,intent:d.intent,initHash:keccak256(creation)};
 const max=plan('deploy',d,nonce,50000000);
 const results=await all(async r=>{
  for(const a of [d.g,d.t]){
   const initial=await identity(r,a,tag);assert.deepEqual(initial,{nonce:0,balance:'0'});
  }
  const quote=num(await r('eth_gasPrice'));assert(quote>0&&quote<=1500000000);
  assert(anchor.baseFee+1000000000<=1500000000);
  const tx=rpcCall(max);delete tx.gas;
  const estimate=num(await r('eth_estimateGas',tx,tag));
  assert(estimate>0&&estimate<=anchor.gasLimit);
  return {estimate,quote};
 });
 out.quotes=Object.fromEntries(providers.map((p,i)=>[p,results[i]]));
 const gas=Math.ceil(Math.max(...results.map(x=>x.estimate))*1.2);
 assert(gas<=anchor.gasLimit&&gas<=50000000,'deployment ceiling');
 const p=plan('deploy',d,nonce,gas);
 const required={nct:BigInt(p.maximumWei)+2n*BigInt(fixed.maxCostWei),verifier:2700000000000000n};
 for(const k of ['nct','verifier'])assert(BigInt(account[k].balance)>=required[k]);
 out.budget={deployLimit:gas,deploymentWei:p.maximumWei,nctAll:formatEther(required.nct),verifierAll:formatEther(required.verifier),deploymentDigest:p.unsignedHash};
 const live=await all(async r=>{
  const tx=rpcCall(p);
  for(const t of [tag,'latest','pending']){
   const raw=await r('eth_call',tx,t);
   assert.equal(keccak256(raw),d.gateCodeHash,'constructor runtime mismatch');
  }
  return d.gateCodeHash;
 });agree(live);out.deploymentMatched=true;
 guard();
 const fixture=JSON.parse(execFileSync(process.execPath,['rehearse.mjs',String(nonce),String(vn),'--fixture'],{encoding:'utf8',maxBuffer:2000000}));
 assert(fixture.mode==='VM_OVERRIDES_ONLY'&&fixture.nonce===nonce);
 const {created,backed,approved}=fixture.overrides;
 const pivot=await common(readers),testTag=hex(pivot.number);
 const hs=agree(await all(async r=>{
  const h=header(await r('eth_getBlockByHash',pivot.parentHash,false));
  const before=header(await r('eth_getBlockByHash',h.parentHash,false));
  assert(before.number+1===h.number&&h.number+1===pivot.number&&h.hash===pivot.parentHash&&before.hash===h.parentHash);
  return {h,before};
 }));
 const testApproval=plan('approve',d,nonce+1,1500000,hs.before);
 const modeled={...hs.h,evidence:testApproval.evidence};
 const tests=[['attest',plan('attest',d,vn,1800000),created],['approve',plan('approve',d,nonce+1,1500000,hs.h),backed],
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
    const stage={attest:'created',approve:'backed',execute:'approved'}[name];
    const view=observation(d,stage,modeled);
    const actual=await r('eth_call',view.input,testTag,state);
    assert.equal(keccak256(actual),view.hash,'missing bytecode or incorrect virtual state');
    if(name==='execute'){
     const data=handoff.encodeFunctionData('checkExecution',[...handoff.decodeFunctionData('executeAlice',tx.data)]);
     assert.equal(await r('eth_call',{...tx,data},testTag,state),handoff.encodeFunctionResult('checkExecution',[true]));
    }
    const result=await r('eth_call',tx,testTag,state);assert.equal(result,'0x');
    node[name]={ok:true,gasCeiling:proposal.gasLimit,matched:91,stateDigest:view.hash,checkExecution:name==="execute"};
   }catch(e){node[name]={ok:false,error:e.message.slice(0,240)}}
  }
 });
 out.closing=await common(readers);
 const closing=agree(await all(async r=>{
   const again=header(await r('eth_getBlockByNumber',tag,false));assert.deepEqual(again,anchor);
   const repeated=header(await r('eth_getBlockByNumber',testTag,false));assert.deepEqual(repeated,pivot);
   for(const [a,n] of [[roles.nct,nonce],[roles.verifier,vn],[d.g,0],[d.t,0]]){
    for(const t of ['latest','pending']){assert.equal(num(await r('eth_getTransactionCount',a,t)),n);assert.equal(await r('eth_getCode',a,t),'0x')}
   }
   return true;
 }));assert(closing);guard();
 out.allFutureCallsModeled=Object.values(out.counterfactual.nodes).every(x=>tests.every(([s])=>x[s].ok));
 out.passed=out.allFutureCallsModeled;out.status=out.passed?'READ_ONLY_PREFLIGHT_PASS':'MODEL_INCOMPLETE';
}catch(e){out.error=e.message.slice(0,750);out.location=e.stack.split('\n').find(x=>x.includes('preflight.mjs'))?.split('/').at(-1)}
finally{
 out.finish=Date.now();out.logHashes={};for(const name of providers){save(name,logs[name]);out.logHashes[name]=sha(fs.readFileSync(dest+'/'+name+'.json'))}
 save('summary',out);console.log(dest,JSON.stringify(out,null,2));if(!out.passed)process.exitCode=2;
}
