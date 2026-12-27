// Public reads only. Model preflight results never substitute for a current unmodified chain read.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {keccak256,toQuantity as hex} from 'ethers';
import {expectedDeployment,roles,fixed,sha,batch} from './prepare.mjs';
import {plan,steps,stages,providers} from './policy.mjs';
import {common,agree,reader,header,num,rpcCall} from './reads.mjs';
import {auditAll,validatePair} from './audit.mjs';
import {candidate,nonce as initialNonce,verifierNonce,marker,targets,validateSigned,windowOpen} from './statement.mjs';
import {observation} from './observe.mjs';
const root=new URL('.',import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root),'utf8');
export const baseline='evidence/read-1798318212901';
export const summary=JSON.parse(read(baseline+'/summary.json'));
export const limits=[summary.budget.modeledLimit,1500000,1500000];
export const d=candidate;
export function initial(statement){
 assert.equal(sha(read(baseline+'/summary.json')),'bfbec3951e362bf77d757c367998b92b501d3f41274544c7e3775b879b69349a');
 assert.equal(summary.status,'UNSIGNED_PLANNING_PASS');
 assert.equal(summary.accounts.nct.nonce,initialNonce);
 assert.equal(summary.accounts.verifier.nonce,verifierNonce);
 for(const [key,value] of Object.entries({intent:d.intent,request:d.request,gateCodeHash:d.gateCodeHash,adapterHash:d.adapterHash,tokenCodeHash:d.tokenCodeHash,gate:d.g,adapter:d.a,token:d.t}))assert.equal(summary.candidate[key],value);
 assert(limits[0]<=50000000);
 for(const name of providers)assert.equal(sha(read(baseline+'/'+name+'.json')),summary.logHashes[name]);
 if(statement)validateSigned(statement);
 return {batch:batch.id,gate:d.g,token:d.t,deployNonce:initialNonce,verifierNonce,statement,completed:[]};
}
export const connectReaders=logs=>providers.map(name=>reader(name,logs[name]=[]));
export async function restore(archived,statement){
 const ctx=initial(statement);
 for(const {pin,logs,gaps,machine} of archived){
  validatePair(machine,pin);
  ctx.intervening=gaps??[];
  const replay=providers.map(name=>async(method,...params)=>{
   const row=logs[name].find(x=>x.request.method===method&&JSON.stringify(x.request.params)===JSON.stringify(params)&&x.response?.result!=null);
   assert(row&&row.response.id===row.request.id&&!row.error,'missing receipt data');return row.response.result;
  });
  assert.equal(limits[ctx.completed.length],pin.proposal.gasLimit);
  ctx.completed.push(await auditAll(replay,ctx,pin));
 }
 ctx.intervening=[];return ctx;
}
export function propose(ctx,anchor,n){
 const i=ctx.completed.length;assert(i<3 && n===initialNonce+i);
 return plan(steps[i],d,n,limits[i],anchor,ctx.completed[1],ctx.statement);
}
export async function stageRound(ctx,readers,prior=null){
 const i=ctx.completed.length;
 assert(i<3);const signer=roles.nct,now=Date.now(),head=await common(readers),tag=hex(head.number);
 assert(head.time+1800<fixed.deadline||i===2,'insufficient time for approval');
 const previous=ctx.completed.at(-1);
 if(previous)assert(previous.number<=head.number,'wait for previous confirmation');
 const nonce=agree(await Promise.all(readers.map(async r=>num(await r('eth_getTransactionCount',signer,tag)))));
 const anchor=prior?.anchor??(i===0?head:agree(await Promise.all(readers.map(async r=>header(await r('eth_getBlockByHash',head.parentHash,false))))));
 if(i>=1)assert(anchor.number<head.number&&head.number-anchor.number<=96&&anchor.time<head.time&&
   (prior||anchor.hash===head.parentHash&&anchor.number+1===head.number));
 const p=propose(ctx,anchor,nonce);
 assert(p.gasLimit<=head.gasLimit);if(!i)windowOpen(ctx.statement,head.time,300);
 if(prior)assert.deepEqual(prior.proposal,p);
 const view=i?observation(d,stages[i-1],ctx.completed[1]):null;
 const checks=await Promise.all(readers.map(async r=>{
  if(previous)assert.equal((await r('eth_getBlockByNumber',hex(previous.number),false)).hash,previous.hash);
  if(prior)assert.deepEqual(header(await r('eth_getBlockByNumber',hex(anchor.number),false)),anchor);
  assert(head.baseFee+Number(p.maxPriorityFeePerGas)<=Number(p.maxFeePerGas));
  const quote=num(await r('eth_gasPrice'));assert(quote>0&&quote<=Number(p.maxFeePerGas));
  const required=i===0?BigInt(p.maximumWei)+6000000000000000n:i===1?6000000000000000n:BigInt(p.maximumWei);
  const balance=await r('eth_getBalance',signer,tag);
  assert(BigInt(balance)>=required);
  
  for(const t of [tag,'latest','pending']){
   assert.equal(await r('eth_getCode',roles.verifier,t),marker);
   assert.equal(num(await r('eth_getTransactionCount',roles.verifier,t)),verifierNonce);
   for(const role of [roles.nct,roles.alice])assert.equal(await r('eth_getCode',role,t),'0x');
   assert.equal(num(await r('eth_getTransactionCount',signer,t)),nonce);
   assert.equal(await r('eth_getBalance',signer,t),balance);
   if(i===0){
    for(const ad of targets){
     assert.equal(await r('eth_getCode',ad,t),'0x');
     assert.equal(num(await r('eth_getTransactionCount',ad,t)),0);
     assert.equal(BigInt(await r('eth_getBalance',ad,t)),0n);
    }
   }else assert.equal(keccak256(await r('eth_call',view.input,t)),view.hash);
   const result=await r('eth_call',rpcCall(p),t);
   if(i===0)assert.equal(keccak256(result),d.gateCodeHash);else assert.equal(result,'0x');
  }
  const estimate=rpcCall(p);delete estimate.gas;
  const gas=num(await r('eth_estimateGas',estimate,tag));assert(gas>0&&Math.ceil(gas*1.2)<=p.gasLimit);
  assert.deepEqual(header(await r('eth_getBlockByNumber',tag,false)),head);
  return {balance,gas,quote};
 }));
 const balance=agree(checks.map(x=>x.balance)),clock=Date.now();
 assert(clock-now<60000&&clock/1000<(p.until??fixed.deadline)-300);
 return {anchor,head,balance,proposal:p,checks,view: view?{input:view.input,hash:view.hash}:null,started:now,checkedAt:clock};
}
export async function doubleCheck(ctx,logs,seed=null){
 const readers=connectReaders(logs),first=await stageRound(ctx,readers,seed);
 await wait(Math.max(0,first.started+61050-Date.now()));
 const second=await stageRound(ctx,readers,first);
 assert(second.started-first.started>=61000&&second.head.number>first.head.number);
 assert(first.balance===second.balance&&second.checkedAt-first.started<120000);
 return {...second,first,reviewHash:'0x'+sha(JSON.stringify({first,second,logs}))};
}
